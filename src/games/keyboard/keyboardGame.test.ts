import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../settings/settingsStore';
import type { Game } from '../game';
import { createKeyboardGame } from './keyboardGame';

function setup() {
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
  const game = createKeyboardGame({
    feedback,
    getSettings: () => DEFAULT_SETTINGS,
    now: () => 0,
    random: () => 0.5,
    viewport: () => ({ width: 1000, height: 800 }),
  });
  return { game, feedback };
}

describe('createKeyboardGame', () => {
  let game: Game | undefined;

  afterEach(() => {
    game?.destroy();
    game = undefined;
  });

  it('shows the letter and reads it when a key is pressed', () => {
    const env = setup();
    game = env.game;

    game.handleKeyDown(new KeyboardEvent('keydown', { code: 'KeyR' }));

    expect(game.element.querySelector('.sprite__char')?.textContent).toBe('ㄱ');
    expect(env.feedback.glyph).toHaveBeenCalledTimes(1);
  });

  it('shows a burst where the screen is touched', () => {
    const env = setup();
    game = env.game;

    game.handlePointerDown({ id: 1, x: 300, y: 400, target: null });

    const burst = game.element.querySelector<HTMLElement>('.sprite--burst');
    expect(burst?.style.left).toBe('300px');
    expect(burst?.style.top).toBe('400px');
    expect(env.feedback.burst).toHaveBeenCalledTimes(1);
  });

  it('clears the screen when destroyed but leaves the shared sound to the app', () => {
    const env = setup();
    env.game.handleKeyDown(new KeyboardEvent('keydown', { code: 'KeyR' }));

    env.game.destroy();

    expect(env.game.element.childElementCount).toBe(0);
    expect(env.feedback.dispose).not.toHaveBeenCalled();
  });
});
