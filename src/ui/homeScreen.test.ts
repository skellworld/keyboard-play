import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardPhotoUrl } from '../games/cards/cardData';
import { createHomeScreen, detectPlatform } from './homeScreen';

describe('detectPlatform', () => {
  it.each([
    [
      'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/157.0 Safari/537.36',
      'android',
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/157.0 Safari/537.36',
      'desktop',
    ],
  ] as const)('%s → %s', (userAgent, platform) => {
    expect(detectPlatform(userAgent)).toBe(platform);
  });
});

describe('createHomeScreen', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  function render(platform: 'android' | 'desktop' = 'desktop') {
    const onPlayKeyboard = vi.fn();
    const onChooseCards = vi.fn();
    const onOpenMenu = vi.fn();
    const home = createHomeScreen({ platform, onPlayKeyboard, onChooseCards, onOpenMenu });
    const tile = (game: string) =>
      home.element.querySelector<HTMLButtonElement>(`[data-game="${game}"]`) as HTMLButtonElement;
    return { home, element: home.element, tile, onPlayKeyboard, onChooseCards, onOpenMenu };
  }

  it('starts the keyboard game with one tap on its tile', () => {
    const { tile, onPlayKeyboard } = render();

    tile('keyboard').click();

    expect(tile('keyboard').textContent).toContain('키보드 놀이');
    expect(onPlayKeyboard).toHaveBeenCalledTimes(1);
  });

  it('goes on to choosing cards from the word card tile', () => {
    const { tile, onChooseCards, onPlayKeyboard } = render();

    tile('cards').click();

    expect(tile('cards').textContent).toContain('낱말 카드');
    expect(onChooseCards).toHaveBeenCalledTimes(1);
    expect(onPlayKeyboard).not.toHaveBeenCalled();
  });

  it('shows a real card photo on the word card tile', () => {
    const photo = render().tile('cards').querySelector('.art-card__picture');

    expect(photo?.getAttribute('src')).toBe(cardPhotoUrl('rabbit'));
  });

  it('hides the tile pictures from screen readers', () => {
    const arts = [...render().element.querySelectorAll('.picture-tile__art')];

    expect(arts.map((art) => art.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
  });

  it('opens the parent menu from the settings button', () => {
    const { element, onOpenMenu } = render();

    element.querySelector<HTMLButtonElement>('.home-screen__menu')?.click();

    expect(onOpenMenu).toHaveBeenCalledTimes(1);
  });

  it('moves keyboard focus to its title when asked', () => {
    const { home, element } = render();
    document.body.append(element);

    home.focus();

    expect(document.activeElement).toBe(element.querySelector('.choice-screen__title'));
  });

  it('tells parents how to leave', () => {
    const { element } = render();

    expect(element.textContent).toContain('Ctrl + Alt + P');
    expect(element.textContent).toContain('오른쪽 위 모서리');
  });

  it('asks parents to play together, and not to use it for calming or before sleep', () => {
    const text = render().element.textContent;

    expect(text).toContain('함께 보며 이야기');
    expect(text).toContain('달랠 때');
    expect(text).toContain('잠들기 전');
    expect(text).toContain('5·10·15분');
  });

  it('explains Android screen pinning only on Android', () => {
    expect(render('android').element.textContent).toContain('앱 고정');
    expect(render('desktop').element.textContent).not.toContain('앱 고정');
  });

  it('recommends Chrome or Edge on a computer', () => {
    expect(render('desktop').element.textContent).toContain('Chrome');
  });
});
