<script lang="ts">
  import { app, closeSheet, finishOnboarding, notify, refreshReceived } from '../../state.svelte';
  import { syncGoalTotals } from '../../core/goals';
  import { formatMoneyInput, parseMoney } from '../../core/money';
  import Sheet from '../Sheet.svelte';

  let step = $state(1);
  let net = $state(formatMoneyInput(app.settings.monthlyCard));
  let dnps = $state(formatMoneyInput(app.settings.dnpsEmployee));
  let goalName = $state(app.settings.goalName);
  let goal = $state(formatMoneyInput(app.settings.goal));
  let months = $state(app.settings.cushionMonths);

  function next() {
    if (step === 1) {
      app.settings.monthlyCard = parseMoney(net);
      app.settings.dnpsEmployee = parseMoney(dnps);
      if (app.settings.dnpsEmployee.eq(0)) app.settings.dnpsTotal = parseMoney('0');
      else if (app.settings.dnpsTotal.lte(0)) app.settings.dnpsTotal = parseMoney('113.16');
      refreshReceived();
      step = 2;
      return;
    }
    if (step === 2) {
      const name = goalName.trim().slice(0, 60) || 'Цель';
      const cost = parseMoney(goal);
      const first = app.settings.goals[0];
      app.settings.goals = first
        ? app.settings.goals.map((item, index) =>
            index === 0 ? { ...item, name, cost } : item
          )
        : [{ id: 'goal-1', name, cost }];
      syncGoalTotals(app.settings);
      step = 3;
      return;
    }
    app.settings.cushionMonths = months;
    finishOnboarding();
    closeSheet();
    notify('Готово. Можно считать');
  }

  function skip() {
    finishOnboarding();
    closeSheet();
    notify('Можно настроить позже');
  }
</script>

{#snippet footer()}
  <button class="btn ghost" onclick={skip}>Пропустить</button>
  <button class="btn primary" onclick={next}>{step === 3 ? 'Начать' : 'Далее'}</button>
{/snippet}

<Sheet title="Настройка" onclose={closeSheet} footer={footer}>
  <div class="onb-progress"><i style:width={`${(step / 3) * 100}%`}></i></div>

  {#if step === 1}
    <div class="onb-kicker">Шаг 1 из 3</div>
    <div class="onb-title">Сколько приходит на карту за месяц?</div>
    <p class="onb-lead">После всех налогов. Налоги не моделируем — берём фактическую сумму.</p>
    <label class="sfield">
      <span>На карту за месяц</span>
      <span class="amount"><input bind:value={net} inputmode="decimal" aria-label="На карту за месяц" /><span>Br</span></span>
    </label>
    <label class="sfield">
      <span>ДНПС удержано</span>
      <span class="amount"><input bind:value={dnps} inputmode="decimal" aria-label="ДНПС удержано" /><span>Br</span></span>
    </label>
    <div class="onb-hint">Оба числа — из расчётного листка. Если ДНПС нет, оставьте 0.</div>
  {:else if step === 2}
    <div class="onb-kicker">Шаг 2 из 3</div>
    <div class="onb-title">На что копите?</div>
    <p class="onb-lead">Одна цель для старта. Другие можно добавить позже в «Целях».</p>
    <label class="sfield">
      <span>Название</span>
      <input type="text" bind:value={goalName} maxlength="60" />
    </label>
    <label class="sfield">
      <span>Стоимость</span>
      <span class="amount"><input bind:value={goal} inputmode="decimal" aria-label="Стоимость цели" /><span>Br</span></span>
    </label>
  {:else}
    <div class="onb-kicker">Шаг 3 из 3</div>
    <div class="onb-title">Подушка на сколько месяцев?</div>
    <p class="onb-lead">Резерв на случай потери дохода. Обычно 3–6 месяцев.</p>
    <div class="choice-row">
      <button class="choice" class:active={months === 3} onclick={() => (months = 3)}>
        <b>3 месяца</b><span>{formatMoneyInput(parseMoney(net).plus(parseMoney(dnps)).mul('0.8').mul(3))} Br</span>
      </button>
      <button class="choice" class:active={months === 6} onclick={() => (months = 6)}>
        <b>6 месяцев</b><span>{formatMoneyInput(parseMoney(net).plus(parseMoney(dnps)).mul('0.8').mul(6))} Br</span>
      </button>
    </div>
    <div class="onb-hint">Потом всё это можно изменить в «Ещё».</div>
  {/if}
</Sheet>
