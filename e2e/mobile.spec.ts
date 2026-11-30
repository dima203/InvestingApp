import { expect, test } from '@playwright/test';

function horizontalOverflow(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
}

test('мобильный экран: старт, отпускные и история', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await expect(page.locator('.start-card')).toBeVisible();
  await expect(page.locator('.tabbar')).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);

  await page.getByRole('button', { name: 'Распределить' }).click();
  await expect(page.locator('.start-card')).toHaveCount(0);

  await page.locator('.payout-switch button').filter({ hasText: 'Отпускные' }).click();
  await page.getByLabel('Сумма отпускных').fill('1000');
  await page.getByLabel('Сумма отпускных').blur();
  await expect(page.locator('.result-big')).toContainText(/112,50/);
  await page.locator('.result-actions .btn.primary').click();

  await page.locator('.navbtn').filter({ hasText: 'Ещё' }).click();
  await expect(page.locator('.row').filter({ hasText: 'История операций' }).locator('.row-val')).toHaveText('2');

  expect(await horizontalOverflow(page)).toBe(0);
});
