<script lang="ts">
  import { app, clearHistory, closeSheet, notify, undoLastOperation } from '../../state.svelte';
  import { formatBYN, type Decimal } from '../../core/money';
  import type { Operation } from '../../core/models';
  import { downloadHistoryCsv } from '../../storage/fileIo';
  import Icon from '../Icon.svelte';
  import Sheet from '../Sheet.svelte';

  const icons: Record<Operation['type'], string> = {
    salary: 'wallet',
    advance: 'wallet',
    vacation: 'sun',
    bonus: 'spark',
    correction: 'refresh',
    start: 'coins',
    purchase: 'check'
  };

  const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });

  function formatDate(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return dateFormatter.format(date).replace(' г.', '');
  }

  function signed(value: Decimal): string {
    return `${value.gte(0) ? '+' : '−'}${formatBYN(value.abs(), false)}`;
  }

  function detail(op: Operation): string {
    if (op.type === 'correction') return 'балансы обновлены вручную';
    if (op.type === 'purchase' && op.purchase) {
      const leftover = op.purchase.leftover.gt(0)
        ? ` · остаток ${formatBYN(op.purchase.leftover, false)}`
        : '';
      const moved =
        op.purchase.leftoverTo === 'cushion'
          ? ' · в подушку'
          : op.purchase.leftoverTo === 'capital'
            ? ' · в капитал'
            : '';
      return `куплено за ${formatBYN(op.purchase.paid, false)}${leftover}${moved}`;
    }
    return `подушка ${formatBYN(op.split.cushion, false)} · цель ${formatBYN(op.split.goal, false)} · капитал ${formatBYN(op.split.capital, false)}`;
  }

  function afterDetail(op: Operation): string {
    return `после: ${formatBYN(op.after.cushion, false)} · ${formatBYN(op.after.goal, false)} · ${formatBYN(op.after.capital, false)}`;
  }

  function operationsLabel(count: number): string {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return `${count} операция`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} операции`;
    return `${count} операций`;
  }

  function undo() {
    if (!app.operations.length) return;
    if (!confirm('Отменить последнюю операцию? Балансы вернутся к предыдущим значениям.')) return;
    undoLastOperation();
  }

  function clear() {
    if (!app.operations.length) return;
    if (!confirm('Очистить всю историю? Балансы останутся как есть.')) return;
    clearHistory();
  }

  function exportCsv() {
    downloadHistoryCsv(app.operations);
    notify('CSV истории скачан');
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="История операций" onclose={closeSheet} footer={footer}>
  {#if !app.operations.length}
    <p class="sheet-lead">Здесь появятся переводы, отпускные, премии и корректировки балансов.</p>
    <div class="preview">
      Пока пусто. Нажмите «Готово» на экране «Сегодня» — операция сразу попадёт сюда.
    </div>
  {:else}
    <p class="sheet-lead">
      {operationsLabel(app.operations.length)}. Хранятся только на этом устройстве, старые вытесняются после 500.
    </p>

    <div class="history-actions">
      <button class="btn secondary" onclick={undo}>
        <Icon name="refresh" size={14} />
        Отменить последнюю
      </button>
      <button class="btn ghost" onclick={exportCsv}>CSV</button>
      <button class="btn ghost" onclick={clear}>Очистить</button>
    </div>

    <div class="history-list">
      {#each app.operations as op (op.id)}
        <div class="history-row">
          <span class="row-ico"><Icon name={icons[op.type]} size={15} /></span>
          <div class="row-main">
            <b>{op.note || 'Операция'}</b>
            <span>{formatDate(op.at)}</span>
            <span>{detail(op)}</span>
            <span>{afterDetail(op)}</span>
          </div>
          {#if op.type !== 'correction'}
            <span class="history-amount">{signed(op.amount)}</span>
          {:else}
            <span class="history-amount muted">—</span>
          {/if}
        </div>
      {/each}
    </div>

    <p class="sheet-note">
      Отменить можно только последнюю операцию. Полный откат — через импорт резервной копии.
    </p>
  {/if}
</Sheet>
