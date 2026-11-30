<script lang="ts">
  import { onMount } from 'svelte';

  let {
    value,
    items,
    onchange,
    label = '',
    class: className = ''
  }: {
    value: string;
    items: Array<{ value: string; label: string }>;
    onchange: (next: string) => void;
    label?: string;
    class?: string;
  } = $props();

  let root = $state<HTMLDivElement>();
  let blob = $state<HTMLSpanElement>();
  let trail = $state<HTMLSpanElement>();

  let raf = 0;
  let last = 0;
  let reduced = false;

  const main = { x: 0, w: 0, vx: 0, vw: 0 };
  const tail = { x: 0, w: 0, vx: 0, vw: 0 };
  let target = { x: 0, w: 0 };

  function buttons(): HTMLButtonElement[] {
    return root ? [...root.querySelectorAll<HTMLButtonElement>('button')] : [];
  }

  function activeButton(): HTMLButtonElement | undefined {
    return buttons().find((button) => button.dataset.value === value);
  }

  function render() {
    if (!blob || !trail) return;
    const stretch = 1 + Math.min(0.09, Math.abs(main.vx) * 0.0013);
    const tailStretch = 1 + Math.min(0.14, Math.abs(tail.vx) * 0.0019);
    blob.style.transform = `translateX(${main.x}px) scaleX(${stretch})`;
    blob.style.width = `${main.w}px`;
    trail.style.transform = `translateX(${tail.x}px) scaleX(${tailStretch})`;
    trail.style.width = `${tail.w}px`;
  }

  function step(
    state: { x: number; w: number; vx: number; vw: number },
    tx: number,
    tw: number,
    stiffness: number,
    damping: number,
    dt: number
  ) {
    state.vx += (tx - state.x) * stiffness * dt;
    state.vw += (tw - state.w) * stiffness * dt;
    state.vx *= Math.exp(-damping * dt);
    state.vw *= Math.exp(-damping * dt);
    state.x += state.vx * dt;
    state.w += state.vw * dt;
  }

  function frame(now: number) {
    if (!last) last = now;
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;

    step(main, target.x, target.w, 215, 21, dt);
    step(tail, target.x, target.w, 120, 17, dt);
    render();

    const settled =
      Math.abs(target.x - main.x) < 0.25 &&
      Math.abs(target.w - main.w) < 0.25 &&
      Math.abs(main.vx) < 0.4 &&
      Math.abs(main.vw) < 0.4 &&
      Math.abs(target.x - tail.x) < 0.4;

    if (settled) {
      main.x = tail.x = target.x;
      main.w = tail.w = target.w;
      main.vx = main.vw = tail.vx = tail.vw = 0;
      render();
      raf = 0;
      last = 0;
      return;
    }

    raf = requestAnimationFrame(frame);
  }

  function sync(animate = true) {
    const button = activeButton();
    if (!button) return;
    target = { x: button.offsetLeft, w: button.offsetWidth };

    if (!animate || reduced) {
      main.x = tail.x = target.x;
      main.w = tail.w = target.w;
      main.vx = main.vw = tail.vx = tail.vw = 0;
      render();
      return;
    }

    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  $effect(() => {
    value;
    items.length;
    const id = requestAnimationFrame(() => sync(true));
    return () => cancelAnimationFrame(id);
  });

  onMount(() => {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onResize = () => sync(false);
    window.addEventListener('resize', onResize);
    const id = requestAnimationFrame(() => sync(false));

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(id);
      if (raf) cancelAnimationFrame(raf);
    };
  });
</script>

<div class={`liquid-tabs ${className}`} bind:this={root} role="group" aria-label={label}>
  <span class="liquid-trail" bind:this={trail} aria-hidden="true"></span>
  <span class="liquid-blob" bind:this={blob} aria-hidden="true"></span>
  {#each items as item (item.value)}
    <button
      type="button"
      data-value={item.value}
      class:active={value === item.value}
      aria-pressed={value === item.value}
      onclick={() => onchange(item.value)}
    >
      {item.label}
    </button>
  {/each}
</div>
