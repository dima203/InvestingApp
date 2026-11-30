<script lang="ts">
  import { app, closeSheet, openSheet } from '../../state.svelte';
  import { monthlyTransfer } from '../../core/budget';
  import { formatBYN, formatPercent } from '../../core/money';
  import { formatShortDate } from '../../core/date';
  import { capitalWindowEnd, ladderDaysLeft } from '../../core/reminders';
  import Sheet from '../Sheet.svelte';

  const end = $derived(capitalWindowEnd(app.meta.capitalOpenedAt));
  const left = $derived(ladderDaysLeft(app.meta.capitalOpenedAt));
  const capitalFlow = $derived(monthlyTransfer(app.settings).mul(app.settings.capitalShare));

  const windowText = $derived.by(() => {
    if (!app.meta.capitalOpenedAt || !end || left === null) return 'с первого пополнения';
    if (left <= 0) return `закрыто ${formatShortDate(end)}`;
    return `до ${formatShortDate(end)} · осталось ${left} дн.`;
  });
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Понятно</button>
{/snippet}

<Sheet title="Долгосрочный капитал" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Долгосрочный капитал — безотзывный вклад. Пополнения обычно доступны только первые 6 месяцев.</p>

  <div class="srow"><span>Текущий баланс</span><b>{formatBYN(app.portfolio.capital)}</b></div>
  <div class="srow"><span>Ставка</span><b>{formatPercent(app.settings.depositRate)}</b></div>
  <div class="srow"><span>План пополнения</span><b>{formatBYN(capitalFlow)}/мес</b></div>
  <div class="srow"><span>Окно пополнения</span><b>{windowText}</b></div>

  {#if end && left !== null && left > 0}
    <p class="sheet-note">
      Окно считается от первого пополнения. Когда оно закроется, откройте следующий параллельный вклад —
      иначе новые взносы не пройдут.
    </p>
  {:else if end && left !== null}
    <p class="sheet-note">
      Окно пополнения закрыто. Откройте следующий вклад в «Лесенке», чтобы продолжить взносы.
    </p>
    <button class="btn secondary" style="width:100%" onclick={() => openSheet('simulator')}>Сравнить вклады</button>
  {:else}
    <p class="sheet-note">
      Окно начнётся с первого пополнения капитала. До этого доля перевода копится в подушке и цели.
    </p>
  {/if}
</Sheet>
