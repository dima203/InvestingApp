<script lang="ts">
  import { closeSheet, loadPreset } from '../../state.svelte';
  import Sheet from '../Sheet.svelte';

  function choose(name: 'basic' | 'conservative' | 'goal2027') {
    loadPreset(name);
    closeSheet();
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Профили" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Готовые наборы настроек. Загрузка заменит текущие параметры.</p>

  <div class="srow" style="align-items:center">
    <span><b>Основной</b><br /><small>20% · подушка 3 мес.</small></span>
    <button class="btn secondary small" onclick={() => choose('basic')}>Загрузить</button>
  </div>
  <div class="srow" style="align-items:center">
    <span><b>Консервативный</b><br /><small>25% · подушка 6 мес. · 10%</small></span>
    <button class="btn secondary small" onclick={() => choose('conservative')}>Загрузить</button>
  </div>
  <div class="srow" style="align-items:center">
    <span><b>Цель 2027</b><br /><small>режим «Сначала цель» · 13%</small></span>
    <button class="btn secondary small" onclick={() => choose('goal2027')}>Загрузить</button>
  </div>

  <p class="sheet-note">Профили — это готовые наборы, а не отдельные сохранённые копии.</p>
</Sheet>
