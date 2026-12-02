import { expect, test, type Page } from '@playwright/test';
import { emptyPortfolio } from '../src/lib/core/allocation';
import { defaultSettings } from '../src/lib/core/settings';
import { buildExport } from '../src/lib/storage/fileIo';

async function reset(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('.start-card')).toBeVisible();
}

async function openMore(page: Page): Promise<void> {
  await page.locator('.sidebtn').filter({ hasText: 'Ещё' }).click();
}

async function openToday(page: Page): Promise<void> {
  await page.locator('.sidebtn').filter({ hasText: 'Сегодня' }).click();
}

test.beforeEach(async ({ page }) => {
  await reset(page);
});

test('стартовый капитал и первая зарплата', async ({ page }) => {
  await expect(page.getByLabel('Сумма на руках')).toHaveValue(/2\s*000,00/);
  await expect(page.locator('.start-card')).toContainText(/1\s*376,00/);
  await expect(page.locator('.start-card')).toContainText(/624,00/);
  await expect(page.locator('.start-card .preview')).toContainText(/192,46/);
  await expect(page.locator('.start-card .preview')).toContainText(/369,14/);
  await expect(page.locator('.start-card .preview')).toContainText(/62,40/);

  await page.getByRole('button', { name: 'Распределить' }).click();
  await expect(page.locator('.start-card')).toHaveCount(0);
  await expect(page.locator('.result .split')).toContainText(/90,00/);

  await page.locator('.result-actions .btn.primary').click();
  await expect(page.locator('.result-actions .btn.primary')).toHaveText('Новый месяц');

  await openMore(page);
  const row = page.locator('.row').filter({ hasText: 'История операций' });
  await expect(row.locator('.row-val')).toHaveText('2');
  await row.click();
  await expect(page.locator('.history-row')).toHaveCount(2);
  await expect(page.locator('.history-row').first()).toContainText('Зарплата');
  await expect(page.locator('.history-row').last()).toContainText('Стартовый капитал');
});

test('короткая зарплата: остаток на карте покрывает разницу', async ({ page }) => {
  await page.getByRole('button', { name: 'Распределить' }).click();
  await expect(page.locator('.result .split')).toContainText(/90,00/);

  const cardBefore = page.locator('.field').filter({ hasText: 'Остаток на карте' }).first().locator('input');
  await cardBefore.fill('100');
  await cardBefore.blur();

  const received = page.locator('.field').filter({ hasText: 'Пришло на карту' }).locator('input');
  await received.fill('667,80');
  await received.blur();

  await expect(page.locator('.result-big')).toContainText(/191,80/);
  await expect(page.locator('.result .split')).toContainText(/59,16/);
  await expect(page.locator('.result .split')).toContainText(/113,46/);
  await expect(page.locator('.result .split')).toContainText(/19,18/);
  await expect(page.locator('.result .keep')).toContainText(/576,00/);
  await expect(page.locator('.warn')).toContainText('Разницу покрыл остаток');
});

test('зарплата вместе с отпускными и состояние после перезагрузки', async ({ page }) => {
  await page.locator('.mix-row').click();
  const vacation = page.getByLabel('Сумма отпускных');
  await vacation.fill('1000');
  await vacation.blur();

  await expect(page.locator('.result-big')).toContainText(/404,30/);
  await expect(page.locator('.result .keep')).toContainText(/1\s*463,50/);
  await expect(page.locator('.result .split')).toContainText(/285,12/);
  await expect(page.locator('.result .split')).toContainText(/29,18/);

  await page.locator('.result-actions .btn.primary').click();
  await expect(page.locator('.result-actions .btn.primary')).toHaveText('Новый месяц');

  await page.reload();
  await expect(page.locator('.result-actions .btn.primary')).toHaveText('Новый месяц');
  await expect(page.locator('.page-secondary .section-title h2')).toHaveText('Сейчас в корзинах');
  await expect(page.locator('.page-secondary .srow').first()).toContainText(/90,00/);

  await openMore(page);
  await expect(page.locator('.row').filter({ hasText: 'История операций' }).locator('.row-val')).toHaveText('1');
});

test('корректировка балансов и отмена последней операции', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());

  await page.locator('.result-actions .btn.primary').click();
  await page.locator('.page-secondary .link').filter({ hasText: 'Скорректировать' }).click();
  await page.getByLabel('Баланс подушки').fill('500');
  await page.locator('.sheet-foot .btn.primary').click();

  await expect(page.locator('.page-secondary .srow').first()).toContainText(/500,00/);

  await openMore(page);
  await page.locator('.row').filter({ hasText: 'История операций' }).click();
  await expect(page.locator('.history-row').first()).toContainText('Корректировка балансов');
  await page.locator('.history-actions .btn').first().click();
  await page.locator('.sheet-close').click();

  await openToday(page);
  await expect(page.locator('.page-secondary .srow').first()).toContainText(/90,00/);
  await expect(page.locator('.result-actions .btn.primary')).toHaveText('Новый месяц');
});

test('напоминание о резервной копии скрывается по кнопке «Позже»', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('m20-onboarded', '1'));
  await page.reload();

  await page.locator('.result-actions .btn.primary').click();
  const reminder = page.locator('.reminder').filter({ hasText: 'Резервная копия' });
  await expect(reminder).toBeVisible();
  await expect(reminder).toContainText('Ещё ни разу не делали');

  await reminder.getByRole('button', { name: 'Позже' }).click();
  await expect(reminder).toHaveCount(0);
});

test('тема переключается с плавным переходом', async ({ page }) => {
  const toggle = page.locator('.appbar-actions .iconbtn').first();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).not.toHaveClass(/theme-changing/);

  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.emulateMedia({ colorScheme: 'dark' });
  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Тема' }).click();
  await expect(page.locator('.sheet h3')).toHaveText('Тема');
  await page.getByRole('button', { name: 'Системная' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Светлая' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('профили: копия, переключение, переименование и удаление', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());

  await page.getByRole('button', { name: 'Распределить' }).click();

  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Профили' }).click();
  await expect(page.locator('.profile-active')).toContainText('Основной');

  await page.getByLabel('Название нового профиля').fill('Второй');
  await page.getByRole('button', { name: 'Создать' }).click();
  await expect(page.locator('.profile-active')).toContainText('Второй');

  await page.locator('.sheet-close').click();
  await openToday(page);
  await page.locator('.page-secondary .link').filter({ hasText: 'Скорректировать' }).click();
  await page.getByLabel('Баланс подушки').fill('500');
  await page.locator('.sheet-foot .btn.primary').click();
  await expect(page.locator('.page-secondary .srow').first()).toContainText(/590,00/);

  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Профили' }).click();
  await page
    .locator('.profile-row')
    .filter({ hasText: 'Основной' })
    .locator('.profile-pick')
    .click();
  await expect(page.locator('.profile-active')).toContainText('Основной');
  await page.locator('.sheet-close').click();
  await openToday(page);
  await expect(page.locator('.page-secondary .srow').first()).toContainText(/282,46/);

  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Профили' }).click();
  await page.getByRole('button', { name: 'Переименовать' }).click();
  await page.getByLabel('Имя активного профиля').fill('Мой');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.locator('.profile-active')).toContainText('Мой');
  await page.locator('.sheet-close').click();
  await expect(page.locator('.profile-card')).toContainText('Мой');

  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Профили' }).click();
  await page
    .locator('.profile-row')
    .filter({ hasText: 'Второй' })
    .getByRole('button', { name: 'Удалить' })
    .click();
  await expect(page.locator('.profile-row')).toHaveCount(0);
  await expect(page.getByText('Пока один профиль')).toBeVisible();

  await page.reload();
  await openMore(page);
  await expect(page.locator('.profile-card')).toContainText('Мой');
});

test('лесенка: добавить, сохранить и удалить вклад', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());

  await page.locator('.sidebtn').filter({ hasText: 'Цели' }).click();
  await page.locator('.capital-row .link').click();
  await expect(page.locator('.sheet h3')).toHaveText('Долгосрочный капитал');

  await page.getByLabel('Сумма вклада').fill('1000');
  await page.getByLabel('Ставка вклада').fill('12,15');
  await page.getByLabel('Срок вклада').fill('24');
  await page.getByRole('button', { name: 'Добавить вклад' }).click();

  await expect(page.locator('.deposit-card')).toHaveCount(1);
  await expect(page.locator('.deposit-card')).toContainText(/1\s*000,00/);
  await expect(page.locator('.deposit-card')).toContainText(/пополняется · до/);
  await expect(page.locator('.deposit-card')).toContainText('погашение');
  await expect(page.locator('.deposit-card')).toContainText('срок 24 мес.');

  await page.locator('.sheet-close').click();
  await page.reload();
  await page.locator('.sidebtn').filter({ hasText: 'Цели' }).click();
  await page.locator('.capital-row .link').click();
  await expect(page.locator('.deposit-card')).toHaveCount(1);

  await page.locator('.deposit-card .link').click();
  await expect(page.locator('.deposit-card')).toHaveCount(0);
});

test('цели: добавить вторую и увидеть общий прогресс', async ({ page }) => {
  await page.locator('.sidebtn').filter({ hasText: 'Цели' }).click();
  await page.locator('.goal-card .iconbtn').click();
  await expect(page.locator('.sheet h3')).toHaveText('Цели');

  await page.getByRole('button', { name: 'Добавить цель' }).click();
  await expect(page.locator('.goal-edit')).toHaveCount(2);

  await page.getByLabel('Стоимость цели 2').fill('2000');
  await page.locator('.sheet-close').click();

  await page.locator('.sidebtn').filter({ hasText: 'Сегодня' }).click();
  await expect(page.locator('.chip').filter({ hasText: 'Цели' })).toContainText(/7\s*000,00/);

  await page.locator('.sidebtn').filter({ hasText: 'Цели' }).click();
  await expect(page.locator('.goal-row')).toHaveCount(1);
  await expect(page.locator('.goal-row')).toContainText('Цель 2');
});

test('цели: девальвация включается вместе с USD', async ({ page }) => {
  await page.locator('.sidebtn').filter({ hasText: 'Цели' }).click();
  await page.locator('.goal-card .iconbtn').click();

  await page.locator('.toggle-row').filter({ hasText: 'Пересчёт в USD' }).click();
  const devaluation = page.getByLabel('Ожидаемая девальвация BYN');
  await expect(devaluation).toBeVisible();

  await devaluation.fill('10');
  await devaluation.blur();
  await page.locator('.sheet-close').click();

  await page.locator('.goal-card .iconbtn').click();
  await expect(devaluation).toHaveValue(/10/);
});

test('цель: покупка, остаток и архив', async ({ page }) => {
  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Балансы корзин' }).click();
  await page.getByLabel('Баланс цели').fill('5000');
  await page.locator('.sheet-foot .btn.primary').click();

  await page.locator('.sidebtn').filter({ hasText: 'Цели' }).click();
  await page.getByRole('button', { name: 'Купить цель' }).click();
  await expect(page.locator('.sheet h3')).toHaveText('Купить цель');

  const price = page.getByLabel('Фактическая цена покупки');
  await price.fill('6000');
  await price.blur();
  await expect(page.locator('.sync-error')).toContainText('Цена больше накопленного');
  await expect(page.getByRole('button', { name: 'Купить', exact: true })).toBeDisabled();

  await price.fill('4800');
  await price.blur();
  await expect(page.locator('.srow').filter({ hasText: 'Остаток после покупки' })).toContainText(/200,00/);
  await page.getByRole('button', { name: 'Купить', exact: true }).click();

  await expect(page.locator('.sheet h3')).toHaveCount(0);
  await expect(page.locator('.empty-goal')).toContainText('Свободный остаток');
  await expect(page.locator('.empty-goal')).toContainText(/200,00/);
  await page.locator('.goal-archive summary').click();
  await expect(page.locator('.goal-archive')).toContainText('Куплено · 1');
  await expect(page.locator('.goal-archive')).toContainText('Покупка ПК');

  await page.locator('.empty-goal').getByRole('button', { name: 'В подушку' }).click();
  await expect(page.locator('.empty-goal')).toContainText('Целей пока нет');
  await expect(page.locator('.cushion-card .goal-amount')).toContainText(/200,00/);
});

test('цель: покупка дешевле до полного накопления', async ({ page }) => {
  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Балансы корзин' }).click();
  await page.getByLabel('Баланс цели').fill('4000');
  await page.locator('.sheet-foot .btn.primary').click();

  await page.locator('.sidebtn').filter({ hasText: 'Цели' }).click();
  await page.getByRole('button', { name: 'Купить сейчас' }).click();
  await expect(page.locator('.sheet h3')).toHaveText('Купить цель');

  const price = page.getByLabel('Фактическая цена покупки');
  await expect(price).toHaveValue(/4\s*000,00/);
  await price.fill('3500');
  await price.blur();
  await expect(page.locator('.srow').filter({ hasText: 'Остаток после покупки' })).toContainText(/500,00/);
  await page.getByRole('button', { name: 'Купить', exact: true }).click();

  await expect(page.locator('.empty-goal')).toContainText('Свободный остаток');
  await expect(page.locator('.empty-goal')).toContainText(/500,00/);
});

test('сценарии: капитал по годам и даты целей', async ({ page }) => {
  await page.locator('.sidebtn').filter({ hasText: 'Цели' }).click();
  await page.getByRole('button', { name: 'Сравнить стратегии' }).click();
  await expect(page.locator('.sheet h3')).toHaveText('Сценарии');
  await expect(page.locator('.sim-milestones div')).toHaveCount(5);
  await expect(page.locator('.sim-milestones')).toContainText('20 лет');
  await expect(page.locator('.sim-stats')).toContainText(/мес\./);
  await expect(page.locator('.cmp')).toBeVisible();
});

test('hash-маршруты и Escape в листе', async ({ page }) => {
  await page.goto('/#/goals');
  await expect(page.locator('.sidebtn.active')).toContainText('Цели');

  await page.locator('.sidebtn').filter({ hasText: 'Ещё' }).click();
  await expect(page).toHaveURL(/#\/more/);

  await page.goBack();
  await expect(page.locator('.sidebtn.active')).toContainText('Цели');

  await page.locator('.goal-card .iconbtn').click();
  await expect(page.locator('.sheet h3')).toHaveText('Цели');
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet')).toHaveCount(0);
  await expect(page.locator('.goal-card .iconbtn')).toBeFocused();
});

test('валидация полей и статус сохранения', async ({ page }) => {
  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Доход и аванс' }).click();

  const advance = page.getByLabel('Аванс', { exact: true });
  await advance.fill('5000');
  await advance.blur();

  await expect(page.locator('.toast')).toContainText('Аванс должен быть меньше');
  await expect(advance).toHaveValue(/800,00/);
  await page.locator('.sheet-close').click();
  await expect(page.locator('.save-chip')).toContainText('Сохранено');
});

test('сброс данных требует два подтверждения', async ({ page }) => {
  let dialogs = 0;
  page.on('dialog', async (dialog) => {
    dialogs += 1;
    await dialog.accept();
  });

  await openMore(page);
  await page.locator('.row.danger').click();
  expect(dialogs).toBe(2);
  await page.locator('.sidebtn').filter({ hasText: 'Сегодня' }).click();
  await expect(page.locator('.start-card')).toBeVisible();
});

test('необработанная ошибка показывает предупреждение', async ({ page }) => {
  await page.evaluate(() => {
    window.dispatchEvent(new ErrorEvent('error', { message: 'test-error' }));
  });
  await expect(page.locator('.storage-banner.danger')).toContainText('Что-то пошло не так');
});

test('импорт JSON: предпросмотр перед заменой', async ({ page }) => {
  const file = buildExport(defaultSettings(), emptyPortfolio());
  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Резервная копия' }).click();

  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(file)
  });

  await expect(page.locator('.import-preview')).toContainText('Основной');
  await expect(page.locator('.import-preview')).toContainText('v2');
  await expect(page.getByRole('button', { name: 'Только настройки' })).toBeVisible();

  await page.getByRole('button', { name: 'Импортировать' }).click();
  await expect(page.locator('.sheet h3')).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('Импортировано');
});

test('синхронизация: лист Google Диска и вход без Client ID у пользователя', async ({ page }) => {
  await openMore(page);
  await page.locator('.row').filter({ hasText: 'Синхронизация' }).click();
  await expect(page.locator('.sheet h3')).toHaveText('Синхронизация');
  await expect(page.locator('.sync-card')).toContainText('Google Диск');

  const connect = page.getByRole('button', { name: 'Войти через Google' });
  await expect(connect).toBeVisible();

  if (await page.locator('.sync-setup').count()) {
    await page.locator('.sync-setup summary').click();
    const clientInput = page.getByLabel('ID клиента Google');
    await expect(clientInput).toBeVisible();
    await expect(connect).toBeDisabled();
    await clientInput.fill('test-client-id');
    await expect(connect).toBeEnabled();
  } else if (await page.locator('.sync-unconfigured').count()) {
    await expect(connect).toBeDisabled();
  } else {
    await expect(connect).toBeEnabled();
  }
});

test('публичные страницы политики и условий не перехватываются service worker', async ({ page }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  await page.goto('/privacy.html');
  await expect(page.getByRole('heading', { name: 'Политика конфиденциальности' })).toBeVisible();

  await page.goto('/terms.html');
  await expect(page.getByRole('heading', { name: 'Условия использования' })).toBeVisible();
});
