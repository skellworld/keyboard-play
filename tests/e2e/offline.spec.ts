import { expect, test } from '@playwright/test';
import { WORD_CARDS } from '../../src/games/cards/cardData';

interface ManifestIcon {
  src: string;
  sizes: string;
  purpose?: string;
}

test('한 번 열고 나면 인터넷 없이도 열리고 놀 수 있다', async ({ page, context }) => {
  await page.goto('/');
  // 서비스 워커가 파일을 모두 저장할 때까지 기다린다.
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.active?.state;
  });

  await context.setOffline(true);
  await page.reload();

  await page.getByRole('button', { name: '키보드 놀이' }).click();
  await page.keyboard.press('KeyR');
  await expect(page.locator('.sprite__char').first()).toHaveText('ㄱ');

  // 낱말 카드의 글꼴도 저장되어 있어야 한다 (대체 글꼴로 보이지 않게).
  const fontStatuses = await page.evaluate(async () => {
    const fonts = await document.fonts.load('1em Jua', '펭귄참외캥거루돛단배코뿔소코코넛');
    return fonts.map((font) => font.status);
  });
  expect(fontStatuses.length).toBeGreaterThan(0);
  expect(new Set(fontStatuses)).toEqual(new Set(['loaded']));

  // 사진도 모두 인터넷 없이 나와야 한다.
  const missingPhotos = await page.evaluate(
    async (ids) => {
      const loaded = await Promise.all(
        ids.map((id) =>
          fetch(`/cards/${id}.webp`).then(
            (response) => response.ok,
            () => false,
          ),
        ),
      );
      return ids.filter((_id, index) => !loaded[index]);
    },
    WORD_CARDS.filter((card) => card.numeral === null).map((card) => card.id),
  );
  expect(missingPhotos).toEqual([]);
});

test('홈 화면에 추가하면 전체화면 앱으로 열리는 앱 정보가 있다', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();

  const manifest = await (await request.get(new URL(href ?? '', page.url()).toString())).json();

  expect(manifest.name).toBe('아이 놀이방');
  expect(manifest.display).toBe('fullscreen');
  expect(manifest.lang).toBe('ko');
  const icons = manifest.icons as ManifestIcon[];
  expect(icons.some((icon) => icon.sizes === '192x192')).toBe(true);
  expect(icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable')).toBe(true);
});
