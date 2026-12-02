<script lang="ts">
  import { app, openSheet, resetAll } from '../../state.svelte';
  import { formatBYN, formatPercent } from '../../core/money';
  import Icon from '../Icon.svelte';

  const profileName = $derived(
    app.profiles.find((profile) => profile.id === app.activeProfileId)?.name ?? 'Основной'
  );
  const profileInitial = $derived(profileName.charAt(0).toUpperCase());
  const themeLabel = $derived(
    app.theme === 'system' ? 'системная' : app.theme === 'dark' ? 'тёмная' : 'светлая'
  );
  const syncReady = $derived(
    !!((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || app.meta.googleClientId)
  );

  function reset() {
    if (!confirm('Сбросить настройки и локальные данные?')) return;
    if (!confirm('Это удалит настройки, балансы, историю и профили. Точно продолжить?')) return;
    resetAll();
  }
</script>

<div class="profile-card">
  <div class="avatar">{profileInitial}</div>
  <div><b>{profileName}</b><span>профиль · сохраняется на устройстве</span></div>
  <button class="link" onclick={() => openSheet('profiles')}>Сменить</button>
</div>

<div class="more-grid">
  <div class="more-col">
    <div class="group-title">Расчёт</div>
    <div class="list card">
  <button class="row" onclick={() => openSheet('income')}>
    <span class="row-ico"><Icon name="wallet" /></span>
    <span class="row-main"><b>Доход и аванс</b><span>на карту, ДНПС, аванс</span></span>
    <span class="row-val">{formatBYN(app.settings.monthlyCard, false)}</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('dnps')}>
    <span class="row-ico"><Icon name="spark" /></span>
    <span class="row-main"><b>ДНПС</b><span>удержание и прогноз</span></span>
    <span class="row-val">{app.settings.dnpsEmployee.gt(0) ? formatBYN(app.settings.dnpsEmployee, false) : 'нет'}</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('cushion')}>
    <span class="row-ico"><Icon name="shield" /></span>
    <span class="row-main"><b>Подушка</b><span>3 или 6 месяцев</span></span>
    <span class="row-val">{app.settings.cushionMonths} мес.</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('goal')}>
    <span class="row-ico"><Icon name="target" /></span>
    <span class="row-main"><b>Цели</b><span>список и стоимость</span></span>
    <span class="row-val">{app.settings.goals.length ? formatBYN(app.settings.goal, false) : 'нет'}</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('rates')}>
    <span class="row-ico"><Icon name="chart" /></span>
    <span class="row-main"><b>Ставки и правила</b><span>подушка и капитал</span></span>
    <span class="row-val">{formatPercent(app.settings.cushionRate)} · {formatPercent(app.settings.depositRate)}</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('simulator')}>
    <span class="row-ico"><Icon name="chart" /></span>
    <span class="row-main"><b>Сценарии</b><span>график на 1–20 лет</span></span>
    <span class="row-val">{app.settings.horizon} лет</span>
    <Icon name="chev" size={12} />
  </button>
</div>
  </div>

  <div class="more-col">
    <div class="group-title">Приложение</div>
    <div class="list card">
  <button class="row" onclick={() => openSheet('theme')}>
    <span class="row-ico"><Icon name={app.theme === 'dark' ? 'moon' : 'sun'} /></span>
    <span class="row-main"><b>Тема</b><span>оформление приложения</span></span>
    <span class="row-val">{themeLabel}</span>
    <Icon name="chev" size={12} />
  </button>
</div>

    <div class="group-title">Данные и помощь</div>
    <div class="list card">
  <button class="row" onclick={() => openSheet('history')}>
    <span class="row-ico"><Icon name="history" /></span>
    <span class="row-main"><b>История операций</b><span>переводы, отпускные, корректировки</span></span>
    <span class="row-val">{app.operations.length ? app.operations.length : 'пусто'}</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('balances')}>
    <span class="row-ico"><Icon name="coins" /></span>
    <span class="row-main"><b>Балансы корзин</b><span>подушка, цель, капитал</span></span>
    <span class="row-val">корректировка</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('profiles')}>
    <span class="row-ico"><Icon name="file" /></span>
    <span class="row-main"><b>Профили</b><span>настройки, балансы и история</span></span>
    <span class="row-val">{profileName}</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('data')}>
    <span class="row-ico"><Icon name="download" /></span>
    <span class="row-main"><b>Резервная копия</b><span>JSON и CSV</span></span>
    <span class="row-val">экспорт</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('sync')}>
    <span class="row-ico"><Icon name="cloud" /></span>
    <span class="row-main"><b>Синхронизация</b><span>Google Диск, без файлов</span></span>
    <span class="row-val">{app.meta.lastSyncAt ? 'есть' : syncReady ? 'вход' : 'не настроено'}</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('onboarding')}>
    <span class="row-ico"><Icon name="info" /></span>
    <span class="row-main"><b>Мастер настройки</b><span>3 вопроса</span></span>
    <span class="row-val">заново</span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('help')}>
    <span class="row-ico"><Icon name="info" /></span>
    <span class="row-main"><b>Как это работает</b><span>логика расчёта</span></span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('zen')}>
    <span class="row-ico"><Icon name="file" /></span>
    <span class="row-main"><b>Инструкция для Дзен-мани</b><span>счета и переводы</span></span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row" onclick={() => openSheet('about')}>
    <span class="row-ico"><Icon name="info" /></span>
    <span class="row-main"><b>О приложении</b><span>v3.1 · схема 2</span></span>
    <Icon name="chev" size={12} />
  </button>
  <button class="row danger" onclick={reset}>
    <span class="row-ico"><Icon name="refresh" /></span>
    <span class="row-main"><b>Сбросить данные</b><span>настройки и история</span></span>
    <Icon name="chev" size={12} />
  </button>
  </div>
  </div>
</div>

<div class="sheet-note" style="text-align:center;margin-top:12px">Локально · синхронизация по желанию</div>
