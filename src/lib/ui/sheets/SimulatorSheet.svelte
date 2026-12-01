<script lang="ts">
  import { app, closeSheet, notify, setHorizon, setMode } from '../../state.svelte';
  import { simulate } from '../../core/forecast';
  import { monthLabel } from '../../core/date';
  import { formatBYN } from '../../core/money';
  import ForecastChart from '../ForecastChart.svelte';
  import Sheet from '../Sheet.svelte';

  let simMode = $state(app.settings.mode);
  const scenario = $derived(
    simulate(app.settings, app.portfolio, simMode, app.settings.horizon)
  );
  const milestoneForecast = $derived(
    simulate(app.settings, app.portfolio, simMode, 20)
  );
  const milestoneYears = [1, 3, 5, 10, 20] as const;
  const capitalMilestones = $derived(
    milestoneYears.map((years) => ({
      years,
      capital:
        milestoneForecast.points[Math.min(milestoneForecast.points.length - 1, years * 12)]
          ?.capital ?? 0
    }))
  );
  const comparison = $derived(
    ([1, 2, 3] as const).map((mode) => ({
      mode,
      forecast: simulate(app.settings, app.portfolio, mode, app.settings.horizon)
    }))
  );
  const labels = { 1: 'Баланс', 2: 'Цель', 3: 'Буст' } as const;

  function scenarioDate(month: number | null): string {
    if (month == null) return '';
    if (month === 0) return 'сейчас';
    return monthLabel(month);
  }

  function apply() {
    setMode(simMode);
    closeSheet();
    notify('Режим применён');
  }
</script>

{#snippet footer()}
  <button class="btn secondary" onclick={closeSheet}>Закрыть</button>
{/snippet}

<Sheet title="Сценарии" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Как растут корзины при разных режимах. ДНПС считается отдельно.</p>

  <div class="srow" style="border:0;padding-top:0">
    <span>Горизонт</span><b>{app.settings.horizon} лет</b>
  </div>
  <input
    type="range"
    class="range"
    min="1"
    max="20"
    step="1"
    value={app.settings.horizon}
    oninput={(event) => setHorizon(Number(event.currentTarget.value))}
    aria-label="Горизонт"
  />

  <div class="segmented" style="margin-top:5px">
    <button class:active={simMode === 1} onclick={() => (simMode = 1)}>Баланс</button>
    <button class:active={simMode === 2} onclick={() => (simMode = 2)}>Цель</button>
    <button class:active={simMode === 3} onclick={() => (simMode = 3)}>Буст</button>
  </div>

  <div class="chart-legend">
    <span><i class="total"></i>Всего</span>
    <span><i class="goal"></i>Цель</span>
    <span><i class="cushion"></i>Подушка</span>
    <span><i class="capital"></i>Капитал</span>
  </div>

  <div class="chart-card">
    <ForecastChart points={scenario.points} horizon={app.settings.horizon} />
  </div>

  <div class="sim-stats">
    <div>
      <small>Цель</small>
      <b>{scenario.goalMonth == null ? '—' : `${scenario.goalMonth} мес.`}</b>
      {#if scenario.goalMonth != null}<small>{scenarioDate(scenario.goalMonth)}</small>{/if}
    </div>
    <div>
      <small>Подушка</small>
      <b>{scenario.cushionMonth == null ? '—' : `${scenario.cushionMonth} мес.`}</b>
      {#if scenario.cushionMonth != null}<small>{scenarioDate(scenario.cushionMonth)}</small>{/if}
    </div>
    <div><small>Капитал</small><b>{formatBYN(scenario.end.capital, false)} Br</b></div>
  </div>

  <div class="srow" style="margin-top:8px"><span>Капитал по годам</span><b>выбранный режим</b></div>
  <div class="sim-milestones">
    {#each capitalMilestones as item}
      <div><small>{item.years} лет</small><b>{formatBYN(item.capital, false)}</b></div>
    {/each}
  </div>

  <table class="cmp">
    <thead><tr><th>Режим</th><th>Цель</th><th>Подушка</th><th>Капитал</th></tr></thead>
    <tbody>
      {#each comparison as row}
        <tr class:sel={row.mode === simMode} onclick={() => (simMode = row.mode)}>
          <td>{labels[row.mode]}</td>
          <td>
            {row.forecast.goalMonth ?? '—'}
            {#if row.forecast.goalMonth != null}<small>{scenarioDate(row.forecast.goalMonth)}</small>{/if}
          </td>
          <td>
            {row.forecast.cushionMonth ?? '—'}
            {#if row.forecast.cushionMonth != null}<small>{scenarioDate(row.forecast.cushionMonth)}</small>{/if}
          </td>
          <td>{formatBYN(row.forecast.end.capital, false)}</td>
        </tr>
      {/each}
    </tbody>
  </table>

  <button class="btn primary" style="width:100%;margin-top:9px" onclick={apply}>Применить режим</button>
</Sheet>
