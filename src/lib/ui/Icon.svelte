<script lang="ts">
  let { name, size = 18 }: { name: string; size?: number } = $props();
</script>

<svg class="i" width={size} height={size} aria-hidden="true">
  <use href={`#i-${name}`}></use>
</svg>
