/** 놀이 시간 재기. 멈춰 있는 동안(일시정지, 나가기 확인)은 세지 않는다. */
export interface PlayTimer {
  /** 처음부터 이만큼 센다. */
  start(limitMs: number): void;
  pause(): void;
  resume(): void;
  /** 세던 것을 잊는다. */
  stop(): void;
}

export function createPlayTimer(now: () => number, onTimeUp: () => void): PlayTimer {
  let remainingMs: number | null = null;
  let running: {
    readonly since: number;
    readonly timer: ReturnType<typeof setTimeout>;
  } | null = null;

  function pause(): void {
    if (running && remainingMs !== null) {
      clearTimeout(running.timer);
      remainingMs = Math.max(0, remainingMs - (now() - running.since));
      running = null;
    }
  }

  function resume(): void {
    if (running || remainingMs === null) {
      return;
    }
    const timer = setTimeout(() => {
      running = null;
      remainingMs = null;
      onTimeUp();
    }, remainingMs);
    running = { since: now(), timer };
  }

  function stop(): void {
    pause();
    remainingMs = null;
  }

  return {
    start(limitMs) {
      stop();
      remainingMs = limitMs;
      resume();
    },
    pause,
    resume,
    stop,
  };
}
