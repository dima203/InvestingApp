<script lang="ts">
  let { label = '' }: { label?: string } = $props();
</script>

<div class="goo-loader">
  <div class="goo-blobs" aria-hidden="true"><i></i><i></i><i></i></div>
  {#if label}<span class="goo-caption">{label}</span>{/if}
</div>
