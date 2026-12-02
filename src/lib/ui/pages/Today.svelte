<script lang="ts">
  import { app, applyBonus, applyInitialCapital, applyPayday, applyVacation, inputKey, notify, openSheet, resetPayoutInput, setMoney, setPayoutType, snoozeBackup, snoozeLadder, startNextMonth } from '../../state.svelte';
  import { calculatePayday } from '../../core/payday';
  import { activeGoal } from '../../core/goals';
  import { bonusSave, splitVacation } from '../../core/vacation';
  import { allocateExtra, initialLiving, initialSplit } from '../../core/allocation';
  import { base } from '../../core/budget';
  import { D, Decimal, ZERO, formatBYN, formatPercent, parseMoney } from '../../core/money';
  import { capitalWindowEnd, daysSince, isBackupDue, isLadderDue, ladderDaysLeft } from '../../core/reminders';
  import { formatShortDate, todayLabel } from '../../core/date';
  import type { PayoutType } from '../../core/models';
  import LiquidTabs from '../LiquidTabs.svelte';
  import { cursorGlow } from '../actions/cursorGlow';
  import { ripple } from '../actions/ripple';
  import { copyText } from '../clipboard';
  import FieldInput from '../FieldInput.svelte';
  import Icon from '../Icon.svelte';

  let startTotal = $state(app.settings.startCapital);

  const result = $derived(
    calculatePayday(app.settings, app.portfolio, {
      cardBefore: parseMoney(app.inputs.cardBefore),
      received: parseMoney(app.inputs.received),
      vacation: app.mixed
        ? {
            amount: parseMoney(app.inputs.vacationAmount),
            days: app.inputs.vacationDays,
            nextDays: app.inputs.vacationNextDays
          }
        : undefined
    })
  );

  const vacation = $derived(
    splitVacation(
      {
        amount: parseMoney(app.inputs.vacationAmount),
        days: app.inputs.vacationDays,
        nextDays: app.inputs.vacationNextDays
      },
      app.settings.vacationSaveRate
    )
  );

  const bonus = $derived(bonusSave(parseMoney(app.inputs.bonusAmount), app.inputs.bonusShare));
  const bonusSpend = $derived(parseMoney(app.inputs.bonusAmount).minus(bonus));

  const cardNow = $derived(parseMoney(app.inputs.cardBefore));
  const salaryIn = $derived(parseMoney(app.inputs.received));
  const incoming = $derived(salaryIn.plus(app.mixed ? vacation.amount : 0));

  const applied = $derived(app.appliedKey !== '' && app.appliedKey === inputKey());

  const previewSplit = $derived(
    applied
      ? { cushion: ZERO, goal: ZERO, capital: ZERO }
      : app.payout === 'vacation'
        ? allocateExtra(app.settings, app.portfolio, vacation.save)
        : app.payout === 'bonus'
          ? allocateExtra(app.settings, app.portfolio, bonus)
          : result.split
  );

  const emptyPortfolio = $derived(
    app.portfolio.cushion.eq(0) && app.portfolio.goal.eq(0) && app.portfolio.capital.eq(0)
  );

  const startLiving = $derived(initialLiving(app.settings, startTotal));
  const startSavings = $derived(Decimal.max(startTotal.minus(startLiving), 0));
  const startSplit = $derived(initialSplit(app.settings, startSavings));
  const startStrategy = $derived(
    app.settings.mode === 1
      ? 'Равномерно'
      : app.settings.mode === 2
        ? 'Сначала цель'
        : 'Старт в цель'
  );
  const salaryShort = $derived(result.expected.minus(salaryIn).gt(1));
  const budgetShort = $derived(result.budget.lt(result.life.minus(1)));
  const noTransfer = $derived(result.totalTransfer.lte('0.005'));

  const paydayToday = new Date().getDate() === app.settings.salaryDay;
  const backupDue = $derived(
    isBackupDue({
      lastBackupAt: app.meta.lastBackupAt,
      snoozedUntil: app.meta.backupSnoozedUntil,
      operations: app.operations.length,
      onboarding: app.onboarding,
      days: app.settings.backupReminderDays
    })
  );
  const backupAge = $derived(daysSince(app.meta.lastBackupAt));
  const ladderDue = $derived(
    isLadderDue({
      openedAt: app.meta.capitalOpenedAt,
      hasCapital: app.portfolio.capital.gt(0),
      snoozedUntil: app.meta.ladderSnoozedUntil
    })
  );
  const ladderLeft = $derived(ladderDaysLeft(app.meta.capitalOpenedAt));
  const ladderEnd = $derived(capitalWindowEnd(app.meta.capitalOpenedAt));
  const ladderText = $derived(
    ladderLeft === null || !ladderEnd
      ? ''
      : ladderLeft > 0
        ? `Осталось ${ladderLeft} дн. · до ${formatShortDate(ladderEnd)}`
        : `Окно закрыто ${formatShortDate(ladderEnd)} · откройте следующий вклад`
  );

  function distributeStart() {
    if (startTotal.lte(0)) {
      notify('Введите сумму больше 0');
      return;
    }
    if (startSavings.lte(0)) {
      notify('Сумма на руках не больше месячного бюджета — распределять нечего');
      return;
    }
    app.settings.startCapital = startSavings;
    applyInitialCapital(startSavings);
  }

  async function copyChecklist() {
    const goalName = activeGoal(app.settings, app.portfolio.goal)?.name ?? 'Цели';
    const lines = [
      'День зарплаты',
      `1. ДНПС: ${formatBYN(app.settings.dnpsEmployee)} (удержано)`,
      `2. Подушка: ${formatBYN(result.split.cushion)}`,
      `3. Цель «${goalName}»: ${formatBYN(result.split.goal)}`
    ];
    if (result.vacation) {
      lines.push(
        `Отпускные: ${formatBYN(result.vacation.amount)} · заморозить ${formatBYN(result.vacation.frozen)} · в копилку ${formatBYN(result.vacation.save)}`
      );
    }
    if (result.split.capital.gt('0.005')) {
      lines.push(`4. Капитал: ${formatBYN(result.split.capital)}`);
    }
    lines.push(
      `Оставить на карте до аванса: ${formatBYN(result.cardLeft)}`,
      `Итого перевод: ${formatBYN(result.totalTransfer)} · бюджет ${formatBYN(result.budget)}`
    );
    if (await copyText(lines.join('\n'))) notify('Чек-лист скопирован');
    else notify('Не удалось скопировать');
  }
</script>

<div class="day-line">
  <span>{todayLabel()}</span>
  <span>{formatBYN(result.life)} на жизнь</span>
</div>

{#if paydayToday}
  <div class="reminder payday">
    <span class="row-ico"><Icon name="wallet" size={16} /></span>
    <div class="reminder-main">
      <b>Сегодня день зарплаты</b>
      <span>Введите фактическую сумму и нажмите «Готово».</span>
    </div>
  </div>
{/if}

{#if app.onboarding}
  <button class="onboard-banner" onclick={() => openSheet('onboarding')}>
    <div><b>Настроим за 3 шага</b><span>доход → цель → подушка</span></div>
    <Icon name="chev" size={14} />
  </button>
{/if}

{#if backupDue}
  <div class="reminder">
    <span class="row-ico"><Icon name="download" size={16} /></span>
    <div class="reminder-main">
      <b>Резервная копия</b>
      <span>{backupAge === null ? 'Ещё ни разу не делали' : `Последняя ${backupAge} дн. назад`}</span>
    </div>
    <button class="link" onclick={() => openSheet('data')}>Экспорт</button>
    <button class="link" onclick={snoozeBackup}>Позже</button>
  </div>
{/if}

{#if ladderDue}
  <div class="reminder">
    <span class="row-ico"><Icon name="coins" size={16} /></span>
    <div class="reminder-main">
      <b>Окно пополнения капитала</b>
      <span>{ladderText}</span>
    </div>
    <button class="link" onclick={() => openSheet('capital')}>Лесенка</button>
    <button class="link" onclick={snoozeLadder}>Позже</button>
  </div>
{/if}

{#if emptyPortfolio}
  <div class="card start-card">
    <div class="row-head">
      <div class="row-ico"><Icon name="coins" /></div>
      <div><b>С чего начинаете?</b><span>Остаток по стратегии «{startStrategy}»</span></div>
    </div>
    <div class="start-fields">
      <label class="sfield">
        <span>Сумма на руках</span>
        <FieldInput value={startTotal} onchange={(value) => (startTotal = parseMoney(value))} ariaLabel="Сумма на руках" />
      </label>
    </div>
    <div class="srow"><span>На жизнь · {formatPercent(D(1).minus(app.settings.savingsRate))} дохода</span><b>{formatBYN(startLiving)}</b></div>
    <div class="srow"><span>В корзины</span><b>{formatBYN(startSavings)}</b></div>
    {#if startSavings.gt('0.005')}
      <div class="preview">
        Подушка {formatBYN(startSplit.cushion)} · Цель {formatBYN(startSplit.goal)}{#if startSplit.capital.gt('0.005')}{' · '}Капитал {formatBYN(startSplit.capital)}{/if}
      </div>
    {/if}
    <button class="btn primary" style="width:100%;margin-top:10px" onclick={distributeStart}>Распределить</button>
    <p class="sheet-note">
      На жизнь — до {formatPercent(D(1).minus(app.settings.savingsRate))} от базы {formatBYN(base(app.settings))}, но не больше суммы на руках. Эта сумма остаётся на карте, остальное делится по стратегии.
    </p>
  </div>
{/if}

<div class="page-grid today-grid">
  <div class="page-primary">
    <div class="chips">
      <button class="chip" onclick={() => openSheet('income')}>
        <span class="chip-txt"><span>Зарплата</span><b>{formatBYN(app.settings.monthlyCard, false)}</b></span>
        <Icon name="chev" size={12} />
      </button>
      <button class="chip" onclick={() => openSheet('goal')}>
        <span class="chip-txt"><span>{app.settings.goals.length > 1 ? 'Цели' : 'Цель'}</span><b>{app.settings.goals.length ? formatBYN(app.settings.goal, false) : 'нет'}</b></span>
        <Icon name="chev" size={12} />
      </button>
      <button class="chip" onclick={() => openSheet('mode')}>
        <span class="chip-txt"><span>Режим</span><b>{app.settings.mode === 1 ? 'Баланс' : app.settings.mode === 2 ? 'Цель' : 'Буст'}</b></span>
        <Icon name="chev" size={12} />
      </button>
    </div>

    <LiquidTabs
      class="payout-switch"
      label="Тип выплаты"
      value={app.payout}
      items={[
        { value: 'salary', label: 'Зарплата' },
        { value: 'advance', label: 'Аванс' },
        { value: 'vacation', label: 'Отпускные' },
        { value: 'bonus', label: 'Премия' }
      ]}
      onchange={(next) => setPayoutType(next as PayoutType)}
    />

    <div class="card inputs">
      {#if app.payout === 'salary'}
        <div class="field">
          <div><div class="flabel">Остаток на карте</div><div class="fhint">перед зарплатой</div></div>
          <FieldInput
            value={cardNow}
            onchange={(value) => (app.inputs.cardBefore = value)}
            ariaLabel="Остаток на карте"
          />
        </div>
        <div class="field">
          <div>
            <div class="flabel">{app.mixed ? 'Зарплата на карту' : 'Пришло на карту'}</div>
            <div class="fhint">{app.mixed ? 'без отпускных' : 'остаток после аванса'}</div>
          </div>
          <FieldInput
            value={salaryIn}
            onchange={(value) => (app.inputs.received = value)}
            ariaLabel="Пришло на карту"
          />
        </div>
        <label class="mix-row">
          <span>Пришли вместе с отпускными</span>
          <span class="switch"><input type="checkbox" bind:checked={app.mixed} /><i></i></span>
        </label>
        {#if app.mixed}
          <div class="field">
            <div><div class="flabel">Отпускные</div><div class="fhint">сверху к зарплате</div></div>
            <FieldInput
              value={parseMoney(app.inputs.vacationAmount)}
              onchange={(value) => (app.inputs.vacationAmount = value)}
              ariaLabel="Сумма отпускных"
            />
          </div>
          <div class="field">
            <div><div class="flabel">Дней отпуска</div><div class="fhint">всего по выплате</div></div>
            <span class="amount num"><input type="number" min="1" max="365" bind:value={app.inputs.vacationDays} aria-label="Всего дней" /><span>дн.</span></span>
          </div>
          <div class="field">
            <div><div class="flabel">Из них в следующем месяце</div><div class="fhint">замораживаем эту часть</div></div>
            <span class="amount num"><input type="number" min="0" max="365" bind:value={app.inputs.vacationNextDays} aria-label="Дней в следующем месяце" /><span>дн.</span></span>
          </div>
          <div class="total-line"><span>Всего придёт</span><b>{formatBYN(incoming)}</b></div>
        {/if}
      {:else if app.payout === 'advance'}
        <div class="field">
          <div><div class="flabel">Остаток на карте</div><div class="fhint">сейчас</div></div>
          <FieldInput
            value={cardNow}
            onchange={(value) => (app.inputs.cardBefore = value)}
            ariaLabel="Остаток на карте"
          />
        </div>
        <div class="field">
          <div><div class="flabel">Аванс</div><div class="fhint">сумма из настроек</div></div>
          <FieldInput
            value={app.settings.advance}
            onchange={(value) => setMoney('advance', value)}
            ariaLabel="Сумма аванса"
          />
        </div>
      {:else if app.payout === 'vacation'}
        <div class="field">
          <div><div class="flabel">Сумма отпускных</div><div class="fhint">вся выплата</div></div>
          <FieldInput
            value={parseMoney(app.inputs.vacationAmount)}
            onchange={(value) => (app.inputs.vacationAmount = value)}
            ariaLabel="Сумма отпускных"
          />
        </div>
        <div class="field">
          <div><div class="flabel">Дней отпуска</div><div class="fhint">всего по выплате</div></div>
          <span class="amount num"><input type="number" min="1" max="365" bind:value={app.inputs.vacationDays} aria-label="Всего дней" /><span>дн.</span></span>
        </div>
        <div class="field">
          <div><div class="flabel">Из них в следующем месяце</div><div class="fhint">не трогаем до зарплаты</div></div>
          <span class="amount num"><input type="number" min="0" max="365" bind:value={app.inputs.vacationNextDays} aria-label="Дней в следующем месяце" /><span>дн.</span></span>
        </div>
      {:else}
        <div class="field">
          <div><div class="flabel">Сумма премии</div><div class="fhint">вся выплата</div></div>
          <FieldInput
            value={parseMoney(app.inputs.bonusAmount)}
            onchange={(value) => (app.inputs.bonusAmount = value)}
            ariaLabel="Сумма премии"
          />
        </div>
        <div class="share-row">
          <div class="share-head"><span>Доля в накопления</span><b>{app.inputs.bonusShare}%</b></div>
          <input type="range" class="range" min="50" max="80" step="5" bind:value={app.inputs.bonusShare} aria-label="Доля премии" />
          <div class="share-hint">В цель: {formatBYN(bonus)} · на расходы: {formatBYN(bonusSpend)}</div>
        </div>
      {/if}
    </div>

    {#if app.payout === 'salary'}
      <div class="result" use:cursorGlow>
        <div class="surface-glow" aria-hidden="true"></div>
        <div class="result-top"><span>Перевести в копилку</span><span class="pill light">{applied ? 'записано' : 'авто'}</span></div>
        <div class="result-big">{formatBYN(result.totalTransfer, false)}<small>Br</small></div>
        <div class="split">
          <div><span class="sdot" style="background:#7dd3c7"></span>Подушка<b>{formatBYN(result.split.cushion, false)}</b></div>
          <div><span class="sdot" style="background:#fbbf24"></span>Цель<b>{formatBYN(result.split.goal, false)}</b></div>
          {#if result.split.capital.gt('0.005')}
            <div><span class="sdot" style="background:#c4b5fd"></span>Капитал<b>{formatBYN(result.split.capital, false)}</b></div>
          {/if}
        </div>
        <div class="keep"><span>Оставить на карте</span><b>{formatBYN(result.cardLeft)}</b></div>
        <div class="adv-note">+ аванс {formatBYN(app.settings.advance, false)} → <b>{formatBYN(result.budget, false)}</b> на месяц</div>
        {#if result.vacation}
          <div class="vac-note">
            Отпускные {formatBYN(result.vacation.amount)}: заморожено {formatBYN(result.vacation.frozen)},
            в копилку {formatBYN(result.vacation.save)}, на расходы {formatBYN(result.vacation.spend)}.
          </div>
        {/if}
        <div class="result-actions">
          {#if applied}
            <button class="btn primary" onclick={startNextMonth} use:ripple>Новый месяц</button>
          {:else}
            <button class="btn primary" onclick={applyPayday} disabled={noTransfer} use:ripple>Готово</button>
          {/if}
          <button class="btn icon" onclick={copyChecklist} aria-label="Скопировать чек-лист">
            <Icon name="copy" />
          </button>
        </div>
      </div>

      {#if noTransfer}
        <div class="warn">
          <Icon name="info" size={15} />
          <span>Переводить нечего: после покрытия бюджета не остаётся свободного потока. Проверьте сумму и настройки.</span>
        </div>
      {:else if result.excess.gt(1)}
        <div class="warn">
          <Icon name="info" size={15} />
          <span>Пришло на {formatBYN(result.excess)} больше плана. Превышение: {app.settings.excessMode === 'save' ? 'в накопления' : app.settings.excessMode === 'split' ? '80/20' : 'на карту'}. Бюджет {formatBYN(result.budget)}.</span>
        </div>
      {:else if budgetShort}
        <div class="warn">
          <Icon name="info" size={15} />
          <span>Пришло меньше плана, и остатка на карте не хватило. Бюджет {formatBYN(result.budget)} вместо {formatBYN(result.life)}.</span>
        </div>
      {:else if salaryShort}
        <div class="warn">
          <Icon name="info" size={15} />
          <span>
            Пришло меньше плана. {cardNow.gt(0) ? 'Разницу покрыл остаток на карте, перевод уменьшен' : 'Перевод уменьшен'}, чтобы сохранить бюджет: {formatBYN(result.budget)}.
          </span>
        </div>
      {/if}
    {:else if app.payout === 'advance'}
      <div class="result">
        <div class="result-top"><span>Аванс</span><span class="pill light">не дробится</span></div>
        <div class="result-big">{formatBYN(app.settings.advance, false)}<small>Br</small></div>
        <div class="split">
          <div><span class="sdot" style="background:#7dd3c7"></span>На карте сейчас<b>{formatBYN(cardNow, false)}</b></div>
          <div><span class="sdot" style="background:#fbbf24"></span>После аванса<b>{formatBYN(cardNow.plus(app.settings.advance), false)}</b></div>
        </div>
        <div class="keep"><span>Перевод в день зарплаты</span><b>{formatBYN(result.transfer)}</b></div>
        <div class="adv-note">Аванс уже входит в бюджет месяца. Отдельно его переводить не нужно.</div>
      </div>
    {:else if app.payout === 'vacation'}
      <div class="result">
        <div class="result-top"><span>В накопления с отпускных</span><span class="pill light">17,5%</span></div>
        <div class="result-big">{formatBYN(vacation.save, false)}<small>Br</small></div>
        <div class="split">
          <div><span class="sdot" style="background:#7dd3c7"></span>Заморозить до зарплаты<b>{formatBYN(vacation.frozen, false)}</b></div>
          <div><span class="sdot" style="background:#fbbf24"></span>На расходы<b>{formatBYN(vacation.spend, false)}</b></div>
        </div>
        <div class="keep"><span>Всего отпускных</span><b>{formatBYN(vacation.amount)}</b></div>
        <div class="adv-note">17,5% берём только с части текущего месяца. Замороженное не трогаем до зарплаты.</div>
        <div class="result-actions">
          {#if applied}
            <button class="btn primary" onclick={resetPayoutInput} use:ripple>Ещё операция</button>
          {:else}
            <button class="btn primary" onclick={applyVacation} use:ripple>Готово</button>
          {/if}
        </div>
      </div>
    {:else}
      <div class="result">
        <div class="result-top"><span>В накопления с премии</span><span class="pill light">{app.inputs.bonusShare}%</span></div>
        <div class="result-big">{formatBYN(bonus, false)}<small>Br</small></div>
        <div class="split">
          <div><span class="sdot" style="background:#fbbf24"></span>На расходы<b>{formatBYN(bonusSpend, false)}</b></div>
        </div>
        <div class="keep"><span>Всего премии</span><b>{formatBYN(parseMoney(app.inputs.bonusAmount))}</b></div>
        <div class="adv-note">Накопительная часть идёт в цель, после её закрытия — в капитал.</div>
        <div class="result-actions">
          {#if applied}
            <button class="btn primary" onclick={resetPayoutInput} use:ripple>Ещё операция</button>
          {:else}
            <button class="btn primary" onclick={applyBonus} use:ripple>Готово</button>
          {/if}
        </div>
      </div>
    {/if}
  </div>

  <div class="page-secondary">
    <div class="dnps-line">
      <span class="dot"></span>
      <span>{app.settings.dnpsEmployee.gt(0) ? `ДНПС уже удержан: ${formatBYN(app.settings.dnpsEmployee)}` : 'ДНПС не удержан'}</span>
      <button class="link" onclick={() => openSheet('dnps')}>подробнее</button>
    </div>

    {#if app.payout === 'salary'}
      <details class="why card">
        <summary>Почему на карте {formatBYN(result.cardLeft, false)}, а не {formatBYN(result.life, false)}?</summary>
        <div class="why-body">
          <p>База до ДНПС — <b>{formatBYN(base(app.settings))}</b> ({formatBYN(app.settings.monthlyCard)} на карте + {formatBYN(app.settings.dnpsEmployee)} ДНПС).</p>
          <p>80% на жизнь — {formatBYN(result.life)}; 20% в сбережения — {formatBYN(result.plan)}.</p>
          <p>Долгосрочные сбережения: {formatPercent(app.settings.capitalShare)} перевода — <b>{formatBYN(result.split.capital)}</b>; остальное делится по режиму.</p>
          <p>Перевод: {formatBYN(result.plan)} − {formatBYN(app.settings.dnpsEmployee)} = <b>{formatBYN(result.transfer)}</b>; с остатком — {formatBYN(result.salaryTransfer)}.</p>
          {#if result.vacation}
            <p>Отпускные {formatBYN(result.vacation.amount)}: заморожено {formatBYN(result.vacation.frozen)}, в копилку {formatBYN(result.vacation.save)}, на расходы {formatBYN(result.vacation.spend)}.</p>
          {/if}
          <p>На карте: {formatBYN(incoming)} − {formatBYN(result.totalTransfer)} = <b>{formatBYN(result.cardLeft)}</b>.</p>
          <p>До аванса остаётся {formatBYN(result.cardLeft)}; 15-го придёт {formatBYN(app.settings.advance)} → всего {formatBYN(result.budget)}.</p>
          <button class="link" onclick={() => openSheet('income')}>изменить доход</button>
        </div>
      </details>
    {/if}

    {#if app.payout !== 'advance'}
      <div class="card">
        <div class="section-title" style="margin-top:0">
          <h2>{applied ? 'Сейчас в корзинах' : app.payout === 'salary' ? 'После перевода' : 'После начисления'}</h2><span>{applied ? 'факт' : 'прогноз'}</span>
        </div>
        <div class="srow"><span>Подушка</span><b>{formatBYN(app.portfolio.cushion.plus(previewSplit.cushion))}</b></div>
        <div class="srow"><span>Цель</span><b>{formatBYN(app.portfolio.goal.plus(previewSplit.goal))}</b></div>
        <div class="srow"><span>Капитал</span><b>{formatBYN(app.portfolio.capital.plus(previewSplit.capital))}</b></div>
        <button class="link" style="margin-top:8px" onclick={() => openSheet('balances')}>Перевёл другую сумму? Скорректировать</button>
      </div>
    {/if}
  </div>
</div>

