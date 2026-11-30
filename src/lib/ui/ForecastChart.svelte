<script lang="ts">
  import type { ForecastPoint } from '../core/models';
  import { formatCompact } from '../core/money';

  let { points, horizon }: { points: ForecastPoint[]; horizon: number } = $props();

  const W = 340;
  const H = 180;
  const L = 32;
  const R = 6;
  const T = 10;
  const B = 22;
  const N = $derived(Math.max(1, points.length - 1));
  const max = $derived(Math.max(1000, ...points.map((point) => point.total)));

  const x = (month: number) => L + (W - L - R) * (month / N);
  const y = (value: number) => H - B - (H - B - T) * (value / max);
  const linePath = (key: 'total' | 'goal' | 'cushion' | 'capital') =>
    points.map((point, index) => `${index ? 'L' : 'M'}${x(point.month).toFixed(1)},${y(point[key]).toFixed(1)}`).join(' ');
  const areaPath = $derived(
    `M${x(0).toFixed(1)},${H - B} ` +
      points.map((point) => `L${x(point.month).toFixed(1)},${y(point.total).toFixed(1)}`).join(' ') +
      ` L${x(N).toFixed(1)},${H - B} Z`
  );
</script>

<svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="График роста капитала">
  <defs>
    <linearGradient id="areaGrad2" x1="0" y1="0" x2="0" y2="1">
      <stop class="grad-a" offset="0"></stop>
      <stop class="grad-b" offset="1"></stop>
    </linearGradient>
  </defs>

  {#each [0, 1, 2, 3] as index}
    {@const value = (max * index) / 3}
    {@const yy = y(value)}
    <line class="grid" x1={L} y1={yy} x2={W - R} y2={yy}></line>
    <text class="axis" x={L - 4} y={yy + 3} text-anchor="end">{formatCompact(value)}</text>
  {/each}

  {#each [0, Math.round(horizon / 2), horizon] as year}
    <text class="axis" x={x(year * 12)} y={H - 6} text-anchor="middle">{year} г.</text>
  {/each}

  <path class="area" d={areaPath}></path>
  <path class="line total" d={linePath('total')}></path>
  <path class="line goal" d={linePath('goal')}></path>
  <path class="line cushion" d={linePath('cushion')}></path>
  <path class="line capital" d={linePath('capital')}></path>
</svg>
