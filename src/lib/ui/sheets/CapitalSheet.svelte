<script lang="ts">
  import { app, closeSheet } from '../../state.svelte';
  import { formatBYN, formatPercent } from '../../core/money';
  import Sheet from '../Sheet.svelte';
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Понятно</button>
{/snippet}

<Sheet title="Долгосрочный капитал" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Долгосрочный капитал — безотзывный вклад. Пополнения обычно доступны только первые 6 месяцев.</p>
  <div class="srow"><span>Текущий баланс</span><b>{formatBYN(app.portfolio.capital)}</b></div>
  <div class="srow"><span>Ставка</span><b>{formatPercent(app.settings.depositRate)}</b></div>
  <div class="srow"><span>Окно пополнения</span><b>6 месяцев</b></div>
  <p class="sheet-note">Когда окно закрывается, приложение напомнит открыть следующий параллельный вклад — «лесенка».</p>
</Sheet>
