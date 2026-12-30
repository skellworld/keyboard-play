import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LockStatus, ScreenLock } from '../lock/screenLock';
import { READING_LIMIT_MS } from '../games/cards/cardInput';
import { mountApp } from './mountApp';

const LOCKED: LockStatus = { fullscreen: 'on', keyboardLock: 'on', wakeLock: 'on' };

function fakeLock() {
  let lost: (() => void) | undefined;
  const lock = {
    enter: vi.fn(async () => LOCKED),
    exit: vi.fn(async () => undefined),
    isFullscreen: () => true,
    status: () => LOCKED,
    onFullscreenLost: (callback: () => void) => {
      lost = callback;
      return () => undefined;
    },
    allowSleep: vi.fn(),
    dispose: vi.fn(),
  };
  return { lock: lock as ScreenLock & typeof lock, loseFullscreen: () => lost?.() };
}

function fakeFeedback() {
  return {
    glyph: vi.fn(),
    burst: vi.fn(),
    card: vi.fn((): Promise<void> => Promise.resolve()),
    word: vi.fn((): Promise<void> => Promise.resolve()),
    unlock: vi.fn(),
    silence: vi.fn(),
    dispose: vi.fn(),
    hasVoice: () => true,
  };
}

function key(type: 'keydown' | 'keyup', code: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...init });
  window.dispatchEvent(event);
  return event;
}

function holdExitChord(): void {
  key('keydown', 'ControlLeft', { ctrlKey: true });
  key('keydown', 'AltLeft', { ctrlKey: true, altKey: true });
  key('keydown', 'KeyP', { ctrlKey: true, altKey: true });
}

describe('mountApp flow', () => {
  let root: HTMLElement;
  let frames: FrameRequestCallback[];
  let clock: number;
  let lockEnv: ReturnType<typeof fakeLock>;
  let feedback: ReturnType<typeof fakeFeedback>;
  let cleanup: () => void;

  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector) as T;
  const visible = (selector: string) => !$(selector).hidden;
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const runFrames = (ms: number) => {
    clock += ms;
    frames.splice(0).forEach((callback) => callback(clock));
  };
  const start = async () => {
    $<HTMLButtonElement>('[data-game="keyboard"]').click();
    await flush();
  };
  const reachConfirm = () => {
    holdExitChord();
    runFrames(0);
    runFrames(3000);
  };

  beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    frames = [];
    clock = 0;
    lockEnv = fakeLock();
    feedback = fakeFeedback();
    cleanup = mountApp(root, {
      storage: null,
      now: () => clock,
      requestFrame: (callback) => frames.push(callback),
      cancelFrame: () => undefined,
      screenLock: lockEnv.lock,
      feedback,
      platform: 'desktop',
    });
  });

  afterEach(() => {
    cleanup();
    root.remove();
  });

  it('shows the game choice first and does not react to keys yet', () => {
    expect(visible('.home-screen')).toBe(true);

    key('keydown', 'KeyR');

    expect(root.querySelector('.sprite')).toBeNull();
  });

  it('locks the screen and starts play with one tap on the game tile', async () => {
    await start();

    expect(lockEnv.lock.enter).toHaveBeenCalledTimes(1);
    expect(visible('.home-screen')).toBe(false);
    key('keydown', 'KeyR');
    expect($('.sprite__char').textContent).toBe('ㄱ');
    expect(feedback.glyph).toHaveBeenCalled();
  });

  it('asks for fullscreen right inside the tap, as browsers require', () => {
    $<HTMLButtonElement>('[data-game="keyboard"]').click();

    // 기다림(await) 없이 바로 확인한다: 나중에 요청하면 브라우저가 전체화면을 거부한다.
    expect(lockEnv.lock.enter).toHaveBeenCalledTimes(1);
  });

  it('blocks browser key actions during play', async () => {
    await start();

    expect(key('keydown', 'F5').defaultPrevented).toBe(true);
  });

  it('shows the hold ring and then the exit confirmation after a 3 second hold', async () => {
    await start();
    holdExitChord();
    runFrames(0);
    runFrames(1500);

    expect(visible('.hold-ring')).toBe(true);
    runFrames(1500);
    expect(visible('.exit-confirm')).toBe(true);
  });

  it('opens the parent menu and unlocks when Enter confirms', async () => {
    await start();
    reachConfirm();
    clock += 600;

    key('keydown', 'Enter');
    await flush();

    expect(visible('.parent-menu')).toBe(true);
    expect(lockEnv.lock.exit).toHaveBeenCalled();
    expect(key('keydown', 'Tab').defaultPrevented).toBe(false);
  });

  it('opens the parent menu when the confirm button is pressed', async () => {
    await start();
    reachConfirm();
    clock += 600;

    $<HTMLButtonElement>('.exit-confirm button').click();

    expect(visible('.parent-menu')).toBe(true);
  });

  it('ignores Enter and taps in the first half second (a child mashing keys)', async () => {
    await start();
    reachConfirm();

    key('keydown', 'Enter');
    $<HTMLButtonElement>('.exit-confirm button').click();

    expect(visible('.parent-menu')).toBe(false);
  });

  it('ignores a held, auto-repeating Enter', async () => {
    await start();
    reachConfirm();
    clock += 600;

    key('keydown', 'Enter', { repeat: true });

    expect(visible('.parent-menu')).toBe(false);
  });

  it('accepts only the button, not Enter, after a corner hold', async () => {
    await start();
    window.dispatchEvent(
      new MouseEvent('pointerdown', { clientX: window.innerWidth - 5, clientY: 5, bubbles: true }),
    );
    runFrames(0);
    runFrames(3000);
    expect(visible('.exit-confirm')).toBe(true);
    clock += 600;

    key('keydown', 'Enter');
    expect(visible('.parent-menu')).toBe(false);

    $<HTMLButtonElement>('.exit-confirm button').click();
    expect(visible('.parent-menu')).toBe(true);
  });

  it('lets the frame loop rest while nothing is being held', async () => {
    await start();
    runFrames(16);

    expect(frames).toHaveLength(0);
    holdExitChord();
    expect(frames).toHaveLength(1);
  });

  it('goes back to play when nobody confirms within 5 seconds', async () => {
    await start();
    reachConfirm();

    runFrames(5000);

    expect(visible('.exit-confirm')).toBe(false);
    expect(visible('.parent-menu')).toBe(false);
  });

  it('pauses when fullscreen is lost and resumes with a tap', async () => {
    await start();

    lockEnv.loseFullscreen();
    expect(visible('.pause-overlay')).toBe(true);
    key('keydown', 'KeyR');
    expect(root.querySelector('.sprite')).toBeNull();

    clock += 600;
    $<HTMLButtonElement>('.pause-overlay').click();
    await flush();
    expect(visible('.pause-overlay')).toBe(false);
    expect(lockEnv.lock.enter).toHaveBeenCalledTimes(2);
  });

  it('ignores a tap that lands right as the pause appears', async () => {
    await start();
    lockEnv.loseFullscreen();

    $<HTMLButtonElement>('.pause-overlay').click();
    await flush();

    expect(visible('.pause-overlay')).toBe(true);
  });

  it('pauses when the browser refuses fullscreen', async () => {
    lockEnv.lock.enter.mockResolvedValueOnce({ ...LOCKED, fullscreen: 'failed' });

    await start();

    expect(visible('.pause-overlay')).toBe(true);
  });

  it('goes back to choosing a game after leaving play, unlocked', async () => {
    await start();
    reachConfirm();
    clock += 600;
    $<HTMLButtonElement>('.exit-confirm button').click();

    $<HTMLButtonElement>('.parent-menu__choose').click();

    expect(visible('.parent-menu')).toBe(false);
    expect(visible('.home-screen')).toBe(true);
    expect(document.activeElement).toBe($('.home-screen .choice-screen__title'));
    expect(key('keydown', 'KeyR').defaultPrevented).toBe(false);
    expect(root.querySelector('.sprite')).toBeNull();
    await start();
    expect(visible('.home-screen')).toBe(false);
    expect(lockEnv.lock.enter).toHaveBeenCalledTimes(2);
  });

  it('plays the same game again from the parent menu', async () => {
    await start();
    reachConfirm();
    clock += 600;
    $<HTMLButtonElement>('.exit-confirm button').click();

    $<HTMLButtonElement>('.parent-menu__play').click();
    await flush();
    key('keydown', 'KeyR');

    expect($('.sprite__char').textContent).toBe('ㄱ');
  });

  it('applies settings from the parent menu when play starts', async () => {
    $<HTMLButtonElement>('.home-screen__menu').click();
    const latin = $<HTMLInputElement>('input[name="mode"][value="number-latin"]');
    latin.checked = true;
    latin.dispatchEvent(new Event('change', { bubbles: true }));

    $<HTMLButtonElement>('.parent-menu__choose').click();
    await start();
    key('keydown', 'KeyR');

    expect($('.sprite__char').textContent).toBe('R');
  });

  it('silences speech as soon as reading aloud is turned off', () => {
    $<HTMLButtonElement>('.home-screen__menu').click();
    const speech = $<HTMLInputElement>('input[name="speechOn"]');

    speech.checked = false;
    speech.dispatchEvent(new Event('change', { bubbles: true }));

    expect(feedback.silence).toHaveBeenCalled();
  });

  describe('word cards', () => {
    const word = () => $('[data-place="current"] .word-card__word').textContent;
    const pointer = (type: string, target: Element, x: number) =>
      target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: 300, bubbles: true }));
    const leaveToMenu = () => {
      reachConfirm();
      clock += 600;
      $<HTMLButtonElement>('.exit-confirm button').click();
    };
    const startCards = async () => {
      $<HTMLButtonElement>('[data-game="cards"]').click();
      $<HTMLButtonElement>('[data-choice="vehicle"]').click();
      await flush();
    };

    beforeEach(() => {
      const fixed = $<HTMLInputElement>('input[name="cardOrder"][value="fixed"]');
      fixed.checked = true;
      fixed.dispatchEvent(new Event('change', { bubbles: true }));
    });

    it('asks for a category first, without locking the screen yet', () => {
      $<HTMLButtonElement>('[data-game="cards"]').click();

      expect(visible('.home-screen')).toBe(false);
      expect(visible('.category-screen')).toBe(true);
      expect(document.activeElement).toBe($('.category-screen .choice-screen__title'));
      expect(lockEnv.lock.enter).not.toHaveBeenCalled();
      expect(key('keydown', 'Tab').defaultPrevented).toBe(false);
    });

    it('asks for fullscreen right inside the tap on a category', () => {
      $<HTMLButtonElement>('[data-game="cards"]').click();
      $<HTMLButtonElement>('[data-choice="vehicle"]').click();

      expect(lockEnv.lock.enter).toHaveBeenCalledTimes(1);
    });

    it('flips the cards with keys and swipes', async () => {
      await startCards();
      expect(visible('.category-screen')).toBe(false);
      expect(word()).toBe('자동차');

      clock += READING_LIMIT_MS;
      key('keydown', 'ArrowRight');
      expect(word()).toBe('버스');

      clock += READING_LIMIT_MS;
      pointer('pointerdown', $('[data-place="current"]'), 600);
      pointer('pointermove', $('[data-place="current"]'), 500);
      expect($('[data-place="current"]').classList).toContain('is-held');
      pointer('pointerup', $('[data-place="current"]'), 400);
      expect(word()).toBe('택시');
      expect(feedback.card).toHaveBeenLastCalledWith('택시');
    });

    it('drops a swipe the system cancelled', async () => {
      await startCards();
      clock += READING_LIMIT_MS;

      pointer('pointerdown', $('[data-place="current"]'), 600);
      pointer('pointercancel', $('[data-place="current"]'), 500);
      pointer('pointerup', $('[data-place="current"]'), 400);

      expect(word()).toBe('자동차');
    });

    it('keeps the card while paused and does not flip it', async () => {
      await startCards();
      clock += READING_LIMIT_MS;
      key('keydown', 'ArrowRight');
      pointer('pointerdown', $('[data-place="current"]'), 600);

      lockEnv.loseFullscreen();
      clock += READING_LIMIT_MS;
      pointer('pointerup', $('[data-place="current"]'), 400);
      key('keydown', 'ArrowRight');
      $<HTMLButtonElement>('.pause-overlay').click();
      await flush();

      expect(word()).toBe('버스');
    });

    it('starts the same category over from the parent menu', async () => {
      await startCards();
      clock += READING_LIMIT_MS;
      key('keydown', 'ArrowRight');
      leaveToMenu();

      $<HTMLButtonElement>('.parent-menu__play').click();
      await flush();

      expect(word()).toBe('자동차');
      expect(root.querySelectorAll('.cards')).toHaveLength(1);
    });

    it('switches to the other game, leaving nothing of the cards behind', async () => {
      await startCards();
      leaveToMenu();
      $<HTMLButtonElement>('.parent-menu__choose').click();
      expect(root.querySelector('.cards')).toBeNull();

      await start();
      key('keydown', 'KeyR');

      expect($('.sprite__char').textContent).toBe('ㄱ');
    });

    describe('other cards button', () => {
      const changeCards = () => {
        const button = $('.cards__change');
        clock += READING_LIMIT_MS;
        pointer('pointerdown', button, 40);
        pointer('pointerup', button, 40);
      };
      const choose = (choice: string) => $<HTMLButtonElement>(`[data-choice="${choice}"]`).click();

      it('switches to another category without leaving fullscreen', async () => {
        await startCards();
        changeCards();
        expect(visible('.category-screen')).toBe(true);
        expect(visible('.category-screen__back')).toBe(false);
        expect(lockEnv.lock.exit).not.toHaveBeenCalled();
        expect(key('keydown', 'F5').defaultPrevented).toBe(true);

        clock += 600;
        choose('food');
        await flush();

        expect(visible('.category-screen')).toBe(false);
        expect(word()).toBe('사과');
      });

      it('ignores the same tap landing on a category', async () => {
        await startCards();
        changeCards();

        choose('food');

        expect(visible('.category-screen')).toBe(true);
      });

      it('can still be left with the exit hold', async () => {
        await startCards();
        changeCards();

        reachConfirm();

        expect(visible('.exit-confirm')).toBe(true);
        expect(visible('.category-screen')).toBe(true);
        clock += 5000;
        runFrames(clock);
        expect(visible('.exit-confirm')).toBe(false);
        expect(visible('.category-screen')).toBe(true);
      });

      it('asks for fullscreen again when it was lost while choosing', async () => {
        await startCards();
        changeCards();
        lockEnv.loseFullscreen();
        expect(visible('.category-screen')).toBe(true);
        expect(visible('.category-screen__back')).toBe(false);

        clock += 600;
        choose('food');

        expect(lockEnv.lock.enter).toHaveBeenCalledTimes(2);
        expect(word()).toBe('사과');
      });
    });

    it('goes back from the categories to the games', () => {
      $<HTMLButtonElement>('[data-game="cards"]').click();

      $<HTMLButtonElement>('.category-screen__back').click();

      expect(visible('.home-screen')).toBe(true);
      expect(visible('.category-screen')).toBe(false);
    });

    it('keeps the game out of reach of the keyboard while it is covered', async () => {
      await startCards();
      expect($('.game-slot').hasAttribute('inert')).toBe(false);

      leaveToMenu();

      expect($('.game-slot').hasAttribute('inert')).toBe(true);
    });
  });

  describe('play time', () => {
    const MINUTE = 60_000;
    const pass = async (ms: number) => {
      clock += ms;
      await vi.advanceTimersByTimeAsync(ms);
    };
    const play = async () => {
      $<HTMLButtonElement>('[data-game="cards"]').click();
      $<HTMLButtonElement>('[data-choice="food"]').click();
      await vi.advanceTimersByTimeAsync(0);
    };
    const choose = (minutes: number) => {
      const input = $<HTMLInputElement>(`input[name="playMinutes"][value="${minutes}"]`);
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('ends play after 10 minutes and lets the screen go dark', async () => {
      await play();
      await pass(10 * MINUTE - 1);
      expect(visible('.time-up')).toBe(false);
      await pass(1);

      expect(visible('.time-up')).toBe(true);
      expect(root.querySelector('.cards')).toBeNull();
      expect(feedback.silence).toHaveBeenCalled();
      expect(lockEnv.lock.allowSleep).toHaveBeenCalled();
      expect(key('keydown', 'F5').defaultPrevented).toBe(true);
    });

    it('uses the time the parent chose', async () => {
      choose(5);
      await play();

      await pass(5 * MINUTE);

      expect(visible('.time-up')).toBe(true);
    });

    it('keeps counting when the child switches to other cards', async () => {
      await play();
      await pass(6 * MINUTE);
      const change = $('.cards__change');
      ['pointerdown', 'pointerup'].forEach((type) =>
        change.dispatchEvent(new MouseEvent(type, { clientX: 40, clientY: 40, bubbles: true })),
      );
      await pass(MINUTE);
      $<HTMLButtonElement>('[data-choice="animal"]').click();
      expect(visible('.category-screen')).toBe(false);
      await pass(3 * MINUTE);

      expect(visible('.time-up')).toBe(true);
    });

    it('does not count the time while paused', async () => {
      await play();
      await pass(9 * MINUTE);
      lockEnv.loseFullscreen();
      await pass(30 * MINUTE);
      expect(visible('.time-up')).toBe(false);

      $<HTMLButtonElement>('.pause-overlay').click();
      await pass(MINUTE);

      expect(visible('.time-up')).toBe(true);
    });

    it('gives the full time again only after the parent has left the end screen', async () => {
      await play();
      await pass(10 * MINUTE);
      reachConfirm();
      expect(visible('.time-up')).toBe(true);
      clock += 600;
      $<HTMLButtonElement>('.exit-confirm button').click();
      expect(visible('.time-up')).toBe(false);

      $<HTMLButtonElement>('.parent-menu__play').click();
      await pass(9 * MINUTE);

      expect(visible('.time-up')).toBe(false);
      expect(root.querySelector('.cards')).not.toBeNull();
    });

    it('stops counting on the parent menu and after cleanup', async () => {
      await play();
      reachConfirm();
      clock += 600;
      $<HTMLButtonElement>('.exit-confirm button').click();

      await pass(20 * MINUTE);

      expect(visible('.parent-menu')).toBe(true);
      expect(visible('.time-up')).toBe(false);
      $<HTMLButtonElement>('.parent-menu__play').click();
      cleanup();
      cleanup = () => undefined;
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it('forgets held keys when the window loses focus', async () => {
    await start();
    holdExitChord();
    runFrames(0);

    window.dispatchEvent(new Event('blur'));
    runFrames(3000);

    expect(visible('.exit-confirm')).toBe(false);
  });

  it('releases everything on cleanup', async () => {
    await start();

    cleanup();
    key('keydown', 'KeyR');

    expect(root.querySelector('.sprite')).toBeNull();
    expect(feedback.dispose).toHaveBeenCalled();
    expect(lockEnv.lock.dispose).toHaveBeenCalled();
    cleanup = () => undefined;
  });
});
