import { el } from '../../ui/dom';
import { cardPhotoUrl, FINISH_TEXT, type WordCard } from './cardData';
import { actionButton } from './cardFace';
import type { CardAction } from './cardInput';
import { createCardStage, type CardStage, type Scene } from './cardStage';

export interface CardView extends Omit<CardStage, 'clear'> {
  readonly element: HTMLElement;
  destroy(): void;
}

/** 누른 자리의 버튼·카드가 하는 일. 빈 곳이거나 꺼진 버튼이면 null. */
export function actionAt(target: EventTarget | null): CardAction | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const owner = target.closest<HTMLButtonElement>('[data-card-action]');
  return !owner || owner.disabled ? null : (owner.dataset.cardAction as CardAction);
}

/** 곧 보여 줄 카드의 사진을 미리 받아 둔다. 실패해도 카드를 보여 줄 때 다시 받는다. */
export function preloadPhoto(card: WordCard): void {
  if (card.numeral === null) {
    new Image().src = cardPhotoUrl(card.id);
  }
}

/** 카드들과 앞뒤 버튼을 그린다. 무엇을 보여 줄지는 cardsGame이 정한다. */
export function createCardView(): CardView {
  const element = el('section', 'cards');
  element.setAttribute('aria-label', '낱말 카드');
  const previous = actionButton('cards__arrow cards__previous', 'previous', '이전 카드');
  const next = actionButton('cards__arrow cards__next', 'next', '다음 카드');
  const change = actionButton('cards__change', 'change', '다른 카드 보기');
  change.append(el('span', 'cards__change-text', '다른 카드'));
  const frame = el('div', 'cards__frame');
  const stage = createCardStage(frame);
  // 읽어주기를 꺼도 화면 읽기 프로그램은 새 낱말을 알려 준다.
  const announcer = el('span', 'visually-hidden');
  announcer.setAttribute('aria-live', 'polite');
  element.append(previous, frame, next, change, announcer);

  return {
    element,
    show(scene: Scene, face, direction) {
      previous.disabled = !scene.previous;
      next.disabled = !scene.next;
      announcer.textContent = scene.current.card?.word ?? FINISH_TEXT;
      stage.show(scene, face, direction);
    },
    turnOver: (face) => stage.turnOver(face),
    hold: (axis, moved) => stage.hold(axis, moved),
    letGo: () => stage.letGo(),
    destroy() {
      stage.clear();
      element.replaceChildren();
    },
  };
}
