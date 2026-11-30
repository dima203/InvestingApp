<script lang="ts">
  import { closeSheet, notify } from '../../state.svelte';
  import { copyText } from '../clipboard';
  import Icon from '../Icon.svelte';
  import Sheet from '../Sheet.svelte';

  const text = [
    '1. Счета: Подушка (отзывный), Цель (безотзывный), ДНПС (учётный), Капитал.',
    '2. Включите «Считать накопительным» и исключите из свободного баланса.',
    '3. Переводы 1-го числа: 291,80 Br на подушку/цель; 52,20 Br — в ДНПС.',
    '4. «Сбережения» — не расход.',
    '5. Отпускные: 17,5% в накопления, замороженную часть не тратьте.',
    '6. Сверяйте раз в месяц.'
  ].join('\n');

  async function copy() {
    if (await copyText(text)) notify('Инструкция скопирована');
    else notify('Не удалось скопировать');
  }
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Инструкция для Дзен-мани" onclose={closeSheet} footer={footer}>
  <div class="changes">
    <li><b>Счета</b><span>«Подушка» (отзывный), «Цель» (безотзывный), «ДНПС» (учётный), «Капитал».</span></li>
    <li><b>Настройки</b><span>Включите «Считать накопительным» и исключите из свободного баланса.</span></li>
    <li><b>Переводы 1-го числа</b><span>291,80 Br на подушку/цель; 52,20 Br — в учётный счёт ДНПС.</span></li>
    <li><b>Сбережения</b><span>Не считайте категорию расходом.</span></li>
    <li><b>Отпускные</b><span>17,5% — в накопления, замороженную часть не тратьте.</span></li>
  </div>
  <button class="btn primary" style="width:100%;margin-top:10px" onclick={copy}>
    <Icon name="copy" />
    Скопировать
  </button>
</Sheet>
