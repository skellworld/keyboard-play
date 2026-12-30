import { describe, expect, it } from 'vitest';
import {
  acceptsPlayInput,
  CONFIRM_EXIT_MS,
  INITIAL_APP_STATE,
  isLocked,
  reduceApp,
  type AppEvent,
  type AppState,
} from './appState';

function run(events: readonly AppEvent[], from: AppState = INITIAL_APP_STATE): AppState {
  return events.reduce(reduceApp, from);
}

describe('reduceApp', () => {
  it('starts on the home screen', () => {
    expect(INITIAL_APP_STATE).toEqual({ screen: 'home' });
  });

  it('goes from home to playing', () => {
    expect(run([{ type: 'START' }])).toEqual({ screen: 'playing' });
  });

  it('goes through the category choice to the word cards, and back', () => {
    const choosing = run([{ type: 'CHOOSE_CARDS' }]);

    expect(choosing).toEqual({ screen: 'category', duringPlay: false });
    expect(reduceApp(choosing, { type: 'START' })).toEqual({ screen: 'playing' });
    expect(reduceApp(choosing, { type: 'CHOOSE_GAME' })).toEqual({ screen: 'home' });
  });

  describe('when the play time is up', () => {
    const timeUp = run([{ type: 'START' }, { type: 'TIME_UP' }]);

    it('ends play, also while choosing other cards, and stays locked', () => {
      expect(timeUp).toEqual({ screen: 'timeUp' });
      expect(run([{ type: 'START' }, { type: 'CHANGE_CARDS' }, { type: 'TIME_UP' }])).toEqual(
        timeUp,
      );
      expect(isLocked(timeUp)).toBe(true);
      expect(acceptsPlayInput(timeUp)).toBe(false);
    });

    it.each(['START', 'RESUME', 'CHOOSE_GAME', 'CHANGE_CARDS', 'FULLSCREEN_LOST'] as const)(
      'does not let a child play on with %s',
      (type) => {
        expect(reduceApp(timeUp, { type })).toBe(timeUp);
      },
    );

    it('is left only by the parent exit, after which play can start again', () => {
      const confirming = reduceApp(timeUp, { type: 'EXIT_HOLD_COMPLETED', now: 0 });
      expect(reduceApp(confirming, { type: 'TICK', now: CONFIRM_EXIT_MS })).toEqual(timeUp);

      const menu = reduceApp(confirming, { type: 'EXIT_CONFIRMED', now: 1 });

      expect(menu.screen).toBe('parentMenu');
      expect(reduceApp(menu, { type: 'START' }).screen).toBe('playing');
    });

    it('means nothing when nobody is playing', () => {
      expect(run([{ type: 'TIME_UP' }])).toEqual({ screen: 'home' });
      const paused = run([{ type: 'START' }, { type: 'FULLSCREEN_LOST' }]);
      expect(reduceApp(paused, { type: 'TIME_UP' })).toBe(paused);
    });
  });

  describe('changing cards during play', () => {
    const choosing = run([{ type: 'CHOOSE_CARDS' }, { type: 'START' }, { type: 'CHANGE_CARDS' }]);

    it('opens the category choice without ending the locked play', () => {
      expect(choosing).toEqual({ screen: 'category', duringPlay: true });
      expect(isLocked(choosing)).toBe(true);
      expect(isLocked({ screen: 'category', duringPlay: false })).toBe(false);
      expect(reduceApp(choosing, { type: 'START' })).toEqual({ screen: 'playing' });
    });

    it('does not let a child leave to the game choice', () => {
      expect(reduceApp(choosing, { type: 'CHOOSE_GAME' })).toBe(choosing);
    });

    it('still exits with the corner hold, and comes back when nobody confirms', () => {
      const confirming = reduceApp(choosing, { type: 'EXIT_HOLD_COMPLETED', now: 0 });

      expect(confirming.screen).toBe('confirmExit');
      expect(reduceApp(confirming, { type: 'EXIT_CONFIRMED', now: 1 }).screen).toBe('parentMenu');
      expect(reduceApp(confirming, { type: 'TICK', now: CONFIRM_EXIT_MS })).toEqual(choosing);
    });

    it('stays locked when fullscreen is lost: the next choice asks for it again', () => {
      const confirming = reduceApp(choosing, { type: 'EXIT_HOLD_COMPLETED', now: 0 });

      expect(reduceApp(choosing, { type: 'FULLSCREEN_LOST' })).toBe(choosing);
      expect(reduceApp(confirming, { type: 'FULLSCREEN_LOST' })).toBe(confirming);
    });
  });

  it('pauses when fullscreen is lost while playing', () => {
    expect(run([{ type: 'START' }, { type: 'FULLSCREEN_LOST' }])).toEqual({ screen: 'paused' });
  });

  it('resumes from paused to playing', () => {
    expect(run([{ type: 'START' }, { type: 'FULLSCREEN_LOST' }, { type: 'RESUME' }])).toEqual({
      screen: 'playing',
    });
  });

  it('asks for exit confirmation when the exit hold completes while playing', () => {
    expect(run([{ type: 'START' }, { type: 'EXIT_HOLD_COMPLETED', now: 1000 }])).toEqual({
      screen: 'confirmExit',
      deadline: 1000 + CONFIRM_EXIT_MS,
      returnTo: 'playing',
    });
  });

  it('asks for exit confirmation from paused and returns there on timeout', () => {
    const state = run([
      { type: 'START' },
      { type: 'FULLSCREEN_LOST' },
      { type: 'EXIT_HOLD_COMPLETED', now: 0 },
      { type: 'TICK', now: CONFIRM_EXIT_MS },
    ]);

    expect(state).toEqual({ screen: 'paused' });
  });

  it('opens the parent menu when the exit is confirmed before the deadline', () => {
    expect(
      run([
        { type: 'START' },
        { type: 'EXIT_HOLD_COMPLETED', now: 0 },
        { type: 'EXIT_CONFIRMED', now: CONFIRM_EXIT_MS - 1 },
      ]),
    ).toEqual({ screen: 'parentMenu', canReplay: true });
  });

  it('refuses a confirmation that arrives at or after the deadline', () => {
    expect(
      run([
        { type: 'START' },
        { type: 'EXIT_HOLD_COMPLETED', now: 0 },
        { type: 'EXIT_CONFIRMED', now: CONFIRM_EXIT_MS },
      ]),
    ).toEqual({ screen: 'playing' });
  });

  it('does not extend the deadline when the exit hold completes again', () => {
    const confirming = run([{ type: 'START' }, { type: 'EXIT_HOLD_COMPLETED', now: 0 }]);

    expect(reduceApp(confirming, { type: 'EXIT_HOLD_COMPLETED', now: 4000 })).toBe(confirming);
  });

  it('ignores events it does not know', () => {
    const state: AppState = { screen: 'playing' };
    const unknown = { type: 'SOMETHING_ELSE' } as unknown as AppEvent;

    expect(reduceApp(state, unknown)).toBe(state);
  });

  it('stays on the confirmation until the deadline', () => {
    const confirming = run([{ type: 'START' }, { type: 'EXIT_HOLD_COMPLETED', now: 0 }]);

    expect(reduceApp(confirming, { type: 'TICK', now: CONFIRM_EXIT_MS - 1 })).toBe(confirming);
    expect(reduceApp(confirming, { type: 'TICK', now: CONFIRM_EXIT_MS })).toEqual({
      screen: 'playing',
    });
  });

  it('returns to paused instead of playing if fullscreen is lost during confirmation', () => {
    const state = run([
      { type: 'START' },
      { type: 'EXIT_HOLD_COMPLETED', now: 0 },
      { type: 'FULLSCREEN_LOST' },
      { type: 'TICK', now: CONFIRM_EXIT_MS },
    ]);

    expect(state).toEqual({ screen: 'paused' });
  });

  it('opens the parent menu from the home screen, with no game to play again', () => {
    expect(run([{ type: 'OPEN_MENU' }])).toEqual({ screen: 'parentMenu', canReplay: false });
  });

  it('goes back to choosing a game from the parent menu', () => {
    const afterPlay: AppState = { screen: 'parentMenu', canReplay: true };

    expect(reduceApp(afterPlay, { type: 'CHOOSE_GAME' })).toEqual({ screen: 'home' });
    expect(run([{ type: 'OPEN_MENU' }, { type: 'CHOOSE_GAME' }])).toEqual({ screen: 'home' });
  });

  it('opens the parent menu only from the home screen', () => {
    const playing: AppState = { screen: 'playing' };

    expect(reduceApp(playing, { type: 'OPEN_MENU' })).toBe(playing);
  });

  it('restarts play from the parent menu', () => {
    const state = run([
      { type: 'START' },
      { type: 'EXIT_HOLD_COMPLETED', now: 0 },
      { type: 'EXIT_CONFIRMED', now: 1 },
      { type: 'START' },
    ]);

    expect(state).toEqual({ screen: 'playing' });
  });

  it.each<[AppState, AppEvent]>([
    [{ screen: 'home' }, { type: 'RESUME' }],
    [{ screen: 'home' }, { type: 'EXIT_HOLD_COMPLETED', now: 0 }],
    [{ screen: 'home' }, { type: 'FULLSCREEN_LOST' }],
    [{ screen: 'playing' }, { type: 'START' }],
    [{ screen: 'playing' }, { type: 'EXIT_CONFIRMED', now: 0 }],
    [{ screen: 'paused' }, { type: 'FULLSCREEN_LOST' }],
    [{ screen: 'playing' }, { type: 'CHOOSE_GAME' }],
    [{ screen: 'playing' }, { type: 'CHOOSE_CARDS' }],
    [{ screen: 'paused' }, { type: 'CHANGE_CARDS' }],
    [
      { screen: 'category', duringPlay: false },
      { type: 'EXIT_HOLD_COMPLETED', now: 0 },
    ],
    [{ screen: 'category', duringPlay: false }, { type: 'OPEN_MENU' }],
    [{ screen: 'paused' }, { type: 'CHOOSE_GAME' }],
    [{ screen: 'parentMenu', canReplay: false }, { type: 'START' }],
    [{ screen: 'parentMenu', canReplay: true }, { type: 'FULLSCREEN_LOST' }],
    [
      { screen: 'parentMenu', canReplay: true },
      { type: 'TICK', now: 99999 },
    ],
  ])('ignores %o + %o', (state, event) => {
    expect(reduceApp(state, event)).toBe(state);
  });
});

describe('acceptsPlayInput', () => {
  it.each<[AppState, boolean]>([
    [{ screen: 'home' }, false],
    [{ screen: 'playing' }, true],
    [{ screen: 'paused' }, false],
    [{ screen: 'confirmExit', deadline: 0, returnTo: 'playing' }, false],
    [{ screen: 'parentMenu', canReplay: true }, false],
  ])('%o → %s', (state, expected) => {
    expect(acceptsPlayInput(state)).toBe(expected);
  });
});
