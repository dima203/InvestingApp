<script lang="ts">
  import { onMount, type Snippet } from 'svelte';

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

  let sheetEl: HTMLDivElement;
  let previousFocus: HTMLElement | null = null;

  function focusable(): HTMLElement[] {
    if (!sheetEl) return [];
    return Array.from(
      sheetEl.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => element.offsetParent !== null);
  }

  onMount(() => {
    previousFocus = document.activeElement as HTMLElement | null;
    const first = focusable()[0];
    (first ?? sheetEl).focus();

    function onKeydown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onclose();
        return;
      }
      if (event.key !== 'Tab') return;

      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        sheetEl.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      const outside = !sheetEl.contains(active);

      if (event.shiftKey && (active === firstItem || outside)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && (active === lastItem || outside)) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    document.addEventListener('keydown', onKeydown);
    return () => {
      document.removeEventListener('keydown', onKeydown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  });
</script>

<div class="sheet-overlay show" onclick={onclose} role="presentation"></div>
<div
  class="sheet show"
  role="dialog"
  aria-modal="true"
  aria-label={title}
  tabindex="-1"
  bind:this={sheetEl}
>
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
