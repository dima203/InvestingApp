<script lang="ts">
  import { closeSheet } from '../../state.svelte';
  import Sheet from '../Sheet.svelte';
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="О приложении" onclose={closeSheet} footer={footer}>
  <div class="srow"><span>Версия</span><b>3.1.0</b></div>
  <div class="srow"><span>Схема данных</span><b>v2 · миграции</b></div>
  <div class="srow"><span>Хранилище</span><b>localStorage</b></div>
  <div class="srow"><span>Стек</span><b>Svelte 5 + Vite</b></div>
  <div class="srow"><span>Приватность</span><b>локально · Google по желанию</b></div>
  <p class="sheet-note">
    Налоги, льготы и медстрахование не моделируются. Приложение работает с фактической суммой на карте и фактическим удержанием ДНПС.
    По умолчанию данные не уходят в сеть; синхронизация с Google Диском — только по желанию.
  </p>
  <p class="sheet-note">
    Расчёт носит информационный характер и не является индивидуальной инвестиционной рекомендацией.
    Условия программы и ставки могут измениться.
  </p>
  <div class="about-links">
    <a href="./privacy.html" target="_blank" rel="noopener noreferrer">Политика конфиденциальности</a>
    <a href="./terms.html" target="_blank" rel="noopener noreferrer">Условия использования</a>
  </div>
</Sheet>
