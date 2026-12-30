import type { Point } from '../../input/holdDetector';

/** 카드 조작 규칙 (순수 함수): 키·손짓 → 다음 / 이전 / 뒤집기 / 다시 듣기, 연타 제한. */
/** turn: 그림 면과 큰 낱말 면을 바꾼다. repeat: 낱말 다시 듣기. */
export type CardAction = 'next' | 'previous' | 'turn' | 'repeat';
export type Gesture = 'next' | 'previous' | 'turn' | 'tap';

/** 넘기거나 뒤집은 뒤 이 시간 동안은 다시 바꾸지 않는다: 마구 눌러도 카드마다 볼 시간이 생긴다. */
export const FLIP_INTERVAL_MS = 700;
/** 이만큼 움직이면 밀기로 본다. 더 짧으면 손가락이 흔들린 탭이다. */
export const SWIPE_MIN_PX = 48;

const KEY_ACTIONS: Readonly<Record<string, CardAction>> = {
  ArrowRight: 'next',
  Space: 'next',
  Enter: 'next',
  NumpadEnter: 'next',
  ArrowLeft: 'previous',
  Backspace: 'previous',
  ArrowUp: 'turn',
  ArrowDown: 'turn',
};
const CHARACTER_KEY = /^(Key[A-Z]|Digit\d|Numpad\d)$/;

export type CardKey = Pick<KeyboardEvent, 'code' | 'repeat' | 'ctrlKey' | 'altKey' | 'metaKey'>;

/** 꾹 누른 키의 자동 반복과 단축키(나가기 Ctrl+Alt+P 포함)는 무시한다. */
export function cardActionForKey(key: CardKey): CardAction | null {
  if (key.repeat || key.ctrlKey || key.altKey || key.metaKey) {
    return null;
  }
  return KEY_ACTIONS[key.code] ?? (CHARACTER_KEY.test(key.code) ? 'next' : null);
}

/** 누른 자리와 뗀 자리로 손짓을 정한다. 옆으로 밀면 넘기기, 위아래로 밀면 뒤집기. */
export function gestureBetween(from: Point, to: Point): Gesture | null {
  const dx = to.x - from.x;
  const across = Math.abs(dx);
  const along = Math.abs(to.y - from.y);
  if (Math.max(across, along) < SWIPE_MIN_PX) {
    return 'tap';
  }
  if (across === along) {
    return null;
  }
  if (along > across) {
    return 'turn';
  }
  return dx < 0 ? 'next' : 'previous';
}

export function canFlip(shownAt: number, now: number): boolean {
  return now - shownAt >= FLIP_INTERVAL_MS;
}
