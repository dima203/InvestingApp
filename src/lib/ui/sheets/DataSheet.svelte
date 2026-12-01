<script lang="ts">
  import { app, clearBusy, closeSheet, importData, markBackup, notify, setBusy } from '../../state.svelte';
  import { buildExport, downloadCsv, downloadHistoryCsv, downloadJson, parseImportFile, savePreImportBackup, type ImportPreview } from '../../storage/fileIo';
  import { formatBYN } from '../../core/money';
  import { copyText } from '../clipboard';
  import Icon from '../Icon.svelte';
  import Sheet from '../Sheet.svelte';

  let fileInput: HTMLInputElement;
  let pending = $state<ImportPreview | null>(null);
  let importMode = $state<'all' | 'settings'>('all');
  let importError = $state('');

  function formatPreviewDate(iso: string): string {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function modeName(mode: number): string {
    return mode === 2 ? 'Сначала цель' : mode === 3 ? 'Старт в цель' : 'Равномерно';
  }

  function exportJson() {
    downloadJson(app.settings, app.portfolio, app.operations, app.deposits);
    markBackup();
    notify('Резервная копия скачана');
  }

  function exportCsv() {
    downloadCsv(app.settings, app.portfolio);
    notify('CSV плана скачан');
  }

  function exportHistory() {
    downloadHistoryCsv(app.operations);
    notify('CSV истории скачан');
  }

  async function handleFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const started = Date.now();
    importError = '';
    setBusy('Проверяем файл…');
    try {
      pending = await parseImportFile(file);
      importMode = 'all';
    } catch (error) {
      pending = null;
      importError = `Ошибка импорта: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`;
    } finally {
      input.value = '';
      const left = Math.max(0, 650 - (Date.now() - started));
      window.setTimeout(clearBusy, left);
    }
  }

  function confirmImport() {
    if (!pending) return;
    savePreImportBackup(app.settings, app.portfolio, app.operations, app.deposits);
    const snapshot =
      importMode === 'settings'
        ? {
            ...pending.snapshot,
            portfolio: app.portfolio,
            operations: app.operations,
            deposits: app.deposits
          }
        : pending.snapshot;
    importData(snapshot);
  }

  function cancelImport() {
    pending = null;
    importError = '';
  }

  async function copyBackup() {
    if (await copyText(buildExport(app.settings, app.portfolio, app.operations, app.deposits))) {
      markBackup();
      notify('JSON скопирован');
    } else {
      notify('Не удалось скопировать');
    }
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Резервная копия" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Настройки и балансы сохраняются только на этом устройстве.</p>

  {#if pending}
    <div class="card import-preview">
      <div class="srow"><span>Профиль</span><b>{pending.profileName}</b></div>
      <div class="srow"><span>Экспорт</span><b>{formatPreviewDate(pending.exportedAt)}</b></div>
      <div class="srow"><span>Схема</span><b>v{pending.schemaVersion}</b></div>
      <div class="srow"><span>На карту</span><b>{formatBYN(pending.snapshot.settings.monthlyCard)}</b></div>
      <div class="srow"><span>ДНПС</span><b>{formatBYN(pending.snapshot.settings.dnpsEmployee)}</b></div>
      <div class="srow"><span>Режим</span><b>{modeName(pending.snapshot.settings.mode)}</b></div>
      <div class="srow"><span>Цель</span><b>{formatBYN(pending.snapshot.settings.goal)}</b></div>
      <div class="srow"><span>Операций</span><b>{pending.snapshot.operations.length}</b></div>

      <div class="segmented" style="margin-top:9px">
        <button class:active={importMode === 'all'} onclick={() => (importMode = 'all')}>Заменить всё</button>
        <button class:active={importMode === 'settings'} onclick={() => (importMode = 'settings')}>Только настройки</button>
      </div>
      <p class="sheet-note">
        {importMode === 'all'
          ? 'Настройки, балансы, история и вклады будут заменены данными из файла.'
          : 'Настройки заменятся, текущие балансы, история и вклады останутся.'}
        Перед импортом сохраняется локальный снимок.
      </p>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn primary" onclick={confirmImport}>Импортировать</button>
        <button class="btn secondary" onclick={cancelImport}>Отмена</button>
      </div>
    </div>
  {:else}
    <button class="btn primary" style="width:100%" onclick={exportJson}>
      <Icon name="download" />
      Скачать JSON
    </button>
    <div class="btn-row" style="margin-top:7px">
      <button class="btn secondary" onclick={() => fileInput.click()}>
        <Icon name="upload" />
        Импорт
      </button>
      <button class="btn secondary" onclick={exportCsv}>
        <Icon name="file" />
        CSV
      </button>
    </div>

    <button class="btn ghost" style="width:100%;margin-top:7px" onclick={exportHistory} disabled={!app.operations.length}>
      <Icon name="history" />
      CSV истории ({app.operations.length})
    </button>

    <button class="btn ghost" style="width:100%;margin-top:7px" onclick={copyBackup}>
      <Icon name="copy" />
      Скопировать JSON
    </button>
  {/if}
  <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={handleFile} />
  {#if importError}
    <div class="sync-error" style="margin-top:9px">{importError}</div>
  {/if}

  <p class="sheet-note">
    JSON — полная резервная копия, включая историю. CSV плана — график платежей; CSV истории — журнал операций.
  </p>
  <div class="preview" style="margin-top:10px">
    <Icon name="lock" size={12} />
    Без аккаунта. Очистка данных сайта удалит настройки — делайте экспорт. Синхронизация с Google Диском — по желанию.
  </div>
</Sheet>
