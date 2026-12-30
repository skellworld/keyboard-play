import type { WordCard } from './cardData';

/** 카드 묶음과 지금 위치 (순수 함수). 마지막 카드 다음 자리는 "다 봤어요!" 화면이다. */
export type CardOrder = 'shuffled' | 'fixed';

export interface Deck {
  readonly cards: readonly WordCard[];
  /** 0 ~ cards.length. cards.length이면 다 본 것. */
  readonly index: number;
}

/** 한 번에 보는 카드 수. 아이가 스스로 멈출 자리가 생기게 짧게 끊는다. */
export const SET_SIZE = 10;

/** 원본을 바꾸지 않는 피셔-예이츠 섞기 */
function shuffle<T>(items: readonly T[], random: () => number): readonly T[] {
  return items.reduceRight<readonly T[]>((shuffled, _item, last) => {
    // random()이 1을 돌려줘도 범위를 벗어나지 않게 한다.
    const pick = Math.min(last, Math.floor(random() * (last + 1)));
    return shuffled.map((item, index) => {
      if (index === last) {
        return shuffled[pick] as T;
      }
      return index === pick ? (shuffled[last] as T) : item;
    });
  }, items);
}

export function createDeck(
  cards: readonly WordCard[],
  order: CardOrder,
  random: () => number,
): Deck {
  return { cards: order === 'shuffled' ? shuffle(cards, random) : cards, index: 0 };
}

/** 카드 전체를 한 번에 볼 만큼씩 나눈다. 차례로 보면 모든 카드를 한 번씩 보게 된다. */
export function createSets(
  cards: readonly WordCard[],
  order: CardOrder,
  random: () => number,
): readonly Deck[] {
  const all = createDeck(cards, order, random).cards;
  return Array.from({ length: Math.ceil(all.length / SET_SIZE) }, (_set, nth) => ({
    cards: all.slice(nth * SET_SIZE, (nth + 1) * SET_SIZE),
    index: 0,
  }));
}

/** 지금 카드. 다 봤으면 null. */
export function currentCard(deck: Deck): WordCard | null {
  return deck.cards[deck.index] ?? null;
}

export function goNext(deck: Deck): Deck {
  return deck.index >= deck.cards.length ? deck : { ...deck, index: deck.index + 1 };
}

export function goPrevious(deck: Deck): Deck {
  return deck.index === 0 ? deck : { ...deck, index: deck.index - 1 };
}
