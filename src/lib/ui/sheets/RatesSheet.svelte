<script lang="ts">
  import { app, closeSheet, setBackupReminderDays, setMoney, setRate, setTheme } from '../../state.svelte';
  import { cushionTarget } from '../../core/budget';
  import { formatBYN, formatPercent } from '../../core/money';
  import FieldInput from '../FieldInput.svelte';
  import Sheet from '../Sheet.svelte';
</script>

{#snippet footer()}
  <button class="btn primary" onclick={closeSheet}>Готово</button>
{/snippet}

<Sheet title="Ставки и правила" onclose={closeSheet} footer={footer}>
  <p class="sheet-lead">Доходность и правила, которые редко меняются.</p>

  <div class="sfield" style="display:block">
    <span>Тема</span>
    <div class="segmented" style="margin-top:6px">
      <button class:active={app.theme === 'system'} onclick={() => setTheme('system')}>Системная</button>
      <button class:active={app.theme === 'light'} onclick={() => setTheme('light')}>Светлая</button>
      <button class:active={app.theme === 'dark'} onclick={() => setTheme('dark')}>Тёмная</button>
    </div>
  </div>

  <label class="sfield">
    <span>Норма сбережений</span>
    <FieldInput value={app.settings.savingsRate} percent onchange={(value) => setRate('savingsRate', value)} suffix="%" ariaLabel="Норма сбережений" />
  </label>
  <label class="sfield">
    <span>Сбережение с отпускных</span>
    <FieldInput value={app.settings.vacationSaveRate} percent onchange={(value) => setRate('vacationSaveRate', value)} suffix="%" ariaLabel="Сбережение с отпускных" />
  </label>
  <label class="sfield">
    <span>Ставка подушки</span>
    <FieldInput value={app.settings.cushionRate} percent onchange={(value) => setRate('cushionRate', value)} suffix="%" ariaLabel="Ставка подушки" />
  </label>
  <label class="sfield">
    <span>Ставка капитала</span>
    <FieldInput value={app.settings.depositRate} percent onchange={(value) => setRate('depositRate', value)} suffix="%" ariaLabel="Ставка капитала" />
  </label>
  <label class="sfield">
    <span>Стартовый капитал</span>
    <FieldInput value={app.settings.startCapital} onchange={(value) => setMoney('startCapital', value)} ariaLabel="Стартовый капитал" />
  </label>
  <label class="sfield">
    <span>Напоминание о копии</span>
    <FieldInput
      value={app.settings.backupReminderDays}
      integer
      onchange={(value) => setBackupReminderDays(Number(value))}
      suffix="дн."
      ariaLabel="Напоминание о резервной копии"
    />
  </label>

  <div class="preview">
    Подушка: <b>{formatBYN(cushionTarget(app.settings))}</b> · капитал {formatPercent(app.settings.depositRate)} · норма {formatPercent(app.settings.savingsRate)}
  </div>
  <p class="sheet-note">Доли подушки и долгосрочного капитала — {formatPercent(app.settings.cushionShare)} и {formatPercent(app.settings.capitalShare)}; меняются в листе «Режим».</p>
</Sheet>
