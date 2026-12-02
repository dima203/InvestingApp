<script lang="ts">
  import { app, closeSheet, setMoney, setPayout, setRate } from '../../state.svelte';
  import { dnpsCapital, dnpsPayout } from '../../core/dnps';
  import { formatBYN } from '../../core/money';
  import FieldInput from '../FieldInput.svelte';
  import Sheet from '../Sheet.svelte';

  const capital = $derived(dnpsCapital(app.settings));
  const payout = $derived(dnpsPayout(app.settings));
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="ДНПС" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">ДНПС не моделируется: вводите фактические суммы из расчётного листка и приложения «Стравита».</p>

  <label class="sfield">
    <span>Удержано на ДНПС</span>
    <FieldInput value={app.settings.dnpsEmployee} onchange={(value) => setMoney('dnpsEmployee', value)} ariaLabel="Удержано на ДНПС" />
  </label>
  <label class="sfield">
    <span>Всего в ДНПС с работодателем</span>
    <FieldInput value={app.settings.dnpsTotal} onchange={(value) => setMoney('dnpsTotal', value)} ariaLabel="Всего в ДНПС" />
  </label>
  <label class="sfield">
    <span>Ставка рефинансирования</span>
    <FieldInput value={app.settings.refinanceRate} percent onchange={(value) => setRate('refinanceRate', value)} suffix="%" ariaLabel="Ставка рефинансирования" />
  </label>
  <label class="sfield">
    <span>Срок до пенсии</span>
    <FieldInput value={app.settings.yearsToPension} integer onchange={(value) => (app.settings.yearsToPension = Math.max(1, Math.min(40, Number(value) || 20)))} suffix="лет" ariaLabel="Срок до пенсии" />
  </label>

  <div class="srow">
    <span>Срок выплаты</span>
    <span class="segmented" style="width:130px">
      <button class:active={app.settings.payoutYears === 5} onclick={() => setPayout(5)}>5 лет</button>
      <button class:active={app.settings.payoutYears === 10} onclick={() => setPayout(10)}>10 лет</button>
    </span>
  </div>

  <div class="preview">
    {#if app.settings.dnpsTotal.gt(0)}
      Удержание <b>{formatBYN(app.settings.dnpsEmployee)}</b> · в «Стравиту» <b>{formatBYN(app.settings.dnpsTotal)}/мес</b> · капитал <b>{formatBYN(capital, false)} Br</b> · прибавка {formatBYN(payout)}/мес
    {:else}
      Укажите сумму в ДНПС с работодателем, чтобы увидеть прогноз. Дневной бюджет от неё не зависит.
    {/if}
  </div>
  <p class="sheet-note">
    Расчёт носит информационный характер и не является индивидуальной инвестиционной рекомендацией.
    Условия программы и ставки могут измениться.
  </p>
</Sheet>
