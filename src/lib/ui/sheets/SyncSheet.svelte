<script lang="ts">
  import { app, applySyncPayload, buildSyncPayload, closeSheet, markSynced, notify, saveGoogleClientId } from '../../state.svelte';
  import { formatShortDate } from '../../core/date';
  import {
    downloadSyncFile,
    findSyncFile,
    forgetGoogleToken,
    getGoogleToken,
    isGoogleConnected,
    uploadSyncFile,
    type DriveFile
  } from '../../sync/googleDrive';
  import GooLoader from '../GooLoader.svelte';
  import Icon from '../Icon.svelte';
  import Sheet from '../Sheet.svelte';

  const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
  const devMode = import.meta.env.DEV;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  let clientId = $state(envClientId || app.meta.googleClientId || '');
  let connected = $state(isGoogleConnected());
  let busy = $state('');
  let error = $state('');
  let remote = $state<DriveFile | null>(null);
  let checked = $state(false);
  const configured = $derived(!!clientId.trim());

  function formatDateTime(iso?: string): string {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    return `${formatShortDate(date)}, ${time}`;
  }

  function knownRemoteTime(): number {
    const stored = app.meta.lastRemoteModified ?? app.meta.lastSyncAt;
    if (!stored) return 0;
    const parsed = Date.parse(stored);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  function fail(value: unknown) {
    const message = value instanceof Error ? value.message : 'Неизвестная ошибка';
    error = /failed to fetch|networkerror|load failed/i.test(message)
      ? 'Нет связи с Google Диском. Проверьте интернет и попробуйте снова.'
      : message;
    if (/истекла|401|войти|подключ/i.test(message)) connected = false;
  }

  async function needToken() {
    const token = await getGoogleToken(clientId);
    connected = true;
    saveGoogleClientId(clientId);
    return token;
  }

  async function connect() {
    error = '';
    if (!configured) {
      error = 'Синхронизация ещё не настроена';
      return;
    }
    busy = 'Входим в Google…';
    try {
      const token = await needToken();
      remote = await findSyncFile(token);
      checked = true;
      if (!remote) {
        busy = '';
        await upload(false);
        return;
      }
      const remoteTime = Date.parse(remote.modifiedTime);
      const knownRemote = knownRemoteTime();
      if (!knownRemote || remoteTime > knownRemote + 2000) {
        await download(true);
      } else {
        notify('Google Диск подключён');
      }
    } catch (value) {
      fail(value);
    } finally {
      busy = '';
    }
  }

  async function upload(confirmFirst = true): Promise<boolean> {
    error = '';
    if (confirmFirst && !confirm('Заменить данные на Google Диске текущими?')) return false;
    busy = 'Сохраняем на Google Диск…';
    try {
      const token = await needToken();
      const file = await uploadSyncFile(token, JSON.stringify(buildSyncPayload()));
      markSynced(file.modifiedTime);
      remote = file;
      checked = true;
      notify('Сохранено на Google Диск');
      return true;
    } catch (value) {
      fail(value);
      return false;
    } finally {
      busy = '';
    }
  }

  async function download(confirmFirst = true): Promise<boolean> {
    error = '';
    if (confirmFirst && !confirm('Заменить данные на этом устройстве данными с Google Диска?')) {
      return false;
    }
    busy = 'Читаем Google Диск…';
    try {
      const token = await needToken();
      const file = remote ?? (await findSyncFile(token));
      if (!file) throw new Error('На Google Диске пока нет данных');
      const data = await downloadSyncFile(token, file.id);
      applySyncPayload(data);
      markSynced(file.modifiedTime);
      remote = file;
      checked = true;
      return true;
    } catch (value) {
      fail(value);
      return false;
    } finally {
      busy = '';
    }
  }

  async function sync() {
    error = '';
    busy = 'Проверяем Google Диск…';
    try {
      const token = await needToken();
      const file = await findSyncFile(token);
      remote = file;
      checked = true;
      busy = '';
      if (!file) {
        await upload(false);
        return;
      }
      const remoteTime = Date.parse(file.modifiedTime);
      const knownRemote = knownRemoteTime();
      if (!knownRemote || remoteTime > knownRemote + 2000) await download(true);
      else await upload(true);
    } catch (value) {
      busy = '';
      fail(value);
    }
  }

  function disconnect() {
    forgetGoogleToken();
    connected = false;
    remote = null;
    checked = false;
    error = '';
    notify('Google отключён');
  }

  function saveId() {
    saveGoogleClientId(clientId);
    notify('ID клиента сохранён');
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Синхронизация" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">
    Одна копия на всех устройствах через скрытую папку приложения на Google Диске. Без файлов и ручного экспорта.
  </p>

  <div class="card sync-card">
    <div class="sync-head">
      <span class="row-ico"><Icon name="cloud" /></span>
      <div>
        <b>Google Диск</b>
        <span>{connected ? 'подключено' : 'не подключено'}</span>
      </div>
      <span class="pill" class:sync-on={connected}>{connected ? 'on' : 'off'}</span>
    </div>
    <div class="srow"><span>На Диске</span><b>{checked ? (remote ? formatDateTime(remote.modifiedTime) : 'нет данных') : 'не проверяли'}</b></div>
    <div class="srow"><span>Последняя синхронизация</span><b>{formatDateTime(app.meta.lastSyncAt)}</b></div>
  </div>

  {#if !connected}
    <button class="btn primary" style="width:100%" onclick={connect} disabled={!!busy || !configured}>
      <Icon name="cloud" size={15} />
      Войти через Google
    </button>
    {#if !configured}
      <p class="sheet-note sync-unconfigured">
        Синхронизация ещё не настроена. Владельцу приложения нужно один раз указать Google Client ID при сборке — пользователям вводить его не нужно.
      </p>
    {/if}
  {:else}
    <button class="btn primary" style="width:100%" onclick={sync} disabled={!!busy}>
      <Icon name="refresh" size={15} />
      Синхронизировать
    </button>
    <div class="btn-row" style="margin-top:7px">
      <button class="btn secondary" onclick={() => download()} disabled={!!busy}>Скачать с Диска</button>
      <button class="btn secondary" onclick={() => upload()} disabled={!!busy}>Загрузить на Диск</button>
    </div>
    <button class="btn ghost" style="width:100%;margin-top:7px" onclick={disconnect} disabled={!!busy}>
      Отключить Google
    </button>
  {/if}

  {#if busy}
    <div class="sync-busy"><GooLoader label={busy} /></div>
  {/if}
  {#if error}
    <div class="sync-error">{error}</div>
  {/if}

  <p class="sheet-note">
    Синхронизация заменяет данные целиком: кто сохранил позже — тот и прав. Перед скачиванием приложение спросит.
    Нужен интернет; без него приложение продолжает работать локально.
  </p>

  {#if !envClientId && devMode}
    <details class="sync-setup">
      <summary>Настройка для разработчика</summary>
      <ol>
        <li>Создайте проект в Google Cloud Console и включите <b>Google Drive API</b>.</li>
        <li>OAuth consent screen → External → Testing, добавьте свой аккаунт в тестовые пользователи.</li>
        <li>Credentials → OAuth client ID → Web application. Authorized JavaScript origin: <b>{origin}</b>.</li>
        <li>Вставьте client ID ниже для локальной проверки. В рабочей сборке задайте <b>VITE_GOOGLE_CLIENT_ID</b>.</li>
      </ol>
      <label class="sfield sync-client">
        <span>ID клиента Google</span>
        <input
          type="text"
          bind:value={clientId}
          placeholder="…apps.googleusercontent.com"
          aria-label="ID клиента Google"
          spellcheck="false"
        />
      </label>
      <button class="btn secondary small" onclick={saveId}>Сохранить ID</button>
      <p class="sheet-note">
        Client ID один на всё приложение и публичен, секрета нет. Пользователи его не видят и не вводят.
        Токен доступа хранится только в памяти вкладки.
      </p>
    </details>
  {/if}
</Sheet>
