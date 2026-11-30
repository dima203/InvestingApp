<script lang="ts">
  import { closeSheet, openSheet } from '../../state.svelte';
  import Sheet from '../Sheet.svelte';
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Как это работает" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Три идеи, которые объясняют приложение.</p>

  <div class="changes" style="margin-top:0">
    <li><b>1. Два поля</b><span>Остаток на карте и пришедшая сумма. Остальное приложение знает.</span></li>
    <li><b>2. Параметры — в чипах</b><span>Зарплата, цель и режим меняются в одном касании.</span></li>
    <li><b>3. Настройки — в «Ещё»</b><span>Ставки и ДНПС нужны редко, поэтому они не мешают.</span></li>
  </div>

  <button class="btn secondary" style="width:100%;margin-top:10px" onclick={() => (closeSheet(), openSheet('onboarding'))}>
    Показать мастер настройки
  </button>

  <p class="sheet-note">Налоги, льготы и медстрахование не моделируются. «На карту» — фактическая сумма после всех удержаний.</p>
</Sheet>
