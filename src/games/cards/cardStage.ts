import type { Point } from '../../input/holdDetector';
import type { WordCard } from './cardData';
import {
  createFinishCard,
  createWordCard,
  type CardFace,
  type CardPiece,
  type TurnDirection,
} from './cardFace';
import type { DragAxis } from './cardInput';

/**
 * 탁자 위의 카드들. 지금 카드 밑에 다음 카드가 깔려 있고, 본 카드는 바닥에 비스듬히 쌓인다.
 * 여기서는 자리(data-place)와 손가락이 움직인 거리만 정하고, 움직임은 cards.css가 그린다.
 */
const PLACES = ['older', 'previous', 'current', 'next'] as const;
export type Place = (typeof PLACES)[number];
export type Direction = 'next' | 'previous';

export interface Slide {
  /** 같은 카드인지 알아보는 이름: 자리가 바뀌어도 같은 요소를 옮긴다. */
  readonly id: string;
  /** null이면 "다 봤어요!" */
  readonly card: WordCard | null;
}

export type Scene = Partial<Readonly<Record<Place, Slide>>> & { readonly current: Slide };

export interface CardStage {
  show(scene: Scene, face: CardFace, direction: Direction): void;
  turnOver(face: CardFace): void;
  /** 지금 카드가 손가락을 따라간다. */
  hold(axis: DragAxis, moved: Point): void;
  /** 넘기지 않고 놓았다: 제자리로 돌아간다. */
  letGo(): void;
  clear(): void;
}

interface Placed {
  readonly slide: Slide;
  readonly piece: CardPiece;
}

/** 바닥에 놓인 카드가 기운 정도(도). 카드마다 달라서 손으로 놓은 것처럼 보인다. */
const TILTS_DEG = [-6, 5, -4, 7, -7, 4] as const;
/** 그쪽에 카드가 없을 때는 끌려가지 않고 조금만 움직인다. */
const DEAD_END_PULL = 0.3;
/** 카드 너비만큼 끌었을 때 기우는 각도 */
const DRAG_TILT_DEG = 12;
/** 카드 너비의 이만큼을 끌면 밑의 카드가 다 드러난다. */
const FULL_REVEAL = 0.6;
/** 카드 높이만큼 밀면 이만큼 돈다. */
const DEG_PER_HEIGHT = 200;
const MAX_TURN_DEG = 170;
const DRAG_PROPERTIES = ['--drag-x', '--drag-y', '--drag-tilt'] as const;

const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

export function createCardStage(frame: HTMLElement): CardStage {
  let placed: ReadonlyMap<string, Placed> = new Map();
  /** 자리를 잃은 카드. 움직이는 동안 밑에 두었다가 다음에 넘길 때 치운다. */
  let retired: readonly Placed[] = [];
  let scene: Scene | null = null;
  let heldAxis: DragAxis | null = null;
  let turnDirection: TurnDirection = 1;
  let dealt = 0;

  const pieceAt = (place: Place): CardPiece | undefined => {
    const slide = scene?.[place];
    return slide && placed.get(slide.id)?.piece;
  };

  function create(slide: Slide, face: CardFace): Placed {
    const piece = slide.card ? createWordCard(slide.card, face) : createFinishCard();
    piece.element.style.setProperty('--tilt', `${TILTS_DEG[dealt % TILTS_DEG.length]}deg`);
    dealt += 1;
    piece.element.classList.add('is-new');
    piece.element.addEventListener('animationend', (event) => {
      // 카드 안의 뒤집기가 끝난 것은 빼고, 카드가 다 놓였을 때만
      if (event.target === piece.element) {
        piece.element.classList.remove('is-new');
        delete piece.element.dataset.leaving;
      }
    });
    frame.append(piece.element);
    return { slide, piece };
  }

  function put({ piece: { element } }: Placed, place: Place): void {
    const leaves = element.dataset.place === 'current' && place !== 'current';
    if (element.dataset.place) {
      element.classList.remove('is-new'); // 나타나는 움직임은 처음 놓일 때만
    }
    element.dataset.place = place;
    element.toggleAttribute('inert', place !== 'current');
    element.classList.remove('is-held', 'is-revealed');
    element.style.removeProperty('--reveal');
    if (leaves) {
      // 끌던 자리(--drag-*)에서 이어서 날아가도록 거리는 지우지 않는다.
      element.dataset.leaving = place;
      return;
    }
    delete element.dataset.leaving;
    DRAG_PROPERTIES.forEach((name) => element.style.removeProperty(name));
  }

  function reveal(place: Direction | null, amount = 0): void {
    (['next', 'previous'] as const).forEach((side) => {
      const element = pieceAt(side)?.element;
      element?.classList.toggle('is-revealed', side === place);
      if (side === place) {
        element?.style.setProperty('--reveal', amount.toFixed(3));
      } else {
        element?.style.removeProperty('--reveal');
      }
    });
  }

  function slideCard(element: HTMLElement, moved: Point): void {
    const width = element.offsetWidth || window.innerWidth;
    const side: Direction = moved.x < 0 ? 'next' : 'previous';
    const hasCard = pieceAt(side) !== undefined;
    const x = hasCard ? moved.x : moved.x * DEAD_END_PULL;
    element.classList.add('is-held');
    element.style.setProperty('--drag-x', `${x}px`);
    element.style.setProperty('--drag-y', `${hasCard ? moved.y : 0}px`);
    element.style.setProperty('--drag-tilt', `${((x / width) * DRAG_TILT_DEG).toFixed(2)}deg`);
    reveal(hasCard ? side : null, Math.min(1, Math.abs(x) / (width * FULL_REVEAL)));
  }

  function tiltCard(piece: CardPiece, moved: Point): void {
    const height = piece.element.offsetHeight || window.innerHeight;
    turnDirection = moved.y < 0 ? 1 : -1;
    piece.tilt(clamp((-moved.y / height) * DEG_PER_HEIGHT, MAX_TURN_DEG));
  }

  /** 옆으로 끌던 카드와 드러난 카드를 제자리로 돌려보낸다. */
  function slideBack(element: HTMLElement): void {
    element.classList.remove('is-held');
    DRAG_PROPERTIES.forEach((name) => element.style.removeProperty(name));
    reveal(null);
  }

  return {
    show(next, face, direction) {
      retired.forEach(({ piece }) => piece.element.remove());
      heldAxis = null;
      const places = PLACES.flatMap((place) => {
        const slide = next[place];
        return slide ? [{ place, card: placed.get(slide.id) ?? create(slide, face) }] : [];
      });
      const staying = new Set(places.map(({ card }) => card));
      retired = [...placed.values()].filter((card) => !staying.has(card));
      // 다 보고 새로 섞으면 보던 카드도 자리를 잃는다: 넘긴 쪽 바닥에 놓는다.
      retired
        .filter(({ piece }) => piece.element.dataset.place === 'current')
        .forEach((card) => put(card, direction === 'next' ? 'previous' : 'next'));
      retired.forEach(({ piece }) => piece.element.classList.add('is-retired'));
      places.forEach(({ place, card }) => put(card, place));
      placed = new Map(places.map(({ card }) => [card.slide.id, card]));
      scene = next;
    },
    turnOver(face) {
      const piece = pieceAt('current');
      if (piece && heldAxis === 'across') {
        slideBack(piece.element); // 다른 손가락이나 키로 뒤집었다
      }
      heldAxis = null;
      piece?.turnOver(turnDirection);
      turnDirection = 1;
      (['older', 'previous', 'next'] as const).forEach((place) => pieceAt(place)?.setFace(face));
      retired.forEach(({ piece }) => piece.setFace(face));
    },
    hold(axis, moved) {
      const piece = pieceAt('current');
      if (!piece || (axis === 'along' && !scene?.current.card)) {
        return;
      }
      heldAxis = axis;
      if (axis === 'across') {
        slideCard(piece.element, moved);
      } else {
        tiltCard(piece, moved);
      }
    },
    letGo() {
      const piece = pieceAt('current');
      if (!piece || !heldAxis) {
        return;
      }
      if (heldAxis === 'along') {
        piece.turnBack();
      } else {
        slideBack(piece.element);
      }
      heldAxis = null;
      turnDirection = 1;
    },
    clear() {
      frame.replaceChildren();
      placed = new Map();
      retired = [];
      scene = null;
      heldAxis = null;
    },
  };
}
