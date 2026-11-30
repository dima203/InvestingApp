import { SYNC_FILE } from './payload';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const GIS_URL = 'https://accounts.google.com/gsi/client';

export interface GoogleToken {
  accessToken: string;
  expiresAt: number;
}

export interface DriveFile {
  id: string;
  name?: string;
  modifiedTime: string;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken: (options?: { prompt?: string }) => void;
}

interface GoogleOauth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => TokenClient;
  revoke?: (token: string, callback?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleOauth2;
      };
    };
  }
}

let token: GoogleToken | null = null;
let gisPromise: Promise<void> | null = null;

export function loadGis(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Нет браузера'));
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisPromise) return gisPromise;

  gisPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2) {
        resolve();
      } else {
        gisPromise = null;
        reject(new Error('Google Identity Services не загрузился'));
      }
    };
    script.onerror = () => {
      gisPromise = null;
      reject(new Error('Не удалось загрузить Google. Проверьте сеть.'));
    };
    document.head.appendChild(script);
  });

  return gisPromise;
}

function activeToken(): GoogleToken | null {
  return token && token.expiresAt > Date.now() ? token : null;
}

export function isGoogleConnected(): boolean {
  return !!activeToken();
}

export async function getGoogleToken(clientId: string): Promise<GoogleToken> {
  const current = activeToken();
  if (current) return current;
  if (!clientId.trim()) throw new Error('Укажите ID клиента Google');

  await loadGis();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) throw new Error('Google Identity Services недоступен');

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description || response.error || 'Не удалось войти в Google'
            )
          );
          return;
        }
        const expiresIn = Number(response.expires_in) || 3600;
        token = {
          accessToken: response.access_token,
          expiresAt: Date.now() + Math.max(60, expiresIn - 60) * 1000
        };
        resolve(token);
      },
      error_callback: (error) => {
        reject(new Error(error?.message || 'Окно входа Google закрыто'));
      }
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export function forgetGoogleToken(): void {
  const current = token;
  token = null;
  if (current && window.google?.accounts?.oauth2?.revoke) {
    window.google.accounts.oauth2.revoke(current.accessToken, () => {});
  }
}

async function driveError(response: Response): Promise<Error> {
  let detail = '';
  try {
    const data = (await response.json()) as { error?: { message?: string } };
    detail = data.error?.message ?? '';
  } catch {
    // ignore malformed error body
  }
  if (response.status === 401) {
    token = null;
    return new Error('Сессия Google истекла — подключитесь снова');
  }
  if (response.status === 403) {
    return new Error(
      detail || 'Нет доступа к Google Диску. Проверьте Drive API и разрешение на папку приложения.'
    );
  }
  return new Error(detail || `Google Диск: ошибка ${response.status}`);
}

export async function findSyncFile(current: GoogleToken): Promise<DriveFile | null> {
  const query = encodeURIComponent(`name='${SYNC_FILE}' and trashed=false`);
  const response = await fetch(
    `${DRIVE_API}/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    { headers: { Authorization: `Bearer ${current.accessToken}` } }
  );
  if (!response.ok) throw await driveError(response);
  const data = (await response.json()) as { files?: DriveFile[] };
  const files = data.files ?? [];
  files.sort((left, right) => Date.parse(right.modifiedTime) - Date.parse(left.modifiedTime));
  return files[0] ?? null;
}

export async function downloadSyncFile(current: GoogleToken, id: string): Promise<unknown> {
  const response = await fetch(`${DRIVE_API}/files/${id}?alt=media`, {
    headers: { Authorization: `Bearer ${current.accessToken}` }
  });
  if (!response.ok) throw await driveError(response);
  return response.json();
}

export async function uploadSyncFile(
  current: GoogleToken,
  content: string
): Promise<DriveFile> {
  const existing = await findSyncFile(current);

  if (existing) {
    const response = await fetch(
      `${DRIVE_UPLOAD}/files/${existing.id}?uploadType=media&fields=id,name,modifiedTime`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${current.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: content
      }
    );
    if (!response.ok) throw await driveError(response);
    return (await response.json()) as DriveFile;
  }

  const boundary = `m20sync${Date.now().toString(36)}`;
  const metadata = JSON.stringify({
    name: SYNC_FILE,
    mimeType: 'application/json',
    parents: ['appDataFolder']
  });
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    content,
    `--${boundary}--`,
    ''
  ].join('\r\n');

  const response = await fetch(
    `${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id,name,modifiedTime`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${current.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body
    }
  );
  if (!response.ok) throw await driveError(response);
  return (await response.json()) as DriveFile;
}
