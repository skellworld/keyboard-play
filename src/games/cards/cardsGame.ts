import type { Game, GameContext, GamePointer } from '../game';
import { cardsIn, type CardChoice } from './cardData';
import { canFlip, cardActionForKey, gestureBetween, type CardAction } from './cardInput';
import { actionAt, createCardView, preloadPhoto, type CardFace, type CardMotion } from './cardView';
import { createDeck, currentCard, goNext, goPrevious, type Deck } from './deck';

/** 낱말 카드: 고른 분야의 카드를 한 장씩 보여 주고 읽는다. 만들면 바로 첫 카드가 나온다. */
export function createCardsGame(context: GameContext, choice: CardChoice): Game {
  const { feedback, getSettings, now, random } = context;
  const cards = cardsIn(choice);
  const view = createCardView();
  let deck = freshDeck();
  /** 지금 보여 주는 면. 다음 카드로 넘겨도 다시 뒤집을 때까지 그대로다. */
  let face: CardFace = 'picture';
  /** 지금 카드가 나타난 시각 (연타 제한용) */
  let shownAt = 0;
  /** 화면을 누르고 있는 손가락들. 따로 따라가서, 손바닥이 함께 닿아 있어도 밀 수 있다. */
  let pressed: ReadonlyMap<number, GamePointer> = new Map();

  function freshDeck(): Deck {
    return createDeck(cards, getSettings().cardOrder, random);
  }

  function render(motion: CardMotion): void {
    shownAt = now();
    const card = currentCard(deck);
    if (card) {
      view.showCard({ card, face, motion, isFirst: deck.index === 0 });
    } else {
      view.showFinish();
    }
  }

  function show(next: Deck, direction: 'next' | 'previous'): void {
    deck = next;
    render(direction);
    const card = currentCard(deck);
    if (card) {
      feedback.card(card.word);
    } else {
      feedback.silence();
      feedback.burst();
    }
    preloadNeighbours();
  }

  function preloadNeighbours(): void {
    [goNext(deck), goPrevious(deck)]
      .filter((near) => near !== deck)
      .map(currentCard)
      .filter((card) => card !== null)
      .forEach(preloadPhoto);
  }

  function release(pointerId: number): void {
    pressed = new Map([...pressed].filter(([id]) => id !== pointerId));
  }

  /** 그림 면과 큰 낱말 면을 바꾸고 낱말을 다시 읽는다. */
  function turn(): void {
    const card = currentCard(deck);
    if (!card || !canFlip(shownAt, now())) {
      return;
    }
    face = face === 'picture' ? 'word' : 'picture';
    render('turn');
    feedback.word(card.word);
  }

  function flip(direction: 'next' | 'previous'): void {
    if (!canFlip(shownAt, now())) {
      return;
    }
    const finished = currentCard(deck) === null;
    if (direction === 'next') {
      show(finished ? freshDeck() : goNext(deck), direction);
      return;
    }
    const previous = goPrevious(deck);
    if (previous !== deck) {
      show(previous, direction);
    }
  }

  function act(action: CardAction | null): void {
    if (action === 'next' || action === 'previous') {
      flip(action);
      return;
    }
    if (action === 'turn') {
      turn();
      return;
    }
    const card = currentCard(deck);
    if (action === 'repeat' && card) {
      feedback.word(card.word);
    }
  }

  // 손가락·마우스는 handlePointerUp이 맡는다: 아이가 버튼을 오래 누르면 click이 오지 않는 기기가 있다.
  // 화면 읽기 프로그램처럼 포인터 없이 누르는 경우(detail 0)만 click으로 받는다.
  const onClick = (event: MouseEvent): void => {
    if (event.detail === 0) {
      act(actionAt(event.target));
    }
  };
  view.element.addEventListener('click', onClick);
  show(deck, 'next');

  return {
    element: view.element,
    handleKeyDown: (event) => act(cardActionForKey(event)),
    handlePointerDown(pointer) {
      pressed = new Map([...pressed, [pointer.id, pointer]]);
    },
    handlePointerUp(pointer) {
      const from = pressed.get(pointer.id);
      if (!from) {
        return;
      }
      release(pointer.id);
      const gesture = gestureBetween(from, pointer);
      act(gesture === 'tap' ? actionAt(from.target) : gesture);
    },
    suspend(pointerId) {
      if (pointerId === undefined) {
        pressed = new Map();
      } else {
        release(pointerId);
      }
    },
    destroy() {
      view.element.removeEventListener('click', onClick);
      view.destroy();
    },
  };
}
