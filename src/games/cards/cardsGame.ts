import type { Game, GameContext, GamePointer } from '../game';
import { cardsIn, type CardChoice } from './cardData';
import type { CardFace } from './cardFace';
import {
  canFlip,
  canMoveOn,
  cardActionForKey,
  dragAxis,
  gestureBetween,
  type CardAction,
  type DragAxis,
  type Reading,
} from './cardInput';
import type { Direction, Scene, Slide } from './cardStage';
import { actionAt, createCardView, preloadPhoto } from './cardView';
import { createSets, currentCard, goNext, goPrevious, type Deck } from './deck';

/** 낱말 카드: 고른 분야의 카드를 한 장씩 보여 주고 읽는다. 만들면 바로 첫 카드가 나온다. */
export function createCardsGame(
  context: GameContext,
  choice: CardChoice,
  onChangeCards: () => void,
): Game {
  const { feedback, getSettings, now, random } = context;
  const cards = cardsIn(choice);
  const view = createCardView();
  /** 이번에 섞은 카드 가운데 아직 안 본 묶음들 */
  let waiting: readonly Deck[] = [];
  let deck = nextSet();
  /** 지금 보여 주는 면. 다음 카드로 넘겨도 다시 뒤집을 때까지 그대로다. */
  let face: CardFace = 'picture';
  /** 지금 카드가 나타나거나 뒤집힌 시각 (연타 제한용) */
  let shownAt = 0;
  /** 마지막으로 읽은 낱말. 다 들을 때까지 다른 카드로 넘기지 않는다. */
  let reading: Reading = { startedAt: 0, endedAt: 0 };
  /** 화면을 누르고 있는 손가락들. 따로 따라가서, 손바닥이 함께 닿아 있어도 밀 수 있다. */
  let pressed: ReadonlyMap<number, GamePointer> = new Map();
  /** 카드를 끌고 있는 손가락. 한 번에 하나뿐이고, 처음 끈 방향으로만 움직인다. */
  let drag: { readonly id: number; readonly axis: DragAxis } | null = null;
  /** 몇 번째 묶음인지: 다른 묶음의 같은 자리 카드와 구분한다. */
  let round = 0;

  /** 다음에 볼 묶음. 모든 카드를 다 봤으면 다시 섞는다. */
  function nextSet(): Deck {
    // 숫자는 세는 순서가 중요해서 섞지 않는다.
    const order = choice === 'number' ? 'fixed' : getSettings().cardOrder;
    const sets = waiting.length > 0 ? waiting : createSets(cards, order, random);
    waiting = sets.slice(1);
    return sets[0] as Deck;
  }

  /** 낱말을 다 읽을 때까지 기다린다. 그사이 다른 낱말을 읽기 시작했으면 옛 알림은 버린다. */
  function listen(ended: Promise<void>): void {
    const mine: Reading = { startedAt: now(), endedAt: null };
    reading = mine;
    void ended.then(() => {
      if (reading === mine) {
        reading = { ...mine, endedAt: now() };
      }
    });
  }

  function slideAt(index: number): Slide | undefined {
    const exists = index >= 0 && index <= deck.cards.length;
    return exists ? { id: `${round}-${index}`, card: deck.cards[index] ?? null } : undefined;
  }

  function scene(): Scene {
    const { index } = deck;
    return {
      current: slideAt(index) as Slide,
      older: slideAt(index - 2),
      previous: slideAt(index - 1),
      next: slideAt(index + 1),
    };
  }

  /** 카드가 바뀌면 끌던 손가락은 잊는다: 새 카드가 옛 자리에서 끌려오지 않게. */
  function forgetDrag(): void {
    pressed = new Map([...pressed].filter(([id]) => id !== drag?.id));
    drag = null;
  }

  function show(next: Deck, direction: Direction): void {
    forgetDrag();
    deck = next;
    shownAt = now();
    view.show(scene(), face, direction);
    const card = currentCard(deck);
    if (card) {
      listen(feedback.card(card.word));
    } else {
      reading = { startedAt: shownAt, endedAt: shownAt };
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
    if (drag?.id === pointerId) {
      drag = null;
      view.letGo();
    }
  }

  /** 그림 면과 큰 낱말 면을 바꾸고 낱말을 다시 읽는다. */
  function turn(): void {
    const card = currentCard(deck);
    if (!card || !canFlip(shownAt, now())) {
      return;
    }
    face = face === 'picture' ? 'word' : 'picture';
    forgetDrag();
    shownAt = now();
    view.turnOver(face);
    listen(feedback.word(card.word));
  }

  function flip(direction: Direction): void {
    const target = direction === 'next' ? goNext(deck) : goPrevious(deck);
    if (target !== deck && canMoveOn(reading, now())) {
      show(target, direction);
    }
  }

  /** 다 본 뒤 다음 묶음을 시작한다. 키나 밀기로는 시작하지 않아 여기서 멈출 수 있다. */
  function startNextSet(): void {
    if (currentCard(deck) === null && canMoveOn(reading, now())) {
      round += 1;
      show(nextSet(), 'next');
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
    if (action === 'again') {
      startNextSet();
      return;
    }
    if (action === 'change') {
      onChangeCards();
      return;
    }
    const card = currentCard(deck);
    if (action === 'repeat' && card) {
      listen(feedback.word(card.word));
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
    handlePointerMove(pointer) {
      const from = pressed.get(pointer.id);
      if (!from || (drag && drag.id !== pointer.id)) {
        return;
      }
      const axis = drag?.axis ?? dragAxis(from, pointer);
      const ready = axis === 'across' ? canMoveOn(reading, now()) : canFlip(shownAt, now());
      if (axis && ready) {
        drag = { id: pointer.id, axis };
        view.hold(axis, { x: pointer.x - from.x, y: pointer.y - from.y });
      }
    },
    handlePointerUp(pointer) {
      const from = pressed.get(pointer.id);
      if (!from) {
        return;
      }
      const axis = drag?.id === pointer.id ? drag.axis : undefined;
      const gesture = gestureBetween(from, pointer, axis);
      act(gesture === 'tap' ? actionAt(from.target) : gesture);
      // 넘어갔으면 카드는 이미 날아가는 중이고, 아니면 여기서 제자리로 돌아간다.
      release(pointer.id);
    },
    suspend(pointerId) {
      if (pointerId === undefined) {
        pressed = new Map();
        drag = null;
        view.letGo();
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
