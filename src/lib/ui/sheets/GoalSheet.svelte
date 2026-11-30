<script lang="ts">
  import { app, closeSheet, setGoalName, setMoney } from '../../state.svelte';
  import { simulate } from '../../core/forecast';
  import { Decimal, formatBYN } from '../../core/money';
  import { monthLabel } from '../../core/date';
  import FieldInput from '../FieldInput.svelte';
  import Sheet from '../Sheet.svelte';

  const forecast = $derived(simulate(app.settings, app.portfolio, app.settings.mode, 20));
  const left = $derived(Decimal.max(app.settings.goal.minus(app.portfolio.goal), 0));
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Цель" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Одна цель. Приложение посчитает дату по текущему балансу и режиму.</p>

  <label class="sfield">
    <span>Название</span>
    <input
      type="text"
      value={app.settings.goalName}
      maxlength="60"
      oninput={(event) => setGoalName(event.currentTarget.value)}
    />
  </label>
  <label class="sfield">
    <span>Стоимость</span>
    <FieldInput value={app.settings.goal} onchange={(value) => setMoney('goal', value)} ariaLabel="Стоимость цели" />
  </label>
  <div class="srow"><span>Осталось</span><b>{formatBYN(left)}</b></div>

  <label class="srow toggle-row">
    <span>Пересчёт в USD</span>
    <span class="switch">
      <input type="checkbox" checked={app.settings.usdEnabled} onchange={(event) => (app.settings.usdEnabled = event.currentTarget.checked)} />
      <i></i>
    </span>
  </label>
  {#if app.settings.usdEnabled}
    <label class="sfield">
      <span>Курс USD/BYN</span>
      <FieldInput value={app.settings.usdRate} onchange={(value) => setMoney('usdRate', value)} ariaLabel="Курс USD/BYN" />
    </label>
  {/if}

  <div class="preview">
    {#if forecast.goalMonth == null}
      Цель не достигается за 20 лет при текущем потоке.
    {:else if forecast.goalMonth === 0}
      Цель уже достигнута.
    {:else}
      Ориентировочно <b>{forecast.goalMonth} мес.</b> · {monthLabel(forecast.goalMonth)}
      {#if app.settings.usdEnabled} · ≈ ${app.settings.goal.div(app.settings.usdRate).toFixed(2).replace('.', ',')}{/if}
    {/if}
  </div>
</Sheet>
