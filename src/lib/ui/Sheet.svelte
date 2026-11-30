<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    title,
    onclose,
    children,
    footer
  }: {
    title: string;
    onclose: () => void;
    children: Snippet;
    footer?: Snippet;
  } = $props();
</script>

<div class="sheet-overlay show" onclick={onclose} role="presentation"></div>
<div class="sheet show" role="dialog" aria-modal="true" aria-label={title}>
  <div class="sheet-grip"></div>
  <div class="sheet-head">
    <h3>{title}</h3>
    <button class="sheet-close" onclick={onclose} aria-label="Закрыть">✕</button>
  </div>
  <div class="sheet-body">
    {@render children()}
  </div>
  {#if footer}
    <div class="sheet-foot">
      {@render footer()}
    </div>
  {/if}
</div>
