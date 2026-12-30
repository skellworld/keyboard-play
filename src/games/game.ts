import type { Feedback } from '../audio/feedback';
import type { Point, Size } from '../input/holdDetector';
import type { Settings } from '../settings/settingsStore';

/** 껍데기(mountApp)가 놀이에 빌려주는 것. 소리는 껍데기가 정리하므로 놀이가 dispose하지 않는다. */
export interface GameContext {
  readonly feedback: Feedback;
  readonly getSettings: () => Settings;
  /** performance.now()와 같은 시계 */
  readonly now: () => number;
  readonly random: () => number;
  readonly viewport: () => Size;
}

/** 화면을 누르거나 뗀 손가락·마우스 */
export interface GamePointer extends Point {
  readonly id: number;
  /** 누른 자리의 요소 (놀이의 버튼을 눌렀는지 알아볼 때) */
  readonly target: EventTarget | null;
}

/**
 * 놀이 하나. 잠금·나가기·일시정지는 껍데기가 맡고, 놀이는 입력에만 반응한다.
 * 껍데기는 놀이 중일 때만 입력을 넘기고, 놀이를 시작할 때마다 새로 만든다.
 */
export interface Game {
  /** 화면 전체를 덮는 놀이판 */
  readonly element: HTMLElement;
  handleKeyDown(event: KeyboardEvent): void;
  handlePointerDown(pointer: GamePointer): void;
  /** 누르지 않고 지나가는 마우스도 온다. */
  handlePointerMove(pointer: GamePointer): void;
  handlePointerUp(pointer: GamePointer): void;
  /** 하던 손짓을 잊는다: 터치 하나가 취소되면 그 id만, 놀이가 멈추면(id 없음) 전부. */
  suspend(pointerId?: number): void;
  destroy(): void;
}
