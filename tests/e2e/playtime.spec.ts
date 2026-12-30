import { expect, test } from '@playwright/test';

const SIZES = [
  ['태블릿 가로', 1280, 800],
  ['휴대폰 세로', 390, 844],
  ['휴대폰 가로', 844, 390],
] as const;

test('부모가 정한 시간이 지나면 놀이가 끝나고, 부모가 나가야 다시 놀 수 있다', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: '설정' }).click();
  await page.getByLabel('5분', { exact: true }).check();
  await page.getByRole('button', { name: '놀이 고르기' }).click();
  await page.getByRole('button', { name: '키보드 놀이' }).click();
  await expect(page.locator('.home-screen')).toBeHidden();
  await page.clock.runFor('04:50');
  await expect(page.locator('.time-up')).toBeHidden();

  await page.clock.runFor('00:15');
  await expect(page.locator('.time-up')).toBeVisible();
  await page.keyboard.press('KeyR');
  await page.mouse.click(300, 300);
  await expect(page.locator('.sprite')).toHaveCount(0);

  const width = page.viewportSize()?.width ?? 0;
  await page.mouse.move(width - 10, 10);
  await page.mouse.down();
  await page.clock.runFor(3200);
  await page.mouse.up();
  await page.clock.runFor(600);
  await page.getByRole('button', { name: '나가기' }).click();
  await page.getByRole('button', { name: '다시 놀기' }).click();
  await expect(page.locator('.time-up')).toBeHidden();
  await page.keyboard.press('KeyR');
  await expect(page.locator('.sprite__char').first()).toHaveText('ㄱ');
});

for (const [name, width, height] of SIZES) {
  test(`${name}: 끝난 화면의 글이 화면 안에 다 보인다`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.clock.install();
    await page.goto('/');
    await page.getByRole('button', { name: '키보드 놀이' }).click();
    await expect(page.locator('.home-screen')).toBeHidden();
    await page.clock.runFor('10:05');

    for (const part of ['.time-up__toys', '.time-up__title', '.time-up__hint']) {
      await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
    }
  });
}
