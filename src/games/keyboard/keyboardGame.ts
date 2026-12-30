import type { Game, GameContext } from '../game';
import { createPlayController } from './playController';
import { createStage } from './stage';

/** 키보드 놀이: 누른 키의 글자와 터치한 자리의 별·하트를 놀이판에 띄운다. */
export function createKeyboardGame(context: GameContext): Game {
  const { feedback, getSettings, now, random, viewport } = context;
  const stage = createStage({ random, viewport });
  const controller = createPlayController({ stage, feedback, getSettings, now, viewport });

  return {
    element: stage.element,
    handleKeyDown: (event) => controller.handleKeyDown(event),
    handlePointerDown: (pointer) => controller.handlePointerDown(pointer),
    // 누르는 순간에 반응하므로 떼거나 멈출 때 할 일이 없다.
    handlePointerMove: () => undefined,
    handlePointerUp: () => undefined,
    suspend: () => undefined,
    destroy: () => stage.destroy(),
  };
}
