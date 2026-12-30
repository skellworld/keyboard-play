import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../../settings/settingsStore';
import type { Game } from '../game';
import { cardPhotoUrl, cardsIn, type CardChoice } from './cardData';
import { FLIP_INTERVAL_MS } from './cardInput';
import { createCardsGame } from './cardsGame';

const FOODS = cardsIn('food');

let clock = 0;

function setup(choice: CardChoice = 'food', settings: Partial<Settings> = {}) {
  const feedback = {
    glyph: vi.fn(),
    burst: vi.fn(),
    card: vi.fn(),
    word: vi.fn(),
    unlock: vi.fn(),
    silence: vi.fn(),
    hasVoice: () => true,
    dispose: vi.fn(),
  };
  const game = createCardsGame(
    {
      feedback,
      getSettings: () => ({ ...DEFAULT_SETTINGS, cardOrder: 'fixed', ...settings }),
      now: () => clock,
      random: () => 0,
      viewport: () => ({ width: 1000, height: 800 }),
    },
    choice,
  );
  const $ = <T extends HTMLElement>(selector: string) =>
    game.element.querySelector<T>(selector) as T;
  return { game, feedback, $, word: () => $('.word-card__word')?.textContent };
}

/** 앞 카드를 충분히 본 뒤에 키를 누른다. */
function press(game: Game, code: string, init: KeyboardEventInit = {}): void {
  clock += FLIP_INTERVAL_MS;
  game.handleKeyDown(new KeyboardEvent('keydown', { code, ...init }));
}

function drag(game: Game, target: Element, fromX: number, toX: number): void {
  clock += FLIP_INTERVAL_MS;
  game.handlePointerDown({ id: 1, x: fromX, y: 300, target });
  game.handlePointerUp({ id: 1, x: toX, y: 300, target });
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
    const { feedback, word, $ } = setup();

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

  it('shows the word itself, large, when the photo cannot be loaded', () => {
    const { $, word } = setup();

    $('.word-card__picture').dispatchEvent(new Event('error'));

    expect(word()).toBe('사과');
    expect($('.word-card').classList).toContain('word-card--large-word');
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
    const { game, $, word } = setup();
    const next = $('.cards__next');

    game.handlePointerDown({ id: 1, x: 900, y: 400, target: next });
    clock += 2000;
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
      clock += FLIP_INTERVAL_MS;
      game.handlePointerDown({ id: 1, x: 500, y: 400, target });
      game.handlePointerUp({ id: 1, x: 510, y: toY, target });
    };

    it('shows the word large with English below, and the picture again', () => {
      const { game, feedback, $, word } = setup();

      swipeVertically(game, $('.word-card'), 250);
      expect($('.word-card').classList).toContain('word-card--word-face');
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
      const { game, $, word } = setup();
      press(game, 'ArrowUp');

      press(game, 'ArrowRight');

      expect(word()).toBe('바나나');
      expect($('.word-card__english').textContent).toBe('banana');
      expect($<HTMLButtonElement>('.cards__previous').disabled).toBe(false);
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
    const { $, word } = setup();
    clock += FLIP_INTERVAL_MS;

    $('.cards__next').click();

    expect(word()).toBe('바나나');
  });

  it('does not act twice on the click that follows a real press', () => {
    const { game, $, word } = setup();
    drag(game, $('.cards__next'), 900, 900);
    clock += FLIP_INTERVAL_MS;

    $('.cards__next').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));

    expect(word()).toBe('바나나');
  });

  it('still flips when a palm touches, lifts or is cancelled during the swipe', () => {
    const { game, $, word } = setup();
    clock += FLIP_INTERVAL_MS;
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
    clock += FLIP_INTERVAL_MS;
    game.handlePointerDown({ id: 1, x: 600, y: 300, target: $('.word-card') });

    game.suspend(1);
    game.handlePointerUp({ id: 1, x: 300, y: 300, target: $('.word-card') });

    expect(word()).toBe('사과');
  });

  it('forgets a half-made swipe when play is suspended', () => {
    const { game, $, word } = setup();
    clock += FLIP_INTERVAL_MS;
    game.handlePointerDown({ id: 1, x: 600, y: 300, target: $('.word-card') });

    game.suspend();
    game.handlePointerUp({ id: 1, x: 300, y: 300, target: $('.word-card') });

    expect(word()).toBe('사과');
  });

  it('turns the back button off on the first card only', () => {
    const { game, $ } = setup();

    expect($<HTMLButtonElement>('.cards__previous').disabled).toBe(true);
    press(game, 'ArrowLeft');
    press(game, 'ArrowRight');
    expect($<HTMLButtonElement>('.cards__previous').disabled).toBe(false);
  });

  it('tells the styles how long the words are so long ones can shrink', () => {
    const { game, $ } = setup();

    press(game, 'ArrowUp');

    expect($('.word-card__word').style.getPropertyValue('--letters')).toBe('2');
    expect($('.word-card__english').style.getPropertyValue('--letters')).toBe('5');
  });

  it('celebrates after the last card, can go back, and starts over', () => {
    const { game, feedback, $, word } = setup();
    goToFinish(game, FOODS.length);

    expect($('.cards__finish').textContent).toContain('다 봤어요!');
    expect(feedback.silence).toHaveBeenCalled();
    expect(feedback.burst).toHaveBeenCalledTimes(1);
    press(game, 'ArrowUp');
    expect(feedback.word).not.toHaveBeenCalled();

    press(game, 'ArrowLeft');
    expect(word()).toBe(FOODS.at(-1)?.word);
    press(game, 'ArrowRight');
    press(game, 'ArrowRight');
    expect(word()).toBe('사과');
    expect($('.cards__finish')).toBeNull();
  });

  it('empties the screen when destroyed but leaves the shared sound to the app', () => {
    const { game, feedback } = setup();

    game.destroy();

    expect(game.element.childElementCount).toBe(0);
    expect(feedback.dispose).not.toHaveBeenCalled();
  });
});
