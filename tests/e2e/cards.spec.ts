import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { WORD_CARDS } from '../../src/games/cards/cardData';
import { SET_SIZE } from '../../src/games/cards/deck';

/** 읽어주기를 끄면 카드가 나온 뒤 1초 동안 넘기지 않으므로 그보다 조금 더 기다린다 */
const FLIP_WAIT_MS = 1050;

/** 맨 위에 놓인 지금 카드 (밑에 깔린 카드와 바닥에 놓인 카드는 빼고) */
const CARD = '[data-place="current"]';
const onCard = (page: Page, selector: string) =>
  page.locator(`${CARD} .word-card__face--front ${selector}`);
const word = (page: Page) => onCard(page, '.word-card__word');

/** 순서를 고정하고, 기다리는 시간이 일정하도록 읽어주기를 끈다 (읽기를 기다리는 것은 audio.spec.ts). */
async function chooseSettings(page: Page): Promise<void> {
  await page.getByRole('button', { name: '설정' }).click();
  await page.getByLabel('정해진 순서').check();
  await page.getByLabel('소리 내어 읽어주기').uncheck();
  await page.getByRole('button', { name: '놀이 고르기' }).click();
}

async function openCards(page: Page, category: string): Promise<void> {
  await page.getByRole('button', { name: '낱말 카드' }).click();
  await page.getByRole('button', { name: category }).click();
  await expect(page.locator(CARD)).toBeVisible();
  await page.waitForTimeout(FLIP_WAIT_MS);
}

async function centerOf(page: Page, selector: string): Promise<{ x: number; y: number }> {
  const box = await page.locator(selector).boundingBox();
  if (!box) {
    throw new Error(`${selector}이(가) 화면에 없습니다`);
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function touch(
  client: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  points: ReadonlyArray<{ x: number; y: number }>,
): Promise<void> {
  await client.send('Input.dispatchTouchEvent', { type, touchPoints: [...points] });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await chooseSettings(page);
});

test('분야를 고르면 카드가 나오고 버튼과 키로 넘긴다', async ({ page }) => {
  await openCards(page, '과일·채소');
  await expect(word(page)).toHaveText('사과');

  await page.getByRole('button', { name: '다음 카드' }).click();
  await expect(word(page)).toHaveText('바나나');
  await page.waitForTimeout(FLIP_WAIT_MS);
  await page.keyboard.press('ArrowRight');
  await expect(word(page)).toHaveText('딸기');
  await page.waitForTimeout(FLIP_WAIT_MS);
  await page.getByRole('button', { name: '이전 카드' }).click();
  await expect(word(page)).toHaveText('바나나');
});

test('선택 화면과 카드에 사진이 뜨고, 카드에서는 정사각형을 꽉 채운다', async ({ page }) => {
  const naturalWidth = (image: HTMLImageElement) => image.naturalWidth;
  await expect.poll(() => page.locator('.art-card__picture').evaluate(naturalWidth)).toBe(1080);
  await page.getByRole('button', { name: '낱말 카드' }).click();
  await expect
    .poll(() =>
      page
        .locator('.picture-tile__photo')
        .evaluateAll((images) => images.map((image) => (image as HTMLImageElement).naturalWidth)),
    )
    .toEqual([1080, 1080, 1080]);
  // 길게 눌러도 사진 저장 메뉴가 뜨지 않게, 누르기는 사진이 아니라 타일이 받는다.
  await expect(page.locator('.picture-tile__photo').first()).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('.art-card__picture')).toHaveCSS('pointer-events', 'none');

  await page.getByRole('button', { name: '동물' }).click();
  const picture = onCard(page, '.word-card__picture');
  await expect.poll(() => picture.evaluate(naturalWidth)).toBe(1080);
  await page.waitForTimeout(FLIP_WAIT_MS);
  await expect(picture).toHaveCSS('pointer-events', 'none');
  expect(await picture.boundingBox()).toEqual(await page.locator(CARD).boundingBox());
});

test('사진을 못 불러와도 낱말이 크게 나오고 놀이는 이어진다', async ({ page }) => {
  await page.route('**/cards/*.webp', (route) => route.abort());
  await openCards(page, '동물');

  await expect(page.locator(`${CARD} .word-card__face--large-word .word-card__word`)).toHaveText(
    '강아지',
  );
  await expect(onCard(page, '.word-card__picture')).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(word(page)).toHaveText('고양이');
});

test('키를 마구 눌러도 카드가 휙휙 지나가지 않는다', async ({ page }) => {
  await openCards(page, '동물');

  // 한 번에 보내서 테스트 컴퓨터가 느려도 1초 안에 모두 도착하게 한다.
  await page.evaluate(() => {
    ['KeyA', 'KeyS', 'KeyD', 'Space', 'Enter'].forEach((code) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })),
    );
  });

  await expect(word(page)).toHaveText('고양이');
});

test('열 장을 보면 "다 봤어요!"에서 멈추고, 버튼을 눌러야 새 카드가 나온다', async ({ page }) => {
  test.slow();
  await openCards(page, '과일·채소');
  for (let count = 0; count < SET_SIZE; count += 1) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(FLIP_WAIT_MS);
  }

  await expect(page.locator(`${CARD}.cards__finish`)).toContainText('다 봤어요!');
  await page.keyboard.press('Space');
  await page.locator(`${CARD}.cards__finish`).click({ position: { x: 20, y: 20 } });
  await expect(page.locator(`${CARD}.cards__finish`)).toBeVisible();
  await expect(page.getByRole('button', { name: '다음 카드' })).toBeDisabled();

  await page.getByRole('button', { name: '한 번 더' }).click();
  await expect(word(page)).toHaveText('오이');
});

test('큰 낱말 화면에서 모든 낱말과 영어가 카드 안에 들어간다', async ({ page }) => {
  await openCards(page, '동물');
  await page.keyboard.press('ArrowUp');
  await expect(onCard(page, '.word-card__english')).toHaveText('dog');
  await page.waitForTimeout(FLIP_WAIT_MS);

  // 한 장씩 넘기는 대신 같은 카드에 글자만 바꿔 넣어 너비를 잰다.
  const tooWide = await page.evaluate(async (cards) => {
    await document.fonts.ready;
    const card = document.querySelector<HTMLElement>('[data-place="current"]');
    const korean = card?.querySelector<HTMLElement>('.word-card__word');
    const english = card?.querySelector<HTMLElement>('.word-card__english');
    if (!card || !korean || !english) {
      return ['카드가 없음'];
    }
    const limit = card.clientWidth * 0.94;
    return cards
      .filter(({ word, english: text }) => {
        korean.textContent = word;
        korean.style.setProperty('--letters', String(word.length));
        english.textContent = text ?? '';
        english.style.setProperty('--letters', String(text?.length ?? 1));
        return korean.offsetWidth > limit || english.offsetWidth > limit;
      })
      .map(({ word }) => word);
  }, WORD_CARDS);

  expect(tooWide).toEqual([]);
});

test('마우스로 끌면 카드가 따라오고, 놓으면 넘어가 바닥에 놓인다', async ({ page }) => {
  await openCards(page, '동물');
  const start = await centerOf(page, CARD);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 120, start.y, { steps: 4 });

  const held = await centerOf(page, CARD);
  expect(Math.abs(held.x - (start.x - 120))).toBeLessThan(3);
  await expect(word(page)).toHaveText('강아지');

  await page.mouse.up();
  await expect(word(page)).toHaveText('고양이');
  await expect(page.locator('[data-place="previous"] .word-card__word')).toHaveText('강아지');
  await page.waitForTimeout(FLIP_WAIT_MS);
  const laid = await centerOf(page, '[data-place="previous"]');
  expect(Math.abs(laid.x - start.x)).toBeLessThan(80);
});

test('바닥에서 돌아오는 카드는 깜빡이지 않고 미끄러져 온다', async ({ page }) => {
  await openCards(page, '동물');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(FLIP_WAIT_MS);
  await page.keyboard.press('ArrowLeft');
  await expect(word(page)).toHaveText('강아지');

  const running = await page
    .locator(CARD)
    .evaluate((card) =>
      card.getAnimations().map((motion) => (motion as CSSAnimation).animationName ?? '이동'),
    );
  expect(running).not.toContain('card-dealt');
});

test('조금만 끌었다 놓으면 제자리로 돌아온다', async ({ page }) => {
  await openCards(page, '동물');
  const start = await centerOf(page, CARD);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 30, start.y, { steps: 3 });
  await page.mouse.up();

  await expect.poll(() => centerOf(page, CARD)).toEqual(start);
  await expect(word(page)).toHaveText('강아지');
});

test('숫자 카드는 앞에 큰 숫자, 뒤에 큰 한글이 나온다', async ({ page }) => {
  await openCards(page, '숫자');
  for (let count = 1; count < 10; count += 1) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(FLIP_WAIT_MS);
  }
  const card = await page.locator(CARD).boundingBox();
  const numeral = onCard(page, '.word-card__numeral');
  await expect(numeral).toHaveText('10');
  const box = await numeral.boundingBox();
  expect(box?.width).toBeLessThan((card?.width ?? 0) * 0.94);
  expect(box?.height).toBeGreaterThan((card?.height ?? 0) * 0.5);

  await page.keyboard.press('ArrowUp');
  await expect(word(page)).toHaveText('십');
  await expect(onCard(page, '.word-card__english')).toHaveCount(0);
});

test('왼쪽 위 버튼으로 전체화면을 유지한 채 다른 카드로 바꾼다', async ({ page }) => {
  await openCards(page, '동물');
  const isFullscreen = () => page.evaluate(() => document.fullscreenElement !== null);
  expect(await isFullscreen()).toBe(true);

  await page.getByRole('button', { name: '다른 카드 보기' }).click();
  await expect(page.locator('.category-screen')).toBeVisible();
  await expect(page.getByRole('button', { name: '놀이 고르기' })).toBeHidden();
  expect(await isFullscreen()).toBe(true);
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: '과일·채소' }).click();

  await expect(word(page)).toHaveText('사과');
  expect(await isFullscreen()).toBe(true);
  await expect(page.locator('.pause-overlay')).toBeHidden();
});

test('분야 선택에서 놀이 선택으로 돌아갈 수 있다', async ({ page }) => {
  await page.getByRole('button', { name: '낱말 카드' }).click();
  await page.getByRole('button', { name: '놀이 고르기' }).click();

  await expect(page.locator('.home-screen')).toBeVisible();
});

test.describe('기기에서 움직임을 줄였을 때', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const [how, flip] of [
    ['방향키', (page: Page) => page.keyboard.press('ArrowRight')],
    ['화살표 버튼', (page: Page) => page.locator('.cards__next').click()],
  ] as const) {
    test(`${how}로 넘겨도 카드가 옆으로 빠졌다가 바닥에 놓인다`, async ({ page }) => {
      await openCards(page, '동물');
      const card = page.locator(CARD);
      const start = (await card.boundingBox())?.x ?? 0;
      // 넘기는 동안 카드가 가장 왼쪽으로 간 자리를 잰다.
      const leftmost = card.evaluate(
        (element) =>
          new Promise<number>((resolve) => {
            const since = performance.now();
            const watch = (lowest: number): void => {
              const x = Math.min(lowest, element.getBoundingClientRect().x);
              if (performance.now() - since > 1200) {
                resolve(x);
              } else {
                requestAnimationFrame(() => watch(x));
              }
            };
            watch(Number.POSITIVE_INFINITY);
          }),
      );
      await flip(page);

      expect(await leftmost).toBeLessThan(start - 300);
      await expect(word(page)).toHaveText('고양이');
    });
  }
});

test.describe('터치 화면', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('위아래로 밀면 큰 낱말과 영어가 나오고, 다시 밀면 그림으로 돌아온다', async ({ page }) => {
    await openCards(page, '동물');
    const client = await page.context().newCDPSession(page);
    const card = await centerOf(page, CARD);
    const swipe = async (fromY: number, toY: number) => {
      await touch(client, 'touchStart', [{ x: card.x, y: fromY }]);
      await touch(client, 'touchMove', [{ x: card.x + 3, y: (fromY + toY) / 2 }]);
      await touch(client, 'touchMove', [{ x: card.x + 6, y: toY }]);
      await touch(client, 'touchEnd', []);
    };

    await swipe(card.y + 80, card.y - 80);
    await expect(onCard(page, '.word-card__english')).toHaveText('dog');
    await expect(word(page)).toHaveText('강아지');
    await expect(onCard(page, '.word-card__picture')).toHaveCount(0);

    await page.waitForTimeout(FLIP_WAIT_MS);
    await swipe(card.y - 80, card.y + 80);
    await expect(onCard(page, '.word-card__picture')).toBeVisible();
    await expect(onCard(page, '.word-card__english')).toHaveCount(0);
  });

  test('옆으로 밀어서 넘기고, 버튼을 오래 눌러도 넘어간다', async ({ page }) => {
    await openCards(page, '탈것');
    const client = await page.context().newCDPSession(page);
    const card = await centerOf(page, CARD);

    await touch(client, 'touchStart', [{ x: card.x + 80, y: card.y }]);
    await touch(client, 'touchMove', [{ x: card.x, y: card.y + 4 }]);
    await touch(client, 'touchMove', [{ x: card.x - 80, y: card.y + 8 }]);
    await touch(client, 'touchEnd', []);
    await expect(word(page)).toHaveText('버스');

    await page.waitForTimeout(FLIP_WAIT_MS);
    const next = await centerOf(page, '.cards__next');
    await touch(client, 'touchStart', [next]);
    await page.waitForTimeout(1200);
    await touch(client, 'touchEnd', []);
    await expect(word(page)).toHaveText('택시');
  });
});

for (const [name, width, height] of [
  ['휴대폰 세로', 390, 844],
  ['작은 휴대폰 세로', 320, 568],
  ['휴대폰 가로', 844, 390],
  ['태블릿 가로', 1280, 800],
  ['태블릿 세로', 800, 1280],
  ['거의 정사각형', 800, 780],
] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } });

    test('카드와 버튼이 화면 안에 있고 나가기 모서리를 가리지 않는다', async ({ page }) => {
      await openCards(page, '동물');
      await page.keyboard.press('ArrowRight');
      await expect(word(page)).toHaveText('고양이');
      // 카드가 다 들어온 뒤에 잰다 (컴퓨터가 바쁘면 움직임이 늦게 끝난다).
      await page
        .locator(CARD)
        .evaluate((card) => Promise.all(card.getAnimations().map(({ finished }) => finished)));

      const boxes = await Promise.all(
        [CARD, '.cards__previous', '.cards__next'].map((selector) =>
          page.locator(selector).boundingBox(),
        ),
      );

      const change = await page.locator('.cards__change').boundingBox();
      expect(change).not.toBeNull();

      for (const box of boxes) {
        expect(box).not.toBeNull();
        if (!box) {
          continue;
        }
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        const coversCorner = box.x + box.width > width - 80 && box.y < 80;
        expect(coversCorner).toBe(false);
        // 왼쪽 위의 "다른 카드" 버튼과도 겹치지 않는다.
        const overlapsChange =
          box.x < (change?.x ?? 0) + (change?.width ?? 0) &&
          box.y < (change?.y ?? 0) + (change?.height ?? 0);
        expect(overlapsChange).toBe(false);
      }
      const [card, ...arrows] = boxes;
      for (const arrow of arrows) {
        const apart =
          !!card &&
          !!arrow &&
          (arrow.x + arrow.width <= card.x ||
            arrow.x >= card.x + card.width ||
            arrow.y >= card.y + card.height);
        expect(apart).toBe(true);
      }
      expect(Math.abs((card?.width ?? 0) - (card?.height ?? 1))).toBeLessThan(1);
    });
  });
}
