import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPlayTimer } from './playTimer';

describe('createPlayTimer', () => {
  let clock = 0;
  const pass = (ms: number) => {
    clock += ms;
    vi.advanceTimersByTime(ms);
  };
  const setup = () => {
    const onTimeUp = vi.fn();
    return { onTimeUp, timer: createPlayTimer(() => clock, onTimeUp) };
  };

  beforeEach(() => {
    clock = 0;
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('tells once when the time is up', () => {
    const { timer, onTimeUp } = setup();
    timer.start(1000);

    pass(999);
    expect(onTimeUp).not.toHaveBeenCalled();
    pass(1);
    pass(5000);
    timer.resume();
    pass(5000);

    expect(onTimeUp).toHaveBeenCalledTimes(1);
  });

  it('does not count the time while paused', () => {
    const { timer, onTimeUp } = setup();
    timer.start(1000);
    pass(600);
    timer.pause();
    timer.pause();
    pass(10_000);

    timer.resume();
    timer.resume();
    pass(399);
    expect(onTimeUp).not.toHaveBeenCalled();
    pass(1);

    expect(onTimeUp).toHaveBeenCalledTimes(1);
  });

  it('starts over with the full time, and forgets it when stopped', () => {
    const { timer, onTimeUp } = setup();
    timer.start(1000);
    pass(900);
    timer.start(1000);
    pass(900);
    expect(onTimeUp).not.toHaveBeenCalled();

    timer.stop();
    timer.resume();
    pass(5000);

    expect(onTimeUp).not.toHaveBeenCalled();
  });
});
