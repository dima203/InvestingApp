<script lang="ts">
  import { app, clearBusy, closeSheet, importData, markBackup, notify, setBusy } from '../../state.svelte';
  import { buildExport, downloadCsv, downloadHistoryCsv, downloadJson, importJsonFile } from '../../storage/fileIo';
  import { copyText } from '../clipboard';
  import Icon from '../Icon.svelte';
  import Sheet from '../Sheet.svelte';

  let fileInput: HTMLInputElement;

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
    setBusy('Импортируем данные…');
    try {
      const snapshot = await importJsonFile(file);
      importData(snapshot);
    } catch (error) {
      notify(`Ошибка импорта: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`);
    } finally {
      input.value = '';
      const left = Math.max(0, 650 - (Date.now() - started));
      window.setTimeout(clearBusy, left);
    }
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
  <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={handleFile} />

  <button class="btn ghost" style="width:100%;margin-top:7px" onclick={exportHistory} disabled={!app.operations.length}>
    <Icon name="history" />
    CSV истории ({app.operations.length})
  </button>

  <button class="btn ghost" style="width:100%;margin-top:7px" onclick={copyBackup}>
    <Icon name="copy" />
    Скопировать JSON
  </button>

  <p class="sheet-note">
    JSON — полная резервная копия, включая историю. CSV плана — график платежей; CSV истории — журнал операций.
  </p>
  <div class="preview" style="margin-top:10px">
    <Icon name="lock" size={12} />
    Без аккаунта. Очистка данных сайта удалит настройки — делайте экспорт. Синхронизация с Google Диском — по желанию.
  </div>
</Sheet>
