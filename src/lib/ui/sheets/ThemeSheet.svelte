<script lang="ts">
  import { app, closeSheet, setTheme, type Theme } from '../../state.svelte';
  import Sheet from '../Sheet.svelte';

  const options: Array<{ value: Theme; title: string; text: string }> = [
    { value: 'system', title: 'Системная', text: 'Как в системе' },
    { value: 'light', title: 'Светлая', text: 'Всегда светлое оформление' },
    { value: 'dark', title: 'Тёмная', text: 'Всегда тёмное оформление' }
  ];
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Тема" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Оформление приложения. Изменения применяются сразу.</p>

  <div class="mode-list">
    {#each options as option}
      <button
        class="mode-option"
        class:active={app.theme === option.value}
        onclick={() => setTheme(option.value)}
      >
        <span class="radio"></span>
        <span><b>{option.title}</b><small>{option.text}</small></span>
      </button>
    {/each}
  </div>
</Sheet>
