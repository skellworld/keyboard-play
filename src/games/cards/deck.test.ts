import { describe, expect, it } from 'vitest';
import { cardsIn } from './cardData';
import {
  createDeck,
  createSets,
  SET_SIZE,
  currentCard,
  goNext,
  goPrevious,
  type Deck,
} from './deck';

const FRUITS = cardsIn('food');
const words = (deck: Deck) => deck.cards.map((card) => card.word);

/** 정해진 값을 차례로 돌려주는 가짜 난수 */
function sequence(values: readonly number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length] ?? 0;
    index += 1;
    return value;
  };
}

describe('createDeck', () => {
  it('keeps the list order when the order is fixed', () => {
    const deck = createDeck(FRUITS, 'fixed', () => 0.3);

    expect(words(deck)).toEqual(FRUITS.map((card) => card.word));
    expect(currentCard(deck)?.word).toBe('사과');
  });

  it('shuffles without losing, repeating or reordering the original', () => {
    const before = FRUITS.map((card) => card.word);

    const deck = createDeck(FRUITS, 'shuffled', sequence([0.1, 0.8, 0.4, 0.6]));

    expect(words(deck)).not.toEqual(before);
    expect([...words(deck)].sort()).toEqual([...before].sort());
    expect(FRUITS.map((card) => card.word)).toEqual(before);
  });

  it('survives a random value of exactly 1', () => {
    const deck = createDeck(FRUITS, 'shuffled', () => 1);

    expect(deck.cards.every((card) => card !== undefined)).toBe(true);
  });
});

describe('createSets', () => {
  it('deals the whole category in sets of ten', () => {
    const sets = createSets(FRUITS, 'fixed', () => 0);

    expect(sets.map((set) => set.cards.length)).toEqual([10, 10, 10, 10, 10]);
    expect(sets.flatMap(words)).toEqual(FRUITS.map((card) => card.word));
    expect(sets.every((set) => set.index === 0)).toBe(true);
  });

  it('puts the cards that are left over in a shorter last set', () => {
    const sets = createSets(FRUITS.slice(0, SET_SIZE + 3), 'shuffled', () => 0.5);

    expect(sets.map((set) => set.cards.length)).toEqual([SET_SIZE, 3]);
  });
});

describe('moving through the deck', () => {
  const deck = createDeck(FRUITS.slice(0, 2), 'fixed', () => 0);

  it('goes to the next card and back', () => {
    const second = goNext(deck);

    expect(currentCard(second)?.word).toBe('바나나');
    expect(currentCard(goPrevious(second))?.word).toBe('사과');
  });

  it('stays on the first card when going back from it', () => {
    expect(goPrevious(deck)).toBe(deck);
  });

  it('is finished after the last card, and stays finished', () => {
    const finished = goNext(goNext(deck));

    expect(currentCard(finished)).toBeNull();
    expect(goNext(finished)).toBe(finished);
  });

  it('returns to the last card from the finish', () => {
    const finished = goNext(goNext(deck));

    expect(currentCard(goPrevious(finished))?.word).toBe('바나나');
  });
});
