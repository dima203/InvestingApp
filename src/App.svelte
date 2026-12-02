<script lang="ts">
  import { onMount } from 'svelte';
  import { registerSW } from 'virtual:pwa-register';
  import { app, dismissCorrupt, notify, scheduleSave, setScreen, syncScreenFromHash, toggleTheme, openSheet } from './lib/state.svelte';
  import { toJson } from './lib/storage/serialization';
  import Icon from './lib/ui/Icon.svelte';
  import GooLoader from './lib/ui/GooLoader.svelte';
  import Today from './lib/ui/pages/Today.svelte';
  import Goals from './lib/ui/pages/Goals.svelte';
  import More from './lib/ui/pages/More.svelte';
  import SheetHost from './lib/ui/sheets/SheetHost.svelte';

  let ready = $state(false);
  let systemDark = $state(
    typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  const resolvedTheme = $derived(
    app.theme === 'system' ? (systemDark ? 'dark' : 'light') : app.theme
  );

  const meta = $derived(
    {
      today: { eyebrow: 'День зарплаты', title: 'Сегодня' },
      goals: { eyebrow: 'Прогресс', title: 'Цели' },
      more: { eyebrow: 'Данные и настройки', title: 'Ещё' }
    }[app.screen]
  );

  const saveLabel = $derived(
    app.saveState === 'error'
      ? 'Ошибка сохранения'
      : app.saveState === 'saving'
        ? 'Сохранение…'
        : 'Сохранено'
  );

  let needRefresh = $state(false);
  let fatalError = $state('');

  function reloadApp() {
    window.location.reload();
  }

  function reportFatal(error: unknown) {
    console.error('Необработанная ошибка приложения', error);
    fatalError = 'Что-то пошло не так. Данные сохранены на устройстве.';
  }

  const updateSW = registerSW({
    onNeedRefresh() {
      needRefresh = true;
    },
    onOfflineReady() {
      notify('Приложение готово к работе офлайн');
    },
    onRegisterError(error) {
      console.error('Не удалось зарегистрировать service worker', error);
    }
  });

  $effect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  });

  $effect(() => {
    JSON.stringify(toJson(app.settings, app.portfolio));
    JSON.stringify({
      payout: app.payout,
      mixed: app.mixed,
      appliedKey: app.appliedKey,
      inputs: app.inputs
    });
    scheduleSave();
  });

  onMount(() => {
    const seen =
      sessionStorage.getItem('byn.investcalc.booted') === '1' ||
      sessionStorage.getItem('m20-booted') === '1';
    sessionStorage.setItem('byn.investcalc.booted', '1');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (seen || reduce) {
      ready = true;
      return;
    }
    const timer = setTimeout(() => {
      ready = true;
    }, 500);
    return () => clearTimeout(timer);
  });

  onMount(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    systemDark = media.matches;
    const onChange = (event: MediaQueryListEvent) => {
      systemDark = event.matches;
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  });

  onMount(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', `#/${app.screen}`);
    }
    const sync = () => syncScreenFromHash();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  });

  onMount(() => {
    function onError(event: ErrorEvent) {
      const source = event.filename ?? '';
      if (source.includes('accounts.google.com') || /ResizeObserver/i.test(event.message)) {
        return;
      }
      reportFatal(event.error ?? event.message);
    }

    function onRejection(event: PromiseRejectionEvent) {
      reportFatal(event.reason);
    }

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  });
</script>

<svelte:head>
  <title>Мои 20%</title>
</svelte:head>

<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">
  <symbol id="i-wallet" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16" cy="14" r="1.2"/></symbol>
  <symbol id="i-target" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/></symbol>
  <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/></symbol>
  <symbol id="i-spark" viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/></symbol>
  <symbol id="i-sliders" viewBox="0 0 24 24"><path d="M4 6h8"/><path d="M16 6h4"/><circle cx="14" cy="6" r="2"/><path d="M4 12h2"/><path d="M10 12h10"/><circle cx="8" cy="12" r="2"/><path d="M4 18h8"/><path d="M16 18h4"/><circle cx="14" cy="18" r="2"/></symbol>
  <symbol id="i-chev" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></symbol>
  <symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></symbol>
  <symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".8"/></symbol>
  <symbol id="i-download" viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/></symbol>
  <symbol id="i-upload" viewBox="0 0 24 24"><path d="M12 21V9"/><path d="M7 14l5-5 5 5"/><path d="M4 3h16"/></symbol>
  <symbol id="i-file" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/></symbol>
  <symbol id="i-coins" viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></symbol>
  <symbol id="i-refresh" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></symbol>
<symbol id="i-history" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/></symbol>
  <symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M4.9 4.9l1.4 1.4"/><path d="M17.7 17.7l1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M4.9 19.1l1.4-1.4"/><path d="M17.7 6.3l1.4-1.4"/></symbol>
  <symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></symbol>
  <symbol id="i-cloud" viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.5 4.5 4.5 0 0 0 7 18z"/><path d="M12 12v6"/><path d="M9 15l3-3 3 3"/></symbol>
  <defs>
    <filter id="goo">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
      <feColorMatrix
        in="blur"
        mode="matrix"
        values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
        result="goo"
      />
      <feBlend in="SourceGraphic" in2="goo" />
    </filter>
  </defs>
</svg>

<div class="app-root">
  <div class="app-shell">
    <aside class="sidebar">
      <div class="side-brand">
        <div class="logo">20%</div>
        <div><b>Мои 20%</b><span>накопления и цели</span></div>
      </div>

      <nav class="side-nav" aria-label="Навигация">
        <button class="sidebtn" class:active={app.screen === 'today'} onclick={() => setScreen('today')}>
          <Icon name="wallet" />
          <span>Сегодня</span>
        </button>
        <button class="sidebtn" class:active={app.screen === 'goals'} onclick={() => setScreen('goals')}>
          <Icon name="target" />
          <span>Цели</span>
        </button>
        <button class="sidebtn" class:active={app.screen === 'more'} onclick={() => setScreen('more')}>
          <Icon name="sliders" />
          <span>Ещё</span>
        </button>
      </nav>

      <div class="side-footer">
        <Icon name="lock" size={14} />
        <span>Данные на устройстве</span>
      </div>
    </aside>

    <div class="app-main">
      <header class="appbar">
        <div>
          <div class="eyebrow">{meta.eyebrow}</div>
          <h1>{meta.title}</h1>
        </div>
        <div class="appbar-actions">
          <span
            class="save-chip"
            class:error={app.saveState === 'error'}
            class:saving={app.saveState === 'saving'}
            aria-live="polite"
            title={saveLabel}
          >
            <span class="save-dot"></span>
            <span class="save-text">{saveLabel}</span>
          </span>
          <button class="iconbtn" onclick={(event) => toggleTheme(event)} aria-label="Сменить тему">
            <Icon name={resolvedTheme === 'light' ? 'moon' : 'sun'} />
          </button>
          <button class="iconbtn" onclick={() => openSheet('help')} aria-label="Помощь">
            <Icon name="info" />
          </button>
        </div>
      </header>

      {#if fatalError}
        <div class="storage-banner danger" role="alert">
          <Icon name="info" size={15} />
          <span><b>{fatalError}</b> Перезагрузите приложение, если экран не отвечает.</span>
          <button class="link" onclick={reloadApp}>Перезагрузить</button>
          <button class="link" onclick={() => (fatalError = '')}>Скрыть</button>
        </div>
      {/if}

      {#if needRefresh}
        <div class="storage-banner update" role="status">
          <Icon name="refresh" size={15} />
          <span><b>Доступно обновление.</b> Новая версия уже загружена — обновите приложение.</span>
          <button class="link" onclick={() => updateSW(true)}>Обновить</button>
          <button class="link" onclick={() => (needRefresh = false)}>Позже</button>
        </div>
      {/if}

      {#if app.storageCorrupt}
        <div class="storage-banner" role="alert">
          <Icon name="info" size={15} />
          <span><b>Локальные данные повреждены.</b> Загружены настройки по умолчанию — импортируйте резервную копию.</span>
          <button class="link" onclick={() => openSheet('data')}>Импорт</button>
          <button class="link" onclick={dismissCorrupt}>Скрыть</button>
        </div>
      {/if}

      {#if app.saveState === 'error'}
        <div class="storage-banner danger" role="alert">
          <Icon name="info" size={15} />
          <span><b>Не удалось сохранить данные.</b> {app.saveError}. Скачайте резервную копию.</span>
          <button class="link" onclick={() => openSheet('data')}>Резервная копия</button>
        </div>
      {/if}

      <div class="app-content">
        {#if ready}
          <svelte:boundary onerror={(error) => reportFatal(error)}>
            <section class="screen active">
              {#if app.screen === 'today'}
                <Today />
              {:else if app.screen === 'goals'}
                <Goals />
              {:else}
                <More />
              {/if}
            </section>
            {#snippet failed(error, reset)}
              <div class="error-panel" role="alert">
                <b>Не удалось показать экран</b>
                <p>Данные сохранены на устройстве. Попробуйте восстановить экран или перезагрузить приложение.</p>
                <div class="btn-row">
                  <button class="btn primary" onclick={reset}>Восстановить</button>
                  <button class="btn secondary" onclick={reloadApp}>Перезагрузить</button>
                </div>
              </div>
            {/snippet}
          </svelte:boundary>
        {/if}
      </div>
    </div>

    <nav class="tabbar" aria-label="Навигация">
      <button class="navbtn" class:active={app.screen === 'today'} onclick={() => setScreen('today')}>
        <Icon name="wallet" />
        Сегодня
      </button>
      <button class="navbtn" class:active={app.screen === 'goals'} onclick={() => setScreen('goals')}>
        <Icon name="target" />
        Цели
      </button>
      <button class="navbtn" class:active={app.screen === 'more'} onclick={() => setScreen('more')}>
        <Icon name="sliders" />
        Ещё
      </button>
    </nav>

    <SheetHost />
    {#if app.toast}
      <div class="toast show">{app.toast}</div>
    {/if}

    {#if !ready}
      <div class="boot-screen">
        <div class="boot-brand">
          <div class="boot-logo">20%</div>
          <span>Мои 20%</span>
        </div>
        <GooLoader label="Загружаем…" />
      </div>
    {/if}

    {#if app.busy}
      <div class="busy-overlay" role="status" aria-live="polite">
        <GooLoader label={app.busy} />
      </div>
    {/if}
  </div>
</div>
