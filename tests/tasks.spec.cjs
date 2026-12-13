const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

test('list actions persist between visits', async ({ page }) => {
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  const rows = page.locator('li');
  await expect(rows).toHaveCount(6);
  await page.locator('input').fill('До обеда');
  await page.getByText('Добавить').click();
  await rows.first().getByLabel('Редактировать').click();
  await rows.first().locator('span').fill('После обеда');
  await page.locator('input').focus();
  await rows.first().getByLabel('Копировать').click();
  await page.reload();
  await expect(rows).toHaveCount(8);
  await expect(rows.nth(1)).toHaveText('После обеда');
  await rows.first().getByLabel('Удалить').click();
  await page.reload();
  await expect(rows).toHaveCount(7);
  await expect(rows.first()).toHaveText('После обеда');
});
