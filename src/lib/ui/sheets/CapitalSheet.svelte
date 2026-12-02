<script lang="ts">
  import { app, addDeposit, closeSheet, openSheet, removeDeposit } from '../../state.svelte';
  import { monthlyTransfer } from '../../core/budget';
  import { D, ZERO, formatBYN, formatPercent, parseMoney, parsePercent, type Decimal } from '../../core/money';
  import { addMonths, daysBetween, formatShortDate } from '../../core/date';
  import { capitalWindowEnd, ladderDaysLeft } from '../../core/reminders';
  import type { Deposit } from '../../core/models';
  import FieldInput from '../FieldInput.svelte';
  import Sheet from '../Sheet.svelte';

  const end = $derived(capitalWindowEnd(app.meta.capitalOpenedAt));
  const left = $derived(ladderDaysLeft(app.meta.capitalOpenedAt));
  const capitalFlow = $derived(monthlyTransfer(app.settings).mul(app.settings.capitalShare));
  const depositsTotal = $derived(
    app.deposits.reduce((sum, deposit) => sum.plus(deposit.amount), ZERO)
  );

  const windowText = $derived.by(() => {
    if (!app.meta.capitalOpenedAt || !end || left === null) return 'с первого пополнения';
    if (left <= 0) return `закрыто ${formatShortDate(end)}`;
    return `до ${formatShortDate(end)} · осталось ${left} дн.`;
  });

  let amount = $state<Decimal>(D(0));
  let rate = $state<Decimal>(app.settings.depositRate);
  let openedAt = $state(new Date().toISOString().slice(0, 10));
  let termMonths = $state(12);

  function windowLabel(deposit: Deposit): string {
    const opened = new Date(deposit.openedAt);
    if (Number.isNaN(opened.getTime())) return '';
    const depositEnd = addMonths(opened, deposit.windowMonths);
    const daysLeft = daysBetween(new Date(), depositEnd);
    return daysLeft > 0
      ? `пополняется · до ${formatShortDate(depositEnd)} · ${daysLeft} дн.`
      : `окно закрыто ${formatShortDate(depositEnd)}`;
  }

  function maturityLabel(deposit: Deposit): string {
    const opened = new Date(deposit.openedAt);
    if (Number.isNaN(opened.getTime())) return '';
    return `погашение ${formatShortDate(addMonths(opened, deposit.termMonths))}`;
  }

  function add() {
    addDeposit({ amount, rate, openedAt, termMonths });
  }

  function remove(deposit: Deposit) {
    if (!confirm(`Удалить вклад на ${formatBYN(deposit.amount)}?`)) return;
    removeDeposit(deposit.id);
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Понятно</button>
{/snippet}

<Sheet title="Долгосрочный капитал" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Безотзывный вклад принимает пополнения первые 6 месяцев. Дальше открывается следующий — «лесенка».</p>

  <div class="srow"><span>Текущий баланс</span><b>{formatBYN(app.portfolio.capital)}</b></div>
  <div class="srow"><span>Ставка</span><b>{formatPercent(app.settings.depositRate)}</b></div>
  <div class="srow"><span>План пополнения</span><b>{formatBYN(capitalFlow)}/мес</b></div>
  <div class="srow"><span>Окно капитала</span><b>{windowText}</b></div>
  {#if app.deposits.length}
    <div class="srow"><span>Вклады</span><b>{app.deposits.length} · {formatBYN(depositsTotal)}</b></div>
  {/if}

  {#if end && left !== null && left > 0}
    <p class="sheet-note">
      Окно считается от первого пополнения капитала. Когда оно закроется, откройте следующий
      параллельный вклад — иначе новые взносы не пройдут.
    </p>
  {:else if end && left !== null}
    <p class="sheet-note">
      Окно первого вклада закрыто. Откройте следующий вклад в лесенке, чтобы продолжить взносы.
    </p>
    <button class="btn secondary" style="width:100%" onclick={() => openSheet('simulator')}>Сравнить вклады</button>
  {:else}
    <p class="sheet-note">
      Окно начнётся с первого пополнения капитала. До этого доля перевода копится в подушке и цели.
    </p>
  {/if}

  <div class="deposit-form">
    <div class="group-title" style="margin-top:14px">Добавить вклад</div>
    <label class="sfield">
      <span>Сумма</span>
      <FieldInput value={amount} onchange={(value) => (amount = parseMoney(value))} ariaLabel="Сумма вклада" />
    </label>
    <label class="sfield">
      <span>Ставка</span>
      <FieldInput value={rate} percent suffix="%" onchange={(value) => (rate = parsePercent(value))} ariaLabel="Ставка вклада" />
    </label>
    <label class="sfield">
      <span>Дата открытия</span>
      <span class="amount date-amount"><input type="date" bind:value={openedAt} aria-label="Дата открытия" /></span>
    </label>
    <label class="sfield">
      <span>Срок</span>
      <FieldInput
        value={termMonths}
        integer
        onchange={(value) => (termMonths = Number(value))}
        suffix="мес."
        ariaLabel="Срок вклада"
      />
    </label>
    <button class="btn secondary" style="width:100%;margin-top:8px" onclick={add}>Добавить вклад</button>
  </div>

  {#if app.deposits.length}
    <div class="deposit-list">
      {#each app.deposits as deposit (deposit.id)}
        <div class="deposit-card">
          <div class="deposit-top">
            <b>{formatBYN(deposit.amount)}</b>
            <span>{formatPercent(deposit.rate)}</span>
          </div>
          <div class="deposit-meta">
            открыт {formatShortDate(new Date(deposit.openedAt))} · {windowLabel(deposit)}
          </div>
          <div class="deposit-meta">
            {maturityLabel(deposit)} · срок {deposit.termMonths} мес.
            {#if deposit.termMonths < 12} · возможен налог с процентов{/if}
          </div>
          <button class="link danger" onclick={() => remove(deposit)}>Удалить</button>
        </div>
      {/each}
    </div>
    {#if depositsTotal.gt(app.portfolio.capital.plus('0.005'))}
      <p class="sheet-note">
        Сумма вкладов больше баланса корзины. Поправьте баланс в «Корректировке», чтобы прогноз совпадал.
      </p>
    {/if}
  {:else}
    <p class="sheet-note">
      Пока нет вкладов. Добавьте текущий — приложение покажет дату закрытия окна пополнения.
    </p>
  {/if}

  <p class="sheet-note">
    Вклады — справочные записи о том, где лежит капитал. Баланс корзины меняется через переводы
    и корректировку.
  </p>
  <p class="sheet-note">
    Вклады сроком меньше 12 месяцев могут облагаться подоходным налогом с процентов. Приложение
    этот налог не моделирует — уточните условия в банке.
  </p>
</Sheet>
