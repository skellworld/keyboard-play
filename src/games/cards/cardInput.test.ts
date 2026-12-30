import { describe, expect, it } from 'vitest';
import {
  DRAG_START_PX,
  FLIP_INTERVAL_MS,
  PAUSE_AFTER_WORD_MS,
  READING_LIMIT_MS,
  canFlip,
  canMoveOn,
  cardActionForKey,
  dragAxis,
  gestureBetween,
} from './cardInput';

const press = (code: string, init: Partial<KeyboardEventInit> = {}) =>
  cardActionForKey(new KeyboardEvent('keydown', { code, ...init }));

describe('cardActionForKey', () => {
  it.each(['ArrowRight', 'Space', 'Enter', 'NumpadEnter', 'KeyA', 'Digit7', 'Numpad3'])(
    '%s goes to the next card',
    (code) => {
      expect(press(code)).toBe('next');
    },
  );

  it.each(['ArrowLeft', 'Backspace'])('%s goes to the previous card', (code) => {
    expect(press(code)).toBe('previous');
  });

  it.each(['ArrowUp', 'ArrowDown'])('%s turns the card over', (code) => {
    expect(press(code)).toBe('turn');
  });

  it.each(['ShiftLeft', 'ControlLeft', 'Escape', 'Tab', 'F5', 'NumLock', 'NumpadAdd', ''])(
    'ignores %j',
    (code) => {
      expect(press(code)).toBeNull();
    },
  );

  it('ignores a held key that repeats by itself', () => {
    expect(press('ArrowRight', { repeat: true })).toBeNull();
  });

  it('ignores the parent exit chord and other shortcuts', () => {
    expect(press('KeyP', { ctrlKey: true, altKey: true })).toBeNull();
    expect(press('KeyR', { ctrlKey: true })).toBeNull();
    expect(press('KeyD', { metaKey: true })).toBeNull();
  });
});

describe('gestureBetween', () => {
  const from = { x: 400, y: 300 };

  it('reads a swipe to the left as next and to the right as previous', () => {
    expect(gestureBetween(from, { x: 300, y: 310 })).toBe('next');
    expect(gestureBetween(from, { x: 500, y: 290 })).toBe('previous');
  });

  it('reads a small, wobbly press as a tap', () => {
    expect(gestureBetween(from, { x: 418, y: 285 })).toBe('tap');
  });

  it('reads a swipe up or down as turning the card over', () => {
    expect(gestureBetween(from, { x: 410, y: 200 })).toBe('turn');
    expect(gestureBetween(from, { x: 340, y: 420 })).toBe('turn');
  });

  it('ignores an exactly diagonal swipe, which could mean either', () => {
    expect(gestureBetween(from, { x: 500, y: 400 })).toBeNull();
  });

  it('keeps to the direction the card was already being dragged in', () => {
    expect(gestureBetween(from, { x: 340, y: 420 }, 'across')).toBe('next');
    expect(gestureBetween(from, { x: 500, y: 240 }, 'along')).toBe('turn');
  });

  it('does nothing when a dragged card is brought back before letting go', () => {
    expect(gestureBetween(from, { x: 410, y: 400 }, 'across')).toBeNull();
  });
});

describe('dragAxis', () => {
  const from = { x: 400, y: 300 };

  it('starts a drag only after the finger has clearly moved', () => {
    expect(dragAxis(from, { x: 400 + DRAG_START_PX - 1, y: 300 })).toBeNull();
    expect(dragAxis(from, { x: 400 + DRAG_START_PX, y: 303 })).toBe('across');
    expect(dragAxis(from, { x: 404, y: 280 })).toBe('along');
  });

  it('waits while the direction is exactly diagonal', () => {
    expect(dragAxis(from, { x: 420, y: 320 })).toBeNull();
  });
});

describe('canMoveOn', () => {
  it('waits one second after the word has ended', () => {
    const reading = { startedAt: 1000, endedAt: 1800 };

    expect(canMoveOn(reading, 1800 + PAUSE_AFTER_WORD_MS - 1)).toBe(false);
    expect(canMoveOn(reading, 1800 + PAUSE_AFTER_WORD_MS)).toBe(true);
  });

  it('gives up waiting when the end of the word is never reported', () => {
    const reading = { startedAt: 1000, endedAt: null };

    expect(canMoveOn(reading, 1000 + READING_LIMIT_MS - 1)).toBe(false);
    expect(canMoveOn(reading, 1000 + READING_LIMIT_MS)).toBe(true);
  });
});

describe('canFlip', () => {
  it('waits until the card has been visible long enough', () => {
    expect(canFlip(1000, 1000 + FLIP_INTERVAL_MS - 1)).toBe(false);
    expect(canFlip(1000, 1000 + FLIP_INTERVAL_MS)).toBe(true);
  });
});
