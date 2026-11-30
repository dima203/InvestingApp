<script lang="ts">
  import { formatMoneyInput, formatPercent } from '../core/money';
  import type { Decimal } from '../core/money';

  let {
    value,
    onchange,
    suffix = 'Br',
    percent = false,
    integer = false,
    ariaLabel = ''
  }: {
    value: Decimal | number;
    onchange: (raw: string) => void;
    suffix?: string;
    percent?: boolean;
    integer?: boolean;
    ariaLabel?: string;
  } = $props();

  let focused = $state(false);
  let text = $state(display());

  function display(): string {
    if (integer) return String(value);
    if (percent) return formatPercent(value, false);
    return formatMoneyInput(value as Decimal);
  }

  $effect(() => {
    if (!focused) text = display();
  });

  function handleInput(event: Event) {
    text = (event.currentTarget as HTMLInputElement).value;
    onchange(text);
  }

  function handleBlur() {
    focused = false;
    text = display();
  }
</script>

<span class="amount">
  <input
    bind:value={text}
    inputmode={integer ? 'numeric' : 'decimal'}
    aria-label={ariaLabel}
    onfocus={() => (focused = true)}
    oninput={handleInput}
    onblur={handleBlur}
  />
  <span>{suffix}</span>
</span>
