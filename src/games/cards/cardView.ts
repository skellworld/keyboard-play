import { el, photo } from '../../ui/dom';
import { cardPhotoUrl, FINISH_TEXT, type WordCard } from './cardData';
import type { CardAction } from './cardInput';

/** 카드가 나타나는 움직임: 다음은 오른쪽에서, 이전은 왼쪽에서, 뒤집기는 제자리에서. */
export type CardMotion = 'next' | 'previous' | 'turn';
/** 그림 면: 그림 + 작은 낱말. 낱말 면: 큰 낱말 + 영어. */
export type CardFace = 'picture' | 'word';

export interface ShownCard {
  readonly card: WordCard;
  readonly face: CardFace;
  readonly motion: CardMotion;
  readonly isFirst: boolean;
}

export interface CardView {
  readonly element: HTMLElement;
  showCard(shown: ShownCard): void;
  showFinish(): void;
  destroy(): void;
}

const FINISH_STARS = ['⭐', '🌟', '⭐', '🌟', '⭐'];

/** 버튼이 하는 일을 적어 둔다. 누른 자리에서 할 일을 찾을 때 actionAt이 읽는다. */
function actionButton(className: string, action: CardAction, label: string): HTMLButtonElement {
  const element = el('button', className);
  element.type = 'button';
  element.dataset.cardAction = action;
  element.setAttribute('aria-label', label);
  return element;
}

/** 누른 자리의 버튼·카드가 하는 일. 빈 곳이거나 꺼진 버튼이면 null. */
export function actionAt(target: EventTarget | null): CardAction | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const owner = target.closest<HTMLButtonElement>('[data-card-action]');
  return !owner || owner.disabled ? null : (owner.dataset.cardAction as CardAction);
}

/** 카드의 글자. 큰 낱말 화면에서 긴 낱말을 줄일 수 있게 글자 수를 CSS에 알려 준다. */
function wordText(className: string, text: string): HTMLElement {
  const element = el('span', className, text);
  element.style.setProperty('--letters', String(text.length));
  return element;
}

function createCard({ card, face, motion }: ShownCard): HTMLElement {
  const element = actionButton(
    `word-card word-card--${card.category} word-card--from-${motion}`,
    'repeat',
    face === 'word' ? `${card.word}, ${card.english}, 다시 듣기` : `${card.word}, 다시 듣기`,
  );
  const word = wordText('word-card__word', card.word);
  const showLargeWord = (): void => element.classList.add('word-card--large-word');
  if (face === 'picture') {
    element.append(photo('word-card__picture', cardPhotoUrl(card.id), showLargeWord), word);
    return element;
  }
  showLargeWord();
  element.classList.add('word-card--word-face');
  const english = wordText('word-card__english', card.english);
  english.lang = 'en';
  element.append(word, english);
  return element;
}

/** 곧 보여 줄 카드의 사진을 미리 받아 둔다. 실패해도 카드를 보여 줄 때 다시 받는다. */
export function preloadPhoto(card: WordCard): void {
  new Image().src = cardPhotoUrl(card.id);
}

function createFinish(): HTMLElement {
  const element = actionButton('cards__finish', 'next', `${FINISH_TEXT} 처음부터 다시 보기`);
  const stars = el('span', 'cards__stars');
  stars.append(...FINISH_STARS.map((star) => el('span', 'cards__star', star)));
  element.append(stars, el('span', 'cards__finish-text', FINISH_TEXT));
  return element;
}

/** 카드 한 장과 앞뒤 버튼을 그린다. 무엇을 보여 줄지는 cardsGame이 정한다. */
export function createCardView(): CardView {
  const element = el('section', 'cards');
  element.setAttribute('aria-label', '낱말 카드');
  const previous = actionButton('cards__arrow cards__previous', 'previous', '이전 카드');
  const next = actionButton('cards__arrow cards__next', 'next', '다음 카드');
  const frame = el('div', 'cards__frame');
  // 읽어주기를 꺼도 화면 읽기 프로그램은 새 낱말을 알려 준다.
  frame.setAttribute('aria-live', 'polite');
  element.append(previous, frame, next);

  return {
    element,
    showCard(shown) {
      previous.disabled = shown.isFirst;
      frame.replaceChildren(createCard(shown));
    },
    showFinish() {
      previous.disabled = false;
      frame.replaceChildren(createFinish());
    },
    destroy() {
      element.replaceChildren();
    },
  };
}
