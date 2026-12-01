<script lang="ts">
  import { app, closeSheet, notify, recordCorrection } from '../../state.svelte';
  import { formatBYN, parseMoney } from '../../core/money';
  import type { Portfolio } from '../../core/models';
  import FieldInput from '../FieldInput.svelte';
  import Sheet from '../Sheet.svelte';

  const before: Portfolio = {
    cushion: app.portfolio.cushion,
    goal: app.portfolio.goal,
    capital: app.portfolio.capital
  };

  const total = $derived(app.portfolio.cushion.plus(app.portfolio.goal).plus(app.portfolio.capital));

  function setBalance(key: 'cushion' | 'goal' | 'capital', value: string) {
    const parsed = parseMoney(value);
    if (parsed.lt(0)) {
      notify('Баланс не может быть отрицательным');
      return;
    }
    app.portfolio[key] = parsed;
  }

  function done() {
    recordCorrection(before);
    closeSheet();
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={done}>Готово</button>
{/snippet}

<Sheet title="Корректировка балансов" onclose={done} footer={footer}>
  <p class="sheet-lead">
    Поставьте фактические суммы, которые сейчас лежат на счетах. Это нужно, если вы перевели не ту сумму,
    сделали перевод вручную или банк уже начислил проценты.
  </p>

  <label class="sfield">
    <span>Подушка</span>
    <FieldInput value={app.portfolio.cushion} onchange={(value) => setBalance('cushion', value)} ariaLabel="Баланс подушки" />
  </label>
  <label class="sfield">
    <span>Цель</span>
    <FieldInput value={app.portfolio.goal} onchange={(value) => setBalance('goal', value)} ariaLabel="Баланс цели" />
  </label>
  <label class="sfield">
    <span>Капитал</span>
    <FieldInput value={app.portfolio.capital} onchange={(value) => setBalance('capital', value)} ariaLabel="Баланс капитала" />
  </label>

  <div class="srow"><span>Всего в корзинах</span><b>{formatBYN(total)}</b></div>

  <p class="sheet-note">
    После корректировки приложение будет считать переводы и прогнозы от этих сумм. В историю попадёт
    одна запись «Корректировка балансов», её можно отменить.
  </p>
</Sheet>
