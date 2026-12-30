import { describe, expect, it } from 'vitest';
import fontsCss from '../../styles/fonts.css?raw';
import { CARD_CATEGORIES, CARD_FONT_TEXT, cardPhotoUrl, cardsIn, WORD_CARDS } from './cardData';
import credits from './credits.json';

/** 실제로 있는 사진 파일 이름 (불러오지는 않는다) */
const PHOTO_IDS = Object.keys(import.meta.glob('../../../public/cards/*.webp')).map((path) =>
  path.replace(/^.*\/(.+)\.webp$/, '$1'),
);
const byName = (names: readonly string[]) => [...names].sort();

/** fonts.css의 unicode-range를 [시작, 끝] 목록으로 읽는다. */
function declaredRanges(css: string): ReadonlyArray<readonly [number, number]> {
  return [...css.matchAll(/unicode-range:([^;]+);/g)]
    .flatMap(([, list]) => (list ?? '').split(','))
    .map((token) => token.trim().replace(/^U\+/i, ''))
    .map((token) => {
      const [from = '', to = from] = token.split('-');
      return [Number.parseInt(from, 16), Number.parseInt(to, 16)] as const;
    });
}

describe('WORD_CARDS', () => {
  it('has the agreed 50 words in every category', () => {
    expect(cardsIn('animal')).toHaveLength(50);
    expect(cardsIn('vehicle')).toHaveLength(50);
    expect(cardsIn('food')).toHaveLength(50);
    expect(cardsIn('all')).toHaveLength(150);
  });

  it('uses unique, file-name-safe ids', () => {
    const ids = WORD_CARDS.map((card) => card.id);

    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/));
  });

  it('never shows the same word twice', () => {
    const words = WORD_CARDS.map((card) => card.word);

    expect(new Set(words).size).toBe(words.length);
  });

  it('has an English word for every card, each one different', () => {
    const english = WORD_CARDS.map((card) => card.english);

    english.forEach((word) => expect(word).toMatch(/^[A-Za-z]+( [a-z]+)*$/));
    expect(new Set(english).size).toBe(english.length);
    expect(WORD_CARDS.find((card) => card.id === 'rabbit')?.english).toBe('rabbit');
  });

  it('has a photo file for every card and no leftover files', () => {
    expect(byName(PHOTO_IDS)).toEqual(byName(WORD_CARDS.map((card) => card.id)));
  });

  it('records where every photo came from, and only freely reusable ones', () => {
    expect(credits.map((credit) => credit.id)).toEqual(WORD_CARDS.map((card) => card.id));
    credits.forEach((credit) => {
      expect(['CC0', 'Public domain']).toContain(credit.license);
      expect(credit.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(credit.author).not.toBe('');
    });
  });

  it('finds photos under the address the site is served from', () => {
    expect(cardPhotoUrl('police-car')).toBe(`${import.meta.env.BASE_URL}cards/police-car.webp`);
  });

  it('shows a card of the same category on every category tile', () => {
    CARD_CATEGORIES.forEach(({ id, coverId }) => {
      expect(cardsIn(id).map((card) => card.id)).toContain(coverId);
    });
  });

  it('names every category for the choice screen', () => {
    expect(CARD_CATEGORIES.map(({ id, title }) => [id, title])).toEqual([
      ['animal', '동물'],
      ['vehicle', '탈것'],
      ['food', '과일·채소'],
    ]);
  });

  it('has a Jua font file for every letter on the cards', () => {
    const ranges = declaredRanges(fontsCss);
    const missing = [...new Set(CARD_FONT_TEXT)].filter((letter) => {
      const code = letter.codePointAt(0) ?? 0;
      return !ranges.some(([from, to]) => code >= from && code <= to);
    });

    expect(CARD_FONT_TEXT).toContain('강아지');
    expect(CARD_FONT_TEXT).toContain('rabbit');
    expect(ranges.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });
});
