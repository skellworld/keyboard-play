import type { Point } from '../../input/holdDetector';

/** 카드 조작 규칙 (순수 함수): 키·손짓 → 다음 / 이전 / 뒤집기 / 다시 듣기, 연타 제한. */
/** turn: 그림 면과 큰 낱말 면을 바꾼다. repeat: 낱말 다시 듣기. again: 다 본 뒤 한 번 더. */
export type CardAction = 'next' | 'previous' | 'turn' | 'repeat' | 'change' | 'again';
export type Gesture = 'next' | 'previous' | 'turn' | 'tap';
/** across: 옆으로 (넘기기), along: 위아래로 (뒤집기) */
export type DragAxis = 'across' | 'along';

/** 넘기거나 뒤집은 뒤 이 시간 동안은 다시 뒤집지 않는다. */
export const FLIP_INTERVAL_MS = 700;
/** 낱말을 다 읽은 뒤 이만큼 지나야 다른 카드로 넘어간다: 마구 눌러도 낱말을 듣고 볼 시간이 생긴다. */
export const PAUSE_AFTER_WORD_MS = 1000;
/** 다 읽었다는 알림이 안 오는 기기에서도 이만큼 지나면 넘길 수 있다. */
export const READING_LIMIT_MS = 4000;
/** 이만큼 움직이면 밀기로 본다. 더 짧으면 손가락이 흔들린 탭이다. */
export const SWIPE_MIN_PX = 48;
/** 이만큼 움직이면 카드가 손가락을 따라오기 시작한다. */
export const DRAG_START_PX = 10;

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

function mainAxis(from: Point, to: Point): DragAxis | null {
  const across = Math.abs(to.x - from.x);
  const along = Math.abs(to.y - from.y);
  if (across === along) {
    return null;
  }
  return across > along ? 'across' : 'along';
}

const farthest = (from: Point, to: Point): number =>
  Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));

/** 카드를 어느 쪽으로 끌기 시작했는지. 아직 모르면 null. */
export function dragAxis(from: Point, to: Point): DragAxis | null {
  return farthest(from, to) < DRAG_START_PX ? null : mainAxis(from, to);
}

/**
 * 누른 자리와 뗀 자리로 손짓을 정한다. 옆으로 밀면 넘기기, 위아래로 밀면 뒤집기.
 * 이미 끌던 방향(axis)이 있으면 그 방향으로만 본다: 화면에서 움직이던 대로 끝난다.
 */
export function gestureBetween(
  from: Point,
  to: Point,
  axis: DragAxis | null = mainAxis(from, to),
): Gesture | null {
  if (farthest(from, to) < SWIPE_MIN_PX) {
    return 'tap';
  }
  const moved = axis === 'across' ? to.x - from.x : to.y - from.y;
  if (axis === null || Math.abs(moved) < SWIPE_MIN_PX) {
    return null;
  }
  if (axis === 'along') {
    return 'turn';
  }
  return moved < 0 ? 'next' : 'previous';
}

export function canFlip(shownAt: number, now: number): boolean {
  return now - shownAt >= FLIP_INTERVAL_MS;
}

/** 낱말 읽기. 아직 읽는 중이면 endedAt이 null이다. */
export interface Reading {
  readonly startedAt: number;
  readonly endedAt: number | null;
}

/** 다른 카드로 넘어가도 되는지: 낱말을 다 듣고 잠깐 지났는지 */
export function canMoveOn({ startedAt, endedAt }: Reading, now: number): boolean {
  return endedAt === null
    ? now - startedAt >= READING_LIMIT_MS
    : now - endedAt >= PAUSE_AFTER_WORD_MS;
}
