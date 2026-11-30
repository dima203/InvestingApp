<script lang="ts">
  import { app, openSheet, setPayout } from '../../state.svelte';
  import { cushionTarget, lifeBudget, monthlyTransfer } from '../../core/budget';
  import { dnpsCapital, dnpsPayout } from '../../core/dnps';
  import { simulate } from '../../core/forecast';
  import { formatBYN, formatPercent } from '../../core/money';
  import { monthLabel } from '../../core/date';
  import Icon from '../Icon.svelte';
  import { cursorGlow } from '../actions/cursorGlow';

  const forecast = $derived(simulate(app.settings, app.portfolio, app.settings.mode, 20));
  const goalCurrent = $derived(app.portfolio.goal);
  const goalPct = $derived(
    app.settings.goal.gt(0) ? Math.min(100, goalCurrent.div(app.settings.goal).mul(100).toNumber()) : 0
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
  const goalDate = $derived(
    forecast.goalMonth == null
      ? 'не достигается'
      : forecast.goalMonth === 0
        ? 'уже достигнута'
        : monthLabel(forecast.goalMonth)
  );
</script>

<div class="section-title">
  <h2>Цель</h2>
  <span class="pill">{Math.round(goalPct)}%</span>
</div>
<div class="goals-grid">
  <div class="card goal-card glow-host" use:cursorGlow>
  <div class="surface-glow" aria-hidden="true"></div>
  <div class="goal-top">
    <div class="goal-badge"><Icon name="target" /></div>
    <div>
      <b>{app.settings.goalName}</b>
      <span>{goalCurrent.gte(app.settings.goal) ? 'цель достигнута' : `осталось ${formatBYN(app.settings.goal.minus(goalCurrent))}`}</span>
    </div>
    <button class="iconbtn" onclick={() => openSheet('goal')} aria-label="Изменить цель">
      <Icon name="sliders" />
    </button>
  </div>
  <div class="goal-amount">
    <b>{formatBYN(goalCurrent, false)}</b>
    <span>/ {formatBYN(app.settings.goal, false)} Br</span>
  </div>
  <div class="bar"><i style:width={`${goalPct}%`}></i></div>
  <div class="meta">
    <span>{goalDate}</span>
    <span>
      {#if app.settings.usdEnabled}
        ≈ ${goalCurrent.div(app.settings.usdRate).toNumber().toFixed(0)}
      {:else}
        USD: выкл.
      {/if}
    </span>
  </div>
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
