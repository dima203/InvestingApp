<script lang="ts">
  import {
    activeProfile,
    app,
    clearBusy,
    closeSheet,
    createProfile,
    deleteProfile,
    loadPreset,
    notify,
    renameProfile,
    setBusy,
    switchProfile
  } from '../../state.svelte';
  import { formatShortDate } from '../../core/date';
  import { formatBYN } from '../../core/money';
  import type { ProfileRecord } from '../../storage/profilesStore';
  import Sheet from '../Sheet.svelte';

  let newName = $state('');
  let renaming = $state(false);
  let renameValue = $state('');
  let switching = $state(false);

  const active = $derived(activeProfile());
  const others = $derived(app.profiles.filter((profile) => profile.id !== app.activeProfileId));

  function summary(profile: ProfileRecord): string {
    return `подушка ${formatBYN(profile.summary.cushion, false)} · цель ${formatBYN(profile.summary.goal, false)} · капитал ${formatBYN(profile.summary.capital, false)}`;
  }

  function liveSummary(): string {
    return `подушка ${formatBYN(app.portfolio.cushion, false)} · цель ${formatBYN(app.portfolio.goal, false)} · капитал ${formatBYN(app.portfolio.capital, false)}`;
  }

  function savedLabel(profile: ProfileRecord): string {
    const date = new Date(profile.savedAt);
    return Number.isNaN(date.getTime()) ? '' : `сохранён ${formatShortDate(date)}`;
  }

  function startRename() {
    renameValue = active?.name ?? '';
    renaming = true;
  }

  function applyRename() {
    if (!active) return;
    renameProfile(active.id, renameValue);
    renaming = false;
  }

  function add() {
    createProfile(newName);
    newName = '';
  }

  function pick(id: string) {
    if (switching) return;
    switching = true;
    setBusy('Загружаем профиль…');
    switchProfile(id);
    window.setTimeout(() => {
      switching = false;
      clearBusy();
    }, 480);
  }

  function remove(profile: ProfileRecord) {
    if (!confirm(`Удалить профиль «${profile.name}»? Его настройки и история будут потеряны.`)) return;
    deleteProfile(profile.id);
  }

  function choose(name: 'basic' | 'conservative' | 'goal2027') {
    loadPreset(name);
    notify('Настройки применены');
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Профили" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">
    Профиль хранит настройки, балансы и историю. При переключении текущее состояние сохраняется в активный профиль.
  </p>

  {#if active}
    <div class="card profile-active">
      <div class="profile-avatar">{active.name.charAt(0).toUpperCase()}</div>
      <div class="profile-main">
        {#if renaming}
          <input
            class="profile-input"
            bind:value={renameValue}
            maxlength="40"
            aria-label="Имя активного профиля"
          />
          <div class="profile-actions">
            <button class="link" onclick={applyRename}>Сохранить</button>
            <button class="link" onclick={() => (renaming = false)}>Отмена</button>
          </div>
        {:else}
          <b>{active.name}</b>
          <span>{liveSummary()}</span>
          <button class="link" onclick={startRename}>Переименовать</button>
        {/if}
      </div>
      <span class="pill">сейчас</span>
    </div>
  {/if}

  {#if others.length}
    <div class="profile-list">
      {#each others as profile (profile.id)}
        <div class="profile-row">
          <button class="profile-pick" onclick={() => pick(profile.id)}>
            <span class="profile-avatar small">{profile.name.charAt(0).toUpperCase()}</span>
            <span class="profile-main">
              <b>{profile.name}</b>
              <span>{summary(profile)}</span>
              <span>{savedLabel(profile)}</span>
            </span>
          </button>
          <button class="link danger" onclick={() => remove(profile)}>Удалить</button>
        </div>
      {/each}
    </div>
  {:else}
    <p class="sheet-note">Пока один профиль. Создайте второй — он станет копией текущего состояния.</p>
  {/if}

  <div class="profile-new">
    <input
      class="profile-input"
      bind:value={newName}
      maxlength="40"
      placeholder="Название профиля"
      aria-label="Название нового профиля"
    />
    <button class="btn secondary" onclick={add} disabled={!newName.trim()}>Создать</button>
  </div>
  <p class="sheet-note">
    Новый профиль — копия текущих настроек, балансов и истории. Дальше его можно менять отдельно.
  </p>

  <div class="group-title" style="margin-top:14px">Готовые настройки</div>
  <div class="srow" style="align-items:center">
    <span><b>Базовый</b><br /><small>20% · подушка 3 мес.</small></span>
    <button class="btn secondary small" onclick={() => choose('basic')}>Применить</button>
  </div>
  <div class="srow" style="align-items:center">
    <span><b>Консервативный</b><br /><small>25% · подушка 6 мес. · 10%</small></span>
    <button class="btn secondary small" onclick={() => choose('conservative')}>Применить</button>
  </div>
  <div class="srow" style="align-items:center">
    <span><b>Цель 2027</b><br /><small>режим «Сначала цель» · 13%</small></span>
    <button class="btn secondary small" onclick={() => choose('goal2027')}>Применить</button>
  </div>

  <p class="sheet-note">
    Готовые настройки применяются к активному профилю и заменяют доход, режим и ставки. Балансы и история не меняются.
  </p>
</Sheet>
