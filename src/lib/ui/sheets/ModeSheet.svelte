<script lang="ts">
  import { app, closeSheet, setMode, setRate } from '../../state.svelte';
  import { allocateMonthly } from '../../core/allocation';
  import { monthlyTransfer } from '../../core/budget';
  import { ZERO, formatBYN, formatPercent } from '../../core/money';
  import Sheet from '../Sheet.svelte';

  const options = [
    { value: 1 as const, title: 'Равномерно', text: 'Часть остатка в подушку, остальное — в цель' },
    { value: 2 as const, title: 'Сначала цель', text: 'Остаток потока в цель, потом подушка' },
    { value: 3 as const, title: 'Старт в цель', text: '2 000 Br сразу в цель, подушка с нуля' }
  ];

  const share = $derived(app.settings.cushionShare);
  const capitalShare = $derived(app.settings.capitalShare);
  const transfer = $derived(monthlyTransfer(app.settings));
  const split = $derived(allocateMonthly(app.settings, app.portfolio, transfer, ZERO));
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Режим распределения" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Один режим на все месяцы. Его можно менять в любой момент.</p>

  <div class="mode-list">
    {#each options as option}
      <button
        class="mode-option"
        class:active={app.settings.mode === option.value}
        onclick={() => setMode(option.value)}
      >
        <span class="radio"></span>
        <span><b>{option.title}</b><small>{option.text}</small></span>
      </button>
    {/each}
  </div>

  <div class="sfield" style="margin-top:8px">
    <span>Долгосрочные сбережения</span>
    <b>{formatPercent(capitalShare)}</b>
  </div>
  <input
    type="range"
    class="range"
    min="0"
    max="30"
    step="1"
    value={capitalShare.mul(100).toNumber()}
    oninput={(event) => setRate('capitalShare', event.currentTarget.value)}
    aria-label="Доля перевода в долгосрочный капитал"
  />
  <div class="preview">
    Капитал ≈ <b>{formatBYN(split.capital)}</b> в месяц — берётся первым, до подушки и цели.
  </div>

  {#if app.settings.mode !== 2}
    <div class="sfield" style="margin-top:8px">
      <span>Доля остатка в подушку</span>
      <b>{formatPercent(share)}</b>
    </div>
    <input
      type="range"
      class="range"
      min="0"
      max="100"
      step="1"
      value={share.mul(100).toNumber()}
      oninput={(event) => setRate('cushionShare', event.currentTarget.value)}
      aria-label="Доля потока в подушку"
    />
  {/if}

  <div class="preview">
    Остаток: подушка <b>{formatBYN(split.cushion)}</b> · цель {formatBYN(split.goal)}
  </div>
  <div class="preview">
    {app.settings.mode === 1 ? 'Режим «Равномерно»' : app.settings.mode === 2 ? 'Режим «Сначала цель»' : 'Режим «Старт в цель»'} · перевод {formatBYN(transfer)}/мес
  </div>
</Sheet>
