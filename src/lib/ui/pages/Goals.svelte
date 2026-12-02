<script lang="ts">
  import { app, moveGoalLeftover, openGoalPurchase, openSheet, setPayout } from '../../state.svelte';
  import { cushionTarget, lifeBudget, monthlyTransfer } from '../../core/budget';
  import { activeGoalProgress, goalProgress } from '../../core/goals';
  import { dnpsCapital, dnpsPayout } from '../../core/dnps';
  import { goalIndexFactor, simulate } from '../../core/forecast';
  import { Decimal, formatBYN, formatPercent } from '../../core/money';
  import { formatShortDate, monthLabel } from '../../core/date';
  import Icon from '../Icon.svelte';
  import { cursorGlow } from '../actions/cursorGlow';

  const forecast = $derived(simulate(app.settings, app.portfolio, app.settings.mode, 20));
  const goalsSaved = $derived(app.portfolio.goal);
  const totalCost = $derived(app.settings.goal);
  const totalPct = $derived(
    totalCost.gt(0) ? Math.min(100, goalsSaved.div(totalCost).mul(100).toNumber()) : 0
  );
  const goalItems = $derived(goalProgress(app.settings.goals, goalsSaved));
  const activeGoalItem = $derived(activeGoalProgress(app.settings, goalsSaved));
  const focus = $derived(activeGoalItem ?? goalItems[0] ?? null);
  const otherGoals = $derived(
    focus ? goalItems.filter((item) => item.goal.id !== focus.goal.id) : goalItems
  );
  const focusPct = $derived(
    focus && focus.goal.cost.gt(0)
      ? Math.min(100, focus.saved.div(focus.goal.cost).mul(100).toNumber())
      : 0
  );
  const focusLeft = $derived(focus ? Decimal.max(focus.goal.cost.minus(focus.saved), 0) : 0);
  const purchases = $derived(
    app.operations.filter((operation) => operation.type === 'purchase' && operation.purchase)
  );

  const cushionCurrent = $derived(app.portfolio.cushion);
  const cushionGoal = $derived(cushionTarget(app.settings));
  const cushionPct = $derived(
    cushionGoal.gt(0) ? Math.min(100, cushionCurrent.div(cushionGoal).mul(100).toNumber()) : 0
  );
  const coverage = $derived(cushionCurrent.div(Math.max(1, lifeBudget(app.settings).toNumber())));
  const capitalFlow = $derived(monthlyTransfer(app.settings).mul(app.settings.capitalShare));
  const pensionFv = $derived(dnpsCapital(app.settings));
  const pensionMonthly = $derived(dnpsPayout(app.settings));

  function goalDate(cumulative: Decimal): string {
    const factor = goalIndexFactor(app.settings);
    const index = forecast.points.findIndex((point) =>
      new Decimal(point.goal).gte(cumulative.mul(factor.pow(point.month)))
    );
    if (index < 0) return 'не достигается';
    if (index === 0) return 'уже достигнута';
    return monthLabel(index);
  }

  function usdLabel(value: Decimal): string {
    const amount = value.div(app.settings.usdRate).toNumber();
    return `$${amount.toLocaleString('ru-RU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }
</script>

<div class="section-title">
  <h2>Цели</h2>
  <span class="pill">{Math.round(totalPct)}%</span>
</div>
<div class="goals-grid">
  <div class="goal-stack">
    {#if focus}
      <div class="card goal-card glow-host" use:cursorGlow>
        <div class="surface-glow" aria-hidden="true"></div>
        <div class="goal-top">
          <div class="goal-badge"><Icon name="target" /></div>
          <div>
            <b>{focus.goal.name}</b>
            <span>
              {#if activeGoalItem}
                осталось {formatBYN(focusLeft)}
              {:else}
                все цели достигнуты
              {/if}
            </span>
          </div>
          <button class="iconbtn" onclick={() => openSheet('goal')} aria-label="Изменить цели">
            <Icon name="sliders" />
          </button>
        </div>
        <div class="goal-amount">
          <b>{formatBYN(focus.saved, false)}</b>
          <span>/ {formatBYN(focus.goal.cost, false)} Br</span>
        </div>
        <div class="bar"><i style:width={`${focusPct}%`}></i></div>
        <div class="meta">
          <span>{activeGoalItem ? goalDate(focus.cumulative) : 'готово'}</span>
          <span>
            {#if app.settings.usdEnabled}
              цель ≈ {usdLabel(focus.goal.cost)}
            {:else}
              USD: выкл.
            {/if}
          </span>
        </div>
        {#if focus.saved.gt(0)}
          <button
            class="btn primary"
            style="width:100%;margin-top:9px"
            onclick={() => openGoalPurchase(focus.goal.id)}
          >
            {focus.reached ? 'Купить цель' : 'Купить сейчас'}
          </button>
        {/if}
      </div>
    {/if}

    {#if otherGoals.length}
      <div class="card goal-list">
        {#each otherGoals as item (item.goal.id)}
          <div class="goal-row">
            <span class="sdot"></span>
            <span class="goal-row-main">
              <b>{item.goal.name}</b>
              <span>
                {item.reached ? 'достигнута' : `${formatBYN(item.saved)} из ${formatBYN(item.goal.cost)}`}
              </span>
            </span>
            {#if item.reached}
              <button class="link" onclick={() => openGoalPurchase(item.goal.id)}>Купить</button>
            {:else}
              <span class="goal-row-date">{goalDate(item.cumulative)}</span>
            {/if}
          </div>
        {/each}
      </div>
    {/if}

    {#if !app.settings.goals.length}
      <div class="card goal-card empty-goal">
        <div class="row-head">
          <div class="row-ico"><Icon name={app.portfolio.goal.gt(0) ? 'coins' : 'target'} /></div>
          <div>
            <b>{app.portfolio.goal.gt(0) ? 'Свободный остаток на цели' : 'Целей пока нет'}</b>
            <span>{app.portfolio.goal.gt(0) ? 'можно оставить до следующей цели' : 'добавьте новую цель'}</span>
          </div>
        </div>
        {#if app.portfolio.goal.gt(0)}
          <div class="goal-amount"><b>{formatBYN(app.portfolio.goal, false)}</b><span> Br</span></div>
          <div class="btn-row" style="margin-top:8px">
            <button class="btn secondary" onclick={() => openSheet('goal')}>Добавить цель</button>
          </div>
          <div class="btn-row" style="margin-top:6px">
            <button class="btn ghost" onclick={() => moveGoalLeftover('cushion')}>В подушку</button>
            <button class="btn ghost" onclick={() => moveGoalLeftover('capital')}>В капитал</button>
          </div>
        {:else}
          <p class="sheet-note">Когда появится новая цель, добавьте её здесь.</p>
          <button class="btn primary" style="width:100%;margin-top:8px" onclick={() => openSheet('goal')}>Добавить цель</button>
        {/if}
      </div>
    {/if}

    {#if purchases.length}
      <details class="card goal-archive">
        <summary>Куплено · {purchases.length}</summary>
        {#each purchases as operation (operation.id)}
          {#if operation.purchase}
            <div class="goal-row">
              <span class="row-ico"><Icon name="check" size={14} /></span>
              <span class="goal-row-main">
                <b>{operation.purchase.goal.name}</b>
                <span>{formatShortDate(new Date(operation.at))} · за {formatBYN(operation.purchase.paid)}</span>
              </span>
              <span class="goal-row-date">
                {#if operation.purchase.leftover.gt(0)}
                  {operation.purchase.leftoverTo === 'goal'
                    ? `+${formatBYN(operation.purchase.leftover, false)}`
                    : `→ ${operation.purchase.leftoverTo === 'cushion' ? 'подушка' : 'капитал'}`}
                {/if}
              </span>
            </div>
          {/if}
        {/each}
      </details>
    {/if}
  </div>

<div class="card cushion-card glow-host" use:cursorGlow>
  <div class="surface-glow" aria-hidden="true"></div>
  <div class="row-head">
    <div class="row-ico"><Icon name="shield" /></div>
    <div><b>Подушка</b><span>{app.settings.cushionMonths} мес. расходов</span></div>
    <button class="link" onclick={() => openSheet('cushion')}>Изменить</button>
  </div>
  <div class="goal-amount small">
    <b>{formatBYN(cushionCurrent, false)}</b>
    <span>/ {formatBYN(cushionGoal, false)} Br</span>
  </div>
  <div class="bar amber"><i style:width={`${cushionPct}%`}></i></div>
  <div class="meta">
    <span><b>{coverage.toFixed(2).replace('.', ',')}</b> мес. жизни</span>
    <span>{Math.round(cushionPct)}%</span>
  </div>
</div>

<div class="card pension-card">
  <div class="row-head">
    <div class="row-ico"><Icon name="spark" /></div>
    <div>
      <b>Пенсия · ДНПС</b>
      <span>{app.settings.yearsToPension} лет{app.settings.dnpsTotal.gt(0) ? ` · ${formatBYN(app.settings.dnpsTotal)}/мес` : ' · нет ДНПС'}</span>
    </div>
    <button class="link" onclick={() => openSheet('dnps')}>Подробнее</button>
  </div>
  <div class="pension-big">{formatBYN(pensionFv, false)} <small>Br</small></div>
  <div class="payout-toggle">
    <button class:active={app.settings.payoutYears === 5} onclick={() => setPayout(5)}>5 лет</button>
    <button class:active={app.settings.payoutYears === 10} onclick={() => setPayout(10)}>10 лет</button>
  </div>
  <div class="pension-meta">Прибавка <b>{formatBYN(pensionMonthly)}/мес</b></div>
</div>

<div class="card capital-row">
  <div class="row-ico"><Icon name="coins" /></div>
  <div>
    <b>Долгосрочный капитал</b>
    <span>{formatBYN(app.portfolio.capital)} · {formatPercent(app.settings.depositRate)}{#if capitalFlow.gt(0)} · +{formatBYN(capitalFlow)}/мес{/if}</span>
  </div>
  <button class="link" onclick={() => openSheet('capital')}>Лесенка</button>
</div>

<button class="btn secondary goals-action" style="width:100%" onclick={() => openSheet('simulator')}>
  <Icon name="chart" />
  Сравнить стратегии
</button>
</div>
