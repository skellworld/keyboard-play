import { el, photo } from '../../ui/dom';
import { cardPhotoUrl, FINISH_TEXT, type WordCard } from './cardData';
import type { CardAction } from './cardInput';

/** 카드 한 장: 앞면·뒷면과 뒤집기. 어디에 놓일지는 cardStage가 정한다. */

/** 그림 면: 그림 + 작은 낱말 (숫자 카드는 큰 숫자). 낱말 면: 큰 낱말 + 영어. */
export type CardFace = 'picture' | 'word';
/** 위로 밀면 1, 아래로 밀면 -1 */
export type TurnDirection = 1 | -1;

export interface CardPiece {
  readonly element: HTMLElement;
  /** 움직임 없이 보여 줄 면을 바꾼다 (밑에 깔린 카드). */
  setFace(face: CardFace): void;
  /** 손가락을 따라 이만큼(도) 돌린다. 뒷면이 드러난다. */
  tilt(angle: number): void;
  /** 돌리던 각도에서 이어서 끝까지 뒤집는다. */
  turnOver(direction: TurnDirection): void;
  /** 돌리던 카드를 제자리로 되돌린다. */
  turnBack(): void;
}

const HALF_TURN_DEG = 180;
const AGAIN_TEXT = '한 번 더';
const FINISH_STARS = ['⭐', '🌟', '⭐', '🌟', '⭐'];

/** 버튼이 하는 일을 적어 둔다. 누른 자리에서 할 일을 찾을 때 actionAt이 읽는다. */
export function actionButton(
  className: string,
  action: CardAction,
  label: string,
): HTMLButtonElement {
  const element = el('button', className);
  element.type = 'button';
  element.dataset.cardAction = action;
  element.setAttribute('aria-label', label);
  return element;
}

/** 카드의 글자. 큰 낱말 화면에서 긴 낱말을 줄일 수 있게 글자 수를 CSS에 알려 준다. */
function wordText(className: string, text: string): HTMLElement {
  const element = el('span', className, text);
  element.style.setProperty('--letters', String(text.length));
  return element;
}

function createFace(card: WordCard, face: CardFace): HTMLElement {
  const element = el('span', `word-card__face word-card__face--${face}`);
  if (face === 'picture' && card.numeral !== null) {
    element.append(el('span', 'word-card__numeral', card.numeral));
    return element;
  }
  const word = wordText('word-card__word', card.word);
  const showLargeWord = (): void => element.classList.add('word-card__face--large-word');
  if (face === 'picture') {
    element.append(photo('word-card__picture', cardPhotoUrl(card.id), showLargeWord), word);
    return element;
  }
  showLargeWord();
  element.append(word);
  if (card.english !== null) {
    const english = wordText('word-card__english', card.english);
    english.lang = 'en';
    element.append(english);
  }
  return element;
}

const otherFace = (face: CardFace): CardFace => (face === 'picture' ? 'word' : 'picture');

export function createWordCard(card: WordCard, firstFace: CardFace): CardPiece {
  const element = actionButton(`stage-card word-card word-card--${card.category}`, 'repeat', '');
  const flipper = el('span', 'word-card__flipper');
  let face = firstFace;
  let front = createFace(card, face);
  /** 돌아가는 동안에만 있는 반대쪽 면 */
  let back: HTMLElement | null = null;
  let angle = 0;

  function dress(): void {
    front.classList.add('word-card__face--front');
    front.classList.remove('word-card__face--back');
    back?.classList.add('word-card__face--back');
    back?.classList.remove('word-card__face--front');
    const label =
      face === 'word' && card.english !== null ? `${card.word}, ${card.english}` : card.word;
    element.setAttribute('aria-label', `${label}, 다시 듣기`);
  }

  function dropBack(): void {
    back?.remove();
    back = null;
    flipper.classList.remove('is-turning');
  }

  function showBack(): HTMLElement {
    if (!back) {
      back = createFace(card, otherFace(face));
      flipper.append(back);
      dress();
    }
    return back;
  }

  /** 이 각도에서 시작해 반듯해질 때까지 돌린다 (CSS card-turn). */
  function spinFrom(start: number): void {
    angle = 0;
    flipper.style.removeProperty('--turn');
    flipper.style.setProperty('--turn-from', `${start}deg`);
    flipper.classList.remove('is-turning');
    void flipper.offsetWidth; // 앞의 움직임이 남아 있어도 처음부터 다시 시작하게
    flipper.classList.add('is-turning');
  }

  flipper.addEventListener('animationend', dropBack);
  flipper.append(front);
  element.append(flipper);
  dress();

  return {
    element,
    setFace(next) {
      if (next === face) {
        return;
      }
      dropBack();
      const fresh = createFace(card, next);
      front.replaceWith(fresh);
      front = fresh;
      face = next;
      dress();
    },
    tilt(next) {
      showBack();
      flipper.classList.remove('is-turning');
      angle = next;
      flipper.style.setProperty('--turn', `${next}deg`);
    },
    turnOver(direction) {
      const start = angle - HALF_TURN_DEG * direction;
      const shown = showBack();
      back = front;
      front = shown;
      face = otherFace(face);
      dress();
      spinFrom(start);
    },
    turnBack() {
      if (back) {
        spinFrom(angle);
      }
    },
  };
}

/** "다 봤어요!"도 카드 한 장으로 다룬다. 뒤집을 뒷면은 없고, 버튼을 눌러야만 이어서 본다. */
export function createFinishCard(): CardPiece {
  const element = el('div', 'stage-card cards__finish');
  const stars = el('span', 'cards__stars');
  stars.append(...FINISH_STARS.map((star) => el('span', 'cards__star', star)));
  const again = actionButton('cards__again', 'again', AGAIN_TEXT);
  again.textContent = AGAIN_TEXT;
  element.append(stars, el('span', 'cards__finish-text', FINISH_TEXT), again);
  const nothing = (): void => undefined;
  return { element, setFace: nothing, tilt: nothing, turnOver: nothing, turnBack: nothing };
}
