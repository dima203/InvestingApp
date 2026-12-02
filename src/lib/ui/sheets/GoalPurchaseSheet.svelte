<script lang="ts">
  import { app, buyGoal, closeSheet } from '../../state.svelte';
  import { goalProgress } from '../../core/goals';
  import { Decimal, ZERO, formatBYN, parseMoney } from '../../core/money';
  import FieldInput from '../FieldInput.svelte';
  import Sheet from '../Sheet.svelte';

  const goal = $derived(
    app.settings.goals.find((item) => item.id === app.purchaseGoalId) ?? null
  );
  const progress = $derived(
    goal
      ? goalProgress(app.settings.goals, app.portfolio.goal).find(
          (item) => item.goal.id === goal.id
        ) ?? null
      : null
  );
  const saved = $derived(progress?.saved ?? ZERO);
  const remainingGoals = $derived(
    goal ? app.settings.goals.filter((item) => item.id !== goal.id) : []
  );

  const initialGoal = app.settings.goals.find(
    (item) => item.id === app.purchaseGoalId
  );
  const initialSaved = initialGoal
    ? goalProgress(app.settings.goals, app.portfolio.goal).find(
        (item) => item.goal.id === initialGoal.id
      )?.saved ?? ZERO
    : ZERO;

  let paid = $state<Decimal>(Decimal.min(initialGoal?.cost ?? ZERO, initialSaved));
  let leftoverTo = $state<'goal' | 'cushion' | 'capital'>('goal');

  const remainingPot = $derived(Decimal.max(app.portfolio.goal.minus(paid), ZERO));
  const leftover = $derived(
    remainingGoals.length ? Decimal.max(saved.minus(paid), ZERO) : remainingPot
  );
  const exceedsSaved = $derived(paid.gt(saved));
  const canBuy = $derived(
    !!goal &&
      paid.gt(0) &&
      !exceedsSaved
  );

  function buy() {
    if (!goal) return;
    if (!canBuy) {
      return;
    }
    buyGoal({ goalId: goal.id, paid, leftoverTo });
  }
</script>

{#snippet footer()}
  <button class="btn secondary" onclick={closeSheet}>Отмена</button>
  <button class="btn primary" onclick={buy} disabled={!canBuy}>Купить</button>
{/snippet}

<Sheet title="Купить цель" onclose={closeSheet} footer={footer}>
  {#if !goal}
    <p class="sheet-lead">Цель не найдена. Возможно, она уже куплена.</p>
  {:else}
    <p class="sheet-lead">Можно купить раньше, если фактическая цена не больше накопленного на цель.</p>

    <div class="srow"><span>Цель</span><b>{goal.name}</b></div>
    <div class="srow"><span>Стоимость</span><b>{formatBYN(goal.cost)}</b></div>
    <div class="srow"><span>Накоплено на цель</span><b>{formatBYN(saved)}</b></div>

    <label class="sfield">
      <span>Фактическая цена покупки</span>
      <FieldInput
        value={paid}
        onchange={(value) => (paid = parseMoney(value))}
        ariaLabel="Фактическая цена покупки"
      />
    </label>

    {#if saved.lte(0)}
      <div class="sync-error">На цель пока ничего не накоплено.</div>
    {:else if exceedsSaved}
      <div class="sync-error">Цена больше накопленного на эту цель.</div>
    {/if}

    <div class="srow"><span>Остаток после покупки</span><b>{formatBYN(leftover)}</b></div>

    {#if remainingGoals.length}
      <p class="sheet-note">
        Остаток автоматически перейдёт на следующую цель: «{remainingGoals[0].name}».
      </p>
    {:else if leftover.gt(0)}
      <div class="sfield" style="margin-top:8px">
        <span>Куда остаток</span>
        <div class="segmented" style="margin-top:6px">
          <button class:active={leftoverTo === 'goal'} onclick={() => (leftoverTo = 'goal')}>Оставить в цели</button>
          <button class:active={leftoverTo === 'cushion'} onclick={() => (leftoverTo = 'cushion')}>В подушку</button>
          <button class:active={leftoverTo === 'capital'} onclick={() => (leftoverTo = 'capital')}>В капитал</button>
        </div>
      </div>
    {/if}

    <p class="sheet-note">
      Купленная цель появится в архиве и истории операций. Отменить покупку можно кнопкой
      «Отменить последнюю» в истории.
    </p>
  {/if}
</Sheet>
