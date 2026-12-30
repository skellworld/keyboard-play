import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../../settings/settingsStore';
import type { Game } from '../game';
import { cardPhotoUrl, cardsIn, type CardChoice } from './cardData';
import { FLIP_INTERVAL_MS, PAUSE_AFTER_WORD_MS, READING_LIMIT_MS } from './cardInput';
import { createCardsGame } from './cardsGame';
import { SET_SIZE } from './deck';

const FOODS = cardsIn('food');

let clock = 0;

function setup(choice: CardChoice = 'food', settings: Partial<Settings> = {}) {
  const feedback = {
    glyph: vi.fn(),
    burst: vi.fn(),
    card: vi.fn((): Promise<void> => Promise.resolve()),
    word: vi.fn((): Promise<void> => Promise.resolve()),
    unlock: vi.fn(),
    silence: vi.fn(),
    hasVoice: () => true,
    dispose: vi.fn(),
  };
  const onChangeCards = vi.fn();
  const game = createCardsGame(
    {
      feedback,
      getSettings: () => ({ ...DEFAULT_SETTINGS, cardOrder: 'fixed', ...settings }),
      now: () => clock,
      random: () => 0,
      viewport: () => ({ width: 1000, height: 800 }),
    },
    choice,
    onChangeCards,
  );
  const at = (place: string) =>
    game.element.querySelector<HTMLElement>(`[data-place="${place}"]`) as HTMLElement;
  /** 지금 카드의 앞면에서 찾는다 (밑에 깔린 카드와 돌아가는 뒷면은 빼고). */
  const $ = <T extends HTMLElement>(selector: string) => {
    const card = at('current');
    const face = card.querySelector('.word-card__face--front') ?? card;
    const own = [card, face].find((element) => element.matches(selector));
    return (own ?? face.querySelector(selector)) as T;
  };
  const arrow = (direction: 'next' | 'previous') =>
    game.element.querySelector(`.cards__${direction}`) as HTMLButtonElement;
  return {
    game,
    feedback,
    onChangeCards,
    $,
    at,
    arrow,
    word: () => $('.word-card__word')?.textContent,
  };
}

/** 앞 카드를 충분히 본 뒤에 키를 누른다. */
function press(game: Game, code: string, init: KeyboardEventInit = {}): void {
  clock += READING_LIMIT_MS;
  game.handleKeyDown(new KeyboardEvent('keydown', { code, ...init }));
}

function drag(game: Game, target: Element, fromX: number, toX: number): void {
  clock += READING_LIMIT_MS;
  game.handlePointerDown({ id: 1, x: fromX, y: 300, target });
  game.handlePointerUp({ id: 1, x: toX, y: 300, target });
}

/** "다 봤어요!"의 "한 번 더" 버튼을 누른다. */
function tapAgain(game: Game): void {
  drag(game, game.element.querySelector('.cards__again') as HTMLElement, 500, 502);
}

function goToFinish(game: Game, count: number): void {
  Array.from({ length: count }).forEach(() => press(game, 'ArrowRight'));
}

describe('createCardsGame', () => {
  beforeEach(() => {
    clock = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows and reads the first card right away', () => {
    const { feedback, $, word } = setup();

    expect(word()).toBe('사과');
    expect($('.word-card__picture').getAttribute('src')).toBe(cardPhotoUrl('apple'));
    expect(feedback.card).toHaveBeenCalledWith('사과');
  });

  it('shows only cards of the chosen category', () => {
    const { game, word } = setup('vehicle');

    expect(word()).toBe('자동차');
    press(game, 'ArrowRight');
    expect(word()).toBe('버스');
  });

  it('shuffles unless the parent chose the fixed order', () => {
    expect(setup('food', { cardOrder: 'shuffled' }).word()).not.toBe('사과');
  });

  it('always counts the number cards from 1 to 10, and again from 1', () => {
    const { game, $ } = setup('number', { cardOrder: 'shuffled' });
    const seen = Array.from({ length: 10 }, () => {
      const numeral = $('.word-card__numeral').textContent;
      press(game, 'ArrowRight');
      return numeral;
    });

    expect(seen).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    tapAgain(game);
    expect($('.word-card__numeral').textContent).toBe('1');
  });

  it('shows the word itself, large, when the photo cannot be loaded', () => {
    const { $, word } = setup();

    $('.word-card__picture').dispatchEvent(new Event('error'));

    expect(word()).toBe('사과');
    expect($('.word-card__face').classList).toContain('word-card__face--large-word');
    expect($('.word-card__picture')).toBeNull();
    expect($('.word-card__english')).toBeNull();
  });

  it('fetches the photos of the next and previous cards ahead of time', () => {
    const requested: string[] = [];
    vi.stubGlobal(
      'Image',
      class {
        set src(url: string) {
          requested.push(url);
        }
      },
    );
    const { game } = setup();
    expect(requested).toEqual([cardPhotoUrl('banana')]);

    press(game, 'ArrowRight');

    expect(requested.slice(1)).toEqual([cardPhotoUrl('strawberry'), cardPhotoUrl('apple')]);
  });

  it('flips with keys and reads each new card once', () => {
    const { game, feedback, word } = setup();

    press(game, 'KeyR');
    expect(word()).toBe('바나나');
    press(game, 'ArrowLeft');
    expect(word()).toBe('사과');

    expect(feedback.card.mock.calls).toEqual([['사과'], ['바나나'], ['사과']]);
  });

  it('gives every card time to be seen, however fast the keys are hit', () => {
    const { game, word } = setup();

    game.handleKeyDown(new KeyboardEvent('keydown', { code: 'Space' }));
    expect(word()).toBe('사과');
    press(game, 'Space');
    game.handleKeyDown(new KeyboardEvent('keydown', { code: 'Space' }));

    expect(word()).toBe('바나나');
  });

  it('flips by swiping, following the finger', () => {
    const { game, $, word } = setup();

    drag(game, $('.word-card'), 600, 400);
    expect(word()).toBe('바나나');
    drag(game, $('.word-card'), 400, 600);
    expect(word()).toBe('사과');
  });

  it('flips with the buttons, even when the finger stays down for long', () => {
    const { game, arrow, word } = setup();
    const next = arrow('next');

    game.handlePointerDown({ id: 1, x: 900, y: 400, target: next });
    clock += READING_LIMIT_MS;
    game.handlePointerUp({ id: 1, x: 905, y: 402, target: next });

    expect(word()).toBe('바나나');
  });

  it('reads the word again when the picture is tapped', () => {
    const { game, feedback, $, word } = setup();

    drag(game, $('.word-card__picture'), 500, 505);

    expect(word()).toBe('사과');
    expect(feedback.word.mock.calls).toEqual([['사과']]);
    expect(feedback.card).toHaveBeenCalledTimes(1);
  });

  describe('turning the card over', () => {
    const swipeVertically = (game: Game, target: Element, toY: number) => {
      clock += READING_LIMIT_MS;
      game.handlePointerDown({ id: 1, x: 500, y: 400, target });
      game.handlePointerUp({ id: 1, x: 510, y: toY, target });
    };

    it('shows the word large with English below, and the picture again', () => {
      const { game, feedback, $, word } = setup();

      swipeVertically(game, $('.word-card'), 250);
      expect($('.word-card__face').classList).toContain('word-card__face--word');
      expect(word()).toBe('사과');
      expect($('.word-card__english').textContent).toBe('apple');
      expect($('.word-card__english').lang).toBe('en');
      expect($('.word-card__picture')).toBeNull();

      swipeVertically(game, $('.word-card'), 550);
      expect($('.word-card__picture').getAttribute('src')).toBe(cardPhotoUrl('apple'));
      expect($('.word-card__english')).toBeNull();
      expect(feedback.word.mock.calls).toEqual([['사과'], ['사과']]);
    });

    it('turns with the up and down keys too', () => {
      const { game, $ } = setup();

      press(game, 'ArrowDown');
      expect($('.word-card__english').textContent).toBe('apple');
      press(game, 'ArrowUp');
      expect($('.word-card__english')).toBeNull();
    });

    it('stays on the word side while flipping, until turned back', () => {
      const { game, $, arrow, word } = setup();
      press(game, 'ArrowUp');

      press(game, 'ArrowRight');

      expect(word()).toBe('바나나');
      expect($('.word-card__english').textContent).toBe('banana');
      expect(arrow('previous').disabled).toBe(false);
    });

    it('does not flicker when the key is hit very fast', () => {
      const { game, $ } = setup();
      press(game, 'ArrowUp');

      game.handleKeyDown(new KeyboardEvent('keydown', { code: 'ArrowUp' }));

      expect($('.word-card__english')).not.toBeNull();
    });

    it('shares the time limit between turning and flipping', () => {
      const { game, $, word } = setup();
      const pressNow = (code: string) => game.handleKeyDown(new KeyboardEvent('keydown', { code }));

      press(game, 'ArrowUp');
      pressNow('ArrowRight');
      expect(word()).toBe('사과');

      press(game, 'ArrowRight');
      pressNow('ArrowUp');
      expect(word()).toBe('바나나');
      expect($('.word-card__english').textContent).toBe('banana');
    });

    it('tells screen readers the English word on the word side', () => {
      const { game, $ } = setup();
      expect($('.word-card').getAttribute('aria-label')).toBe('사과, 다시 듣기');

      press(game, 'ArrowUp');

      expect($('.word-card').getAttribute('aria-label')).toBe('사과, apple, 다시 듣기');
    });
  });

  it('does nothing when the empty space is tapped', () => {
    const { game, feedback, word } = setup();

    drag(game, game.element, 20, 22);

    expect(word()).toBe('사과');
    expect(feedback.word).not.toHaveBeenCalled();
  });

  it('works for assistive technology that clicks without a pointer', () => {
    const { arrow, word } = setup();
    clock += READING_LIMIT_MS;

    arrow('next').click();

    expect(word()).toBe('바나나');
  });

  it('does not act twice on the click that follows a real press', () => {
    const { game, arrow, word } = setup();
    drag(game, arrow('next'), 900, 900);
    clock += READING_LIMIT_MS;

    arrow('next').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));

    expect(word()).toBe('바나나');
  });

  it('still flips when a palm touches, lifts or is cancelled during the swipe', () => {
    const { game, $, word } = setup();
    clock += READING_LIMIT_MS;
    const card = $('.word-card');

    game.handlePointerDown({ id: 1, x: 600, y: 300, target: card });
    game.handlePointerDown({ id: 2, x: 700, y: 700, target: game.element });
    game.handlePointerDown({ id: 3, x: 720, y: 720, target: game.element });
    game.handlePointerUp({ id: 2, x: 700, y: 700, target: game.element });
    game.suspend(3);
    expect(word()).toBe('사과');
    game.handlePointerUp({ id: 1, x: 400, y: 300, target: card });

    expect(word()).toBe('바나나');
  });

  it('forgets only the cancelled finger', () => {
    const { game, $, word } = setup();
    clock += READING_LIMIT_MS;
    game.handlePointerDown({ id: 1, x: 600, y: 300, target: $('.word-card') });

    game.suspend(1);
    game.handlePointerUp({ id: 1, x: 300, y: 300, target: $('.word-card') });

    expect(word()).toBe('사과');
  });

  it('forgets a half-made swipe when play is suspended', () => {
    const { game, $, word } = setup();
    clock += READING_LIMIT_MS;
    game.handlePointerDown({ id: 1, x: 600, y: 300, target: $('.word-card') });

    game.suspend();
    game.handlePointerUp({ id: 1, x: 300, y: 300, target: $('.word-card') });

    expect(word()).toBe('사과');
  });

  it('turns the back button off on the first card only', () => {
    const { game, arrow } = setup();

    expect(arrow('previous').disabled).toBe(true);
    press(game, 'ArrowLeft');
    press(game, 'ArrowRight');
    expect(arrow('previous').disabled).toBe(false);
  });

  it('tells the styles how long the words are so long ones can shrink', () => {
    const { game, $ } = setup();

    press(game, 'ArrowUp');

    expect($('.word-card__word').style.getPropertyValue('--letters')).toBe('2');
    expect($('.word-card__english').style.getPropertyValue('--letters')).toBe('5');
  });

  it('celebrates after ten cards, can go back, and goes on with ten new ones', () => {
    const { game, feedback, $, word } = setup();
    goToFinish(game, SET_SIZE);

    expect($('.cards__finish').textContent).toContain('다 봤어요!');
    expect(feedback.silence).toHaveBeenCalled();
    expect(feedback.burst).toHaveBeenCalledTimes(1);
    press(game, 'ArrowUp');
    expect(feedback.word).not.toHaveBeenCalled();

    press(game, 'ArrowLeft');
    expect(word()).toBe(FOODS[SET_SIZE - 1]?.word);
    press(game, 'ArrowRight');
    tapAgain(game);
    expect(word()).toBe(FOODS[SET_SIZE]?.word);
    expect($('.cards__finish')).toBeNull();
  });

  it('stays finished however long the keys are hit or the card is swiped', () => {
    const { game, $, arrow } = setup();
    goToFinish(game, SET_SIZE);

    ['Space', 'KeyA', 'Enter', 'ArrowRight'].forEach((code) => press(game, code));
    drag(game, $('.cards__finish'), 600, 300);
    drag(game, $('.cards__finish'), 500, 502);

    expect($('.cards__finish')).not.toBeNull();
    expect(arrow('next').disabled).toBe(true);
  });

  it('forgets a finger left on the "again" button after going back to a card', () => {
    const { game, word } = setup();
    goToFinish(game, SET_SIZE);
    const again = game.element.querySelector('.cards__again') as HTMLElement;
    clock += READING_LIMIT_MS;
    game.handlePointerDown({ id: 1, x: 500, y: 400, target: again });
    press(game, 'ArrowLeft');
    clock += READING_LIMIT_MS;

    game.handlePointerUp({ id: 1, x: 500, y: 400, target: again });

    expect(word()).toBe(FOODS[SET_SIZE - 1]?.word);
  });

  it('shows every card of the category before starting over', () => {
    const { game, word } = setup('food', { cardOrder: 'shuffled' });
    const seen = Array.from({ length: FOODS.length / SET_SIZE }).flatMap(() => {
      const words = Array.from({ length: SET_SIZE }, () => {
        const shown = word();
        press(game, 'ArrowRight');
        return shown;
      });
      tapAgain(game);
      return words;
    });

    expect([...seen].sort()).toEqual(FOODS.map((card) => card.word).sort());
    expect(word()).toBeTruthy();
  });

  describe('listening to the word first', () => {
    const flush = async () => {
      await Promise.resolve();
      await Promise.resolve();
    };
    const pressNow = (game: Game, code: string) =>
      game.handleKeyDown(new KeyboardEvent('keydown', { code }));

    it('flips only one second after the word has been read', async () => {
      const { game, word } = setup();
      clock += 600; // 낱말을 다 읽는 데 걸린 시간
      await flush();

      clock += PAUSE_AFTER_WORD_MS - 1;
      pressNow(game, 'ArrowRight');
      expect(word()).toBe('사과');
      clock += 1;
      pressNow(game, 'ArrowRight');

      expect(word()).toBe('바나나');
    });

    it('waits while the word is still being read, but not forever', () => {
      const { game, word } = setup();

      clock += READING_LIMIT_MS - 1;
      pressNow(game, 'ArrowRight');
      expect(word()).toBe('사과');
      clock += 1;
      pressNow(game, 'ArrowRight');

      expect(word()).toBe('바나나');
    });

    it('does not drag the card sideways yet, but lets it be turned over', () => {
      const { game, $, at } = setup();
      clock += FLIP_INTERVAL_MS;

      game.handlePointerDown({ id: 1, x: 500, y: 400, target: game.element });
      game.handlePointerMove({ id: 1, x: 400, y: 400, target: game.element });
      expect(at('current').classList).not.toContain('is-held');
      game.handlePointerUp({ id: 1, x: 500, y: 400, target: game.element });
      pressNow(game, 'ArrowUp');

      expect($('.word-card__english')).not.toBeNull();
    });

    it('listens again after the word is repeated', async () => {
      const { game, $, word } = setup();
      await flush();
      clock += PAUSE_AFTER_WORD_MS;
      const picture = $('.word-card__picture');
      game.handlePointerDown({ id: 1, x: 500, y: 300, target: picture });
      game.handlePointerUp({ id: 1, x: 500, y: 300, target: picture });
      await flush();

      pressNow(game, 'ArrowRight');
      expect(word()).toBe('사과');
      clock += PAUSE_AFTER_WORD_MS;
      pressNow(game, 'ArrowRight');

      expect(word()).toBe('바나나');
    });

    it('does not take the end of an older word for the end of the new one', async () => {
      const { game, feedback, word } = setup();
      let endFirst: () => void = () => undefined;
      feedback.word.mockReturnValueOnce(new Promise<void>((resolve) => (endFirst = resolve)));
      feedback.card.mockReturnValueOnce(new Promise<void>(() => undefined));
      press(game, 'ArrowUp');
      press(game, 'ArrowRight');
      expect(word()).toBe('바나나');

      endFirst();
      await flush();
      clock += PAUSE_AFTER_WORD_MS;
      pressNow(game, 'ArrowRight');

      expect(word()).toBe('바나나');
    });
  });

  it('shows number cards as a large digit, with the Korean name on the back', () => {
    const { game, feedback, $, at } = setup('number');
    expect($('.word-card__numeral').textContent).toBe('1');
    expect($('.word-card__picture')).toBeNull();
    expect($('.word-card__word')).toBeNull();
    expect(feedback.card).toHaveBeenLastCalledWith('일');
    expect(at('current').getAttribute('aria-label')).toBe('일, 다시 듣기');

    press(game, 'ArrowUp');

    expect($('.word-card__word').textContent).toBe('일');
    expect($('.word-card__english')).toBeNull();
    expect(at('current').getAttribute('aria-label')).toBe('일, 다시 듣기');
  });

  it('asks for other cards with one tap of the small button, but not with a swipe over it', () => {
    const { game, onChangeCards, word } = setup();
    const button = game.element.querySelector('.cards__change') as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('다른 카드 보기');

    drag(game, button, 40, 140);
    expect(onChangeCards).not.toHaveBeenCalled();
    drag(game, button, 40, 42);

    expect(onChangeCards).toHaveBeenCalledTimes(1);
    expect(word()).toBe('사과');
  });

  it('asks for no photo of a number card', () => {
    const requested = vi.spyOn(HTMLImageElement.prototype, 'src', 'set');

    setup('number');

    expect(requested).not.toHaveBeenCalled();
    requested.mockRestore();
  });

  describe('cards on the table', () => {
    const wordAt = (element: Element | null) =>
      element?.querySelector('.word-card__word')?.textContent;
    /** 아직 손을 떼지 않고 끄는 중 */
    const hold = (game: Game, to: { x: number; y: number }) => {
      clock += READING_LIMIT_MS;
      game.handlePointerDown({ id: 1, x: 500, y: 400, target: game.element });
      game.handlePointerMove({ id: 1, ...to, target: game.element });
    };
    const letGo = (game: Game, to: { x: number; y: number }) =>
      game.handlePointerUp({ id: 1, ...to, target: game.element });

    it('has the next card lying underneath, out of reach', () => {
      const { at } = setup();

      expect(wordAt(at('next'))).toBe('바나나');
      expect(at('next').hasAttribute('inert')).toBe(true);
      expect(at('current').hasAttribute('inert')).toBe(false);
      expect(at('previous')).toBeNull();
    });

    it('lays the finished cards down and keeps only the last two', () => {
      const { game, at } = setup();
      const first = at('current');

      press(game, 'ArrowRight');
      expect(at('previous')).toBe(first);
      expect(first.dataset.leaving).toBe('previous');
      expect(first.hasAttribute('inert')).toBe(true);

      press(game, 'ArrowRight');
      expect(at('older')).toBe(first);
      expect(wordAt(at('previous'))).toBe('바나나');

      press(game, 'ArrowRight');
      press(game, 'ArrowRight');
      expect(first.isConnected).toBe(false);
      expect(game.element.querySelectorAll('.stage-card').length).toBeLessThanOrEqual(5);
    });

    it('puts the card back on the pile when going back', () => {
      const { game, at, word } = setup();
      press(game, 'ArrowRight');
      const banana = at('current');

      press(game, 'ArrowLeft');

      expect(word()).toBe('사과');
      expect(at('next')).toBe(banana);
      expect(banana.dataset.leaving).toBe('next');
    });

    it('moves the card with the finger and shows the card below', () => {
      const { game, at, word } = setup();

      hold(game, { x: 420, y: 410 });

      expect(at('current').classList).toContain('is-held');
      expect(at('current').style.getPropertyValue('--drag-x')).toBe('-80px');
      expect(at('current').style.getPropertyValue('--drag-y')).toBe('10px');
      expect(at('next').classList).toContain('is-revealed');
      expect(word()).toBe('사과');

      letGo(game, { x: 380, y: 410 });
      expect(word()).toBe('바나나');
      expect(at('current').classList).not.toContain('is-revealed');
    });

    it('slides the card back when it was hardly moved', () => {
      const { game, feedback, at, word } = setup();
      hold(game, { x: 470, y: 400 });

      letGo(game, { x: 470, y: 400 });

      expect(word()).toBe('사과');
      expect(at('current').classList).not.toContain('is-held');
      expect(at('current').style.getPropertyValue('--drag-x')).toBe('');
      expect(at('next').classList).not.toContain('is-revealed');
      expect(feedback.card).toHaveBeenCalledTimes(1);
    });

    it('slides the card back when the finger is cancelled, but not for another finger', () => {
      const { game, at } = setup();
      hold(game, { x: 420, y: 400 });

      game.suspend(2);
      expect(at('current').classList).toContain('is-held');
      game.suspend(1);
      expect(at('current').classList).not.toContain('is-held');
    });

    it('moves only a little when there is no card on that side', () => {
      const { game, at } = setup();

      hold(game, { x: 600, y: 400 });

      const moved = Number.parseFloat(at('current').style.getPropertyValue('--drag-x'));
      expect(moved).toBeGreaterThan(0);
      expect(moved).toBeLessThan(50);
    });

    it('follows one finger only and not before the card may be flipped', () => {
      const { game, at } = setup();
      game.handlePointerDown({ id: 1, x: 500, y: 400, target: game.element });
      game.handlePointerMove({ id: 1, x: 400, y: 400, target: game.element });
      expect(at('current').classList).not.toContain('is-held');

      hold(game, { x: 420, y: 400 });
      game.handlePointerDown({ id: 2, x: 700, y: 700, target: game.element });
      game.handlePointerMove({ id: 2, x: 600, y: 700, target: game.element });
      expect(at('current').style.getPropertyValue('--drag-x')).toBe('-80px');

      game.handlePointerMove({ id: 9, x: 0, y: 0, target: game.element });
      expect(at('current').style.getPropertyValue('--drag-x')).toBe('-80px');
    });

    it('turns the card with the finger, showing the other side while it turns', () => {
      const { game, $, at, word } = setup();
      const flipper = () => at('current').querySelector<HTMLElement>('.word-card__flipper');

      hold(game, { x: 500, y: 340 });
      const angle = Number.parseFloat(flipper()?.style.getPropertyValue('--turn') ?? '');
      expect(angle).toBeGreaterThan(0);
      expect(
        at('current').querySelector('.word-card__face--back .word-card__english'),
      ).not.toBeNull();
      expect($('.word-card__picture')).not.toBeNull();

      letGo(game, { x: 500, y: 300 });
      expect(word()).toBe('사과');
      expect($('.word-card__english').textContent).toBe('apple');
      expect(
        at('current').querySelector('.word-card__face--back .word-card__picture'),
      ).not.toBeNull();

      flipper()?.dispatchEvent(new Event('animationend'));
      expect(at('current').querySelector('.word-card__face--back')).toBeNull();
      expect(wordAt(at('next'))).toBe('바나나');
      expect(at('next').querySelector('.word-card__english')).not.toBeNull();
    });

    it('turns the card back when it was hardly turned', () => {
      const { game, $, at } = setup();
      hold(game, { x: 500, y: 430 });
      letGo(game, { x: 500, y: 430 });

      expect($('.word-card__picture')).not.toBeNull();
      at('current').querySelector('.word-card__flipper')?.dispatchEvent(new Event('animationend'));
      expect(at('current').querySelector('.word-card__face--back')).toBeNull();
    });

    it('does not turn the finish screen, and has nothing waiting under it', () => {
      const { game, $, at } = setup();
      goToFinish(game, SET_SIZE);
      expect(at('next')).toBeNull();

      hold(game, { x: 500, y: 300 });
      letGo(game, { x: 500, y: 300 });

      expect($('.cards__finish')).not.toBeNull();
      expect(at('current').classList).not.toContain('is-held');
    });

    it('straightens a card that is turned by another finger while being dragged', () => {
      const { game, at, $ } = setup();
      hold(game, { x: 420, y: 400 });

      press(game, 'ArrowUp');

      expect($('.word-card__english')).not.toBeNull();
      expect(at('current').classList).not.toContain('is-held');
      expect(at('current').style.getPropertyValue('--drag-x')).toBe('');
      expect(at('next').classList).not.toContain('is-revealed');
    });

    it('lets go of the finger that was dragging when the card is flipped another way', () => {
      const { game, at, word } = setup();
      hold(game, { x: 420, y: 400 });
      press(game, 'ArrowRight');
      expect(word()).toBe('바나나');

      clock += READING_LIMIT_MS;
      game.handlePointerMove({ id: 1, x: 300, y: 400, target: game.element });
      expect(at('current').classList).not.toContain('is-held');
      letGo(game, { x: 300, y: 400 });
      expect(word()).toBe('바나나');
    });

    it('fades in only cards that are new on the table', () => {
      const { game, at } = setup();
      const first = at('current');
      expect(first.classList).toContain('is-new');
      first.dispatchEvent(new Event('animationend'));
      press(game, 'ArrowRight');
      first.dispatchEvent(new Event('animationend'));
      expect(first.dataset.leaving).toBeUndefined();

      press(game, 'ArrowLeft');

      expect(at('current')).toBe(first);
      expect(first.classList).not.toContain('is-new');
    });

    it('does not fade in again when the first fade was cut short', () => {
      const { game, at } = setup();
      const first = at('current');

      press(game, 'ArrowRight');

      expect(first.classList).not.toContain('is-new');
    });

    it('keeps a card marked as moving while only its turn has ended', () => {
      const { game, at } = setup();
      const first = at('current');
      press(game, 'ArrowRight');

      first
        .querySelector('.word-card__flipper')
        ?.dispatchEvent(new Event('animationend', { bubbles: true }));

      expect(first.dataset.leaving).toBe('previous');
    });

    it('clears the old cards off the table after shuffling again', () => {
      const { game } = setup();
      goToFinish(game, SET_SIZE);
      tapAgain(game);

      expect(game.element.querySelectorAll('.stage-card:not(.is-retired)')).toHaveLength(2);
    });

    it('tells screen readers each new word', () => {
      const { game } = setup();
      const live = game.element.querySelector('[aria-live]');
      expect(live?.textContent).toBe('사과');

      press(game, 'ArrowRight');

      expect(live?.textContent).toBe('바나나');
    });
  });

  it('empties the screen when destroyed but leaves the shared sound to the app', () => {
    const { game, feedback } = setup();

    game.destroy();

    expect(game.element.childElementCount).toBe(0);
    expect(feedback.dispose).not.toHaveBeenCalled();
  });
});
