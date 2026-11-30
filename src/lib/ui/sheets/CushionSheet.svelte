<script lang="ts">
  import { app, closeSheet, setCushionMonths } from '../../state.svelte';
  import { cushionTarget, lifeBudget } from '../../core/budget';
  import { formatBYN } from '../../core/money';
  import Sheet from '../Sheet.svelte';

  const target = $derived(cushionTarget(app.settings));
  const coverage = $derived(app.portfolio.cushion.div(Math.max(1, lifeBudget(app.settings).toNumber())));
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Подушка" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Сколько месяцев жизни должна закрывать подушка.</p>

  <div class="choice-row">
    <button
      class="choice"
      class:active={app.settings.cushionMonths === 3}
      onclick={() => setCushionMonths(3)}
    >
      <b>3 месяца</b><span>{formatBYN(lifeBudget(app.settings).mul(3))}</span>
    </button>
    <button
      class="choice"
      class:active={app.settings.cushionMonths === 6}
      onclick={() => setCushionMonths(6)}
    >
      <b>6 месяцев</b><span>{formatBYN(lifeBudget(app.settings).mul(6))}</span>
    </button>
  </div>

  <div class="preview">
    Сейчас <b>{formatBYN(app.portfolio.cushion)} / {formatBYN(target)}</b> · {coverage.toFixed(2).replace('.', ',')} мес. жизни
  </div>
</Sheet>
