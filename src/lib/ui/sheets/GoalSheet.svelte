<script lang="ts">
  import { app, addGoal, closeSheet, removeGoal, setMoney, setRate, updateGoal } from '../../state.svelte';
  import { simulate } from '../../core/forecast';
  import { Decimal, formatBYN, parseMoney } from '../../core/money';
  import { monthLabel } from '../../core/date';
  import type { Goal } from '../../core/models';
  import FieldInput from '../FieldInput.svelte';
  import Sheet from '../Sheet.svelte';

  const forecast = $derived(simulate(app.settings, app.portfolio, app.settings.mode, 20));
  const left = $derived(Decimal.max(app.settings.goal.minus(app.portfolio.goal), 0));

  function remove(goal: Goal) {
    if (
      !confirm(
        `Удалить цель «${goal.name}»? Это не покупка: накопленные деньги останутся в цели.`
      )
    ) {
      return;
    }
    removeGoal(goal.id);
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Цели" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">
    До 5 целей. Деньги засчитываются по порядку: сначала первая, затем следующая.
  </p>

  <div class="goal-edit-list">
    {#each app.settings.goals as goal, index (goal.id)}
      <div class="goal-edit">
        <div class="goal-edit-head">
          <span>Цель {index + 1}{#if index === 0} · сейчас{/if}</span>
          <button class="link danger" onclick={() => remove(goal)}>Удалить</button>
        </div>
        <label class="sfield">
          <span>Название</span>
          <input
            type="text"
            value={goal.name}
            maxlength="60"
            oninput={(event) => updateGoal(goal.id, { name: event.currentTarget.value })}
          />
        </label>
        <label class="sfield">
          <span>Стоимость</span>
          <FieldInput
            value={goal.cost}
            onchange={(value) => updateGoal(goal.id, { cost: parseMoney(value) })}
            ariaLabel={`Стоимость цели ${index + 1}`}
          />
        </label>
      </div>
    {/each}
  </div>

  {#if !app.settings.goals.length}
    <div class="preview">Целей пока нет. Добавьте первую — остаток в корзине цели сохранится.</div>
  {/if}

  <button
    class="btn secondary"
    style="width:100%;margin-top:8px"
    onclick={addGoal}
    disabled={app.settings.goals.length >= 5}
  >
    Добавить цель
  </button>

  {#if !app.settings.goals.length && app.portfolio.goal.gt(0)}
    <div class="srow" style="margin-top:8px"><span>Свободный остаток</span><b>{formatBYN(app.portfolio.goal)}</b></div>
  {:else}
    <div class="srow" style="margin-top:8px"><span>Всего по целям</span><b>{formatBYN(app.settings.goal)}</b></div>
    <div class="srow"><span>Осталось</span><b>{formatBYN(left)}</b></div>
  {/if}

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
    <label class="sfield">
      <span>Девальвация BYN</span>
      <FieldInput
        value={app.settings.devaluationRate}
        percent
        onchange={(value) => setRate('devaluationRate', value)}
        suffix="%"
        ariaLabel="Ожидаемая девальвация BYN"
      />
    </label>
    <p class="sheet-note">
      Стресс-тест: цель индексируется на девальвацию, и прогноз ищет месяц, когда накопления покрывают подорожавшую цель. Это не прогноз курса.
    </p>
  {/if}

  {#if app.settings.goals.length}
    <div class="preview">
      {#if forecast.goalMonth == null}
        Все цели не достигаются за 20 лет при текущем потоке.
      {:else if forecast.goalMonth === 0}
        Все цели уже достигнуты.
      {:else}
        Все цели: <b>{forecast.goalMonth} мес.</b> · {monthLabel(forecast.goalMonth)}
        {#if app.settings.usdEnabled} · ≈ ${app.settings.goal.div(app.settings.usdRate).toFixed(2).replace('.', ',')}{/if}
      {/if}
    </div>
  {/if}
</Sheet>
