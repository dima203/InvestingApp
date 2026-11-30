<script lang="ts">
  import { app, closeSheet, setAdvanceDay, setExcessMode, setMoney, setSalaryDay } from '../../state.svelte';
  import { base, lifeBudget, mainPayment, monthlyTransfer, savingsPlan } from '../../core/budget';
  import { formatBYN } from '../../core/money';
  import FieldInput from '../FieldInput.svelte';
  import Sheet from '../Sheet.svelte';

  const baseValue = $derived(base(app.settings));
  const lifeValue = $derived(lifeBudget(app.settings));
  const planValue = $derived(savingsPlan(app.settings));
  const transferValue = $derived(monthlyTransfer(app.settings));
  const mainValue = $derived(mainPayment(app.settings));
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Доход и аванс" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Налоги уже учтены в сумме на карте. ДНПС — отдельно, если вы участвуете.</p>

  <label class="sfield">
    <span>На карту за месяц</span>
    <FieldInput value={app.settings.monthlyCard} onchange={(value) => setMoney('monthlyCard', value)} ariaLabel="На карту за месяц" />
  </label>
  <label class="sfield">
    <span>ДНПС удержано</span>
    <FieldInput value={app.settings.dnpsEmployee} onchange={(value) => setMoney('dnpsEmployee', value)} ariaLabel="ДНПС удержано" />
  </label>
  <label class="sfield">
    <span>День зарплаты</span>
    <span class="amount num"><input type="number" min="1" max="28" value={app.settings.salaryDay} onchange={(event) => setSalaryDay(Number(event.currentTarget.value))} aria-label="День зарплаты" /><span>число</span></span>
  </label>
  <label class="sfield">
    <span>День аванса</span>
    <span class="amount num"><input type="number" min="1" max="28" value={app.settings.advanceDay} onchange={(event) => setAdvanceDay(Number(event.currentTarget.value))} aria-label="День аванса" /><span>число</span></span>
  </label>
  <label class="sfield">
    <span>Аванс {app.settings.advanceDay}-го</span>
    <FieldInput value={app.settings.advance} onchange={(value) => setMoney('advance', value)} ariaLabel="Аванс" />
  </label>

  <div class="chain">
    <div><span>На карту за месяц</span><b>{formatBYN(app.settings.monthlyCard)}</b></div>
    <div><span>+ ДНПС удержано</span><b>{formatBYN(app.settings.dnpsEmployee)}</b></div>
    <div class="sum"><span>= база до ДНПС</span><b>{formatBYN(baseValue)}</b></div>
    <div><span>80% на жизнь</span><b>{formatBYN(lifeValue)}</b></div>
    <div><span>20% в сбережения</span><b>{formatBYN(planValue)}</b></div>
    <div><span>− ДНПС</span><b>{formatBYN(app.settings.dnpsEmployee)}</b></div>
    <div class="sum"><span>= перевод с карты</span><b>{formatBYN(transferValue)}</b></div>
    <div><span>− аванс</span><b>{formatBYN(app.settings.advance)}</b></div>
    <div class="sum"><span>= основная выплата</span><b>{formatBYN(mainValue)}</b></div>
  </div>

  <div class="sfield" style="display:block">
    <span>Что делать с превышением</span>
    <div class="segmented" style="margin-top:6px">
      <button class:active={app.settings.excessMode === 'save'} onclick={() => setExcessMode('save')}>В накопления</button>
      <button class:active={app.settings.excessMode === 'split'} onclick={() => setExcessMode('split')}>80/20</button>
      <button class:active={app.settings.excessMode === 'card'} onclick={() => setExcessMode('card')}>На карту</button>
    </div>
  </div>

  <div class="preview">Основная выплата: <b>{formatBYN(mainValue)}</b> · перевод {formatBYN(transferValue)}</div>
  <p class="sheet-note">
    Налоги, льготы и медстрахование не моделируются: «на карту» — это фактическая сумма.
    Если ДНПС нет, оставьте 0. «В накопления» сохраняет бюджет на жизнь; «80/20» делит превышение; «На карту» оставляет всё на карте.
  </p>
</Sheet>
