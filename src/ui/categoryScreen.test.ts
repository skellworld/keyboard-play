import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardPhotoUrl } from '../games/cards/cardData';
import { createCategoryScreen } from './categoryScreen';

describe('createCategoryScreen', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  function render() {
    const onChoose = vi.fn();
    const onBack = vi.fn();
    const screen = createCategoryScreen({ onChoose, onBack });
    document.body.append(screen.element);
    const $ = <T extends HTMLElement>(selector: string) =>
      screen.element.querySelector<T>(selector) as T;
    return { screen, onChoose, onBack, $ };
  }

  it.each([
    ['animal', '동물'],
    ['vehicle', '탈것'],
    ['food', '과일·채소'],
    ['number', '숫자'],
    ['all', '모두 보기'],
  ])('starts the %s cards with one tap', (choice, title) => {
    const { onChoose, $ } = render();
    const button = $<HTMLButtonElement>(`[data-choice="${choice}"]`);

    button.click();

    expect(button.textContent).toContain(title);
    expect(onChoose.mock.calls).toEqual([[choice]]);
  });

  it('shows a photo on the photo categories and digits on the number tile', () => {
    const { screen, $ } = render();
    const photos = [...screen.element.querySelectorAll('.picture-tile__photo')];

    expect(photos.map((photo) => photo.getAttribute('src'))).toEqual(
      ['dog', 'bus', 'apple'].map(cardPhotoUrl),
    );
    expect($('[data-choice="number"] .picture-tile__art').textContent).toBe('123');
  });

  it('leaves no broken picture on a tile when its photo cannot be loaded', () => {
    const { $ } = render();

    $('.picture-tile__photo').dispatchEvent(new Event('error'));

    expect($('[data-choice="animal"] .picture-tile__photo')).toBeNull();
    expect($('[data-choice="animal"]').textContent).toContain('동물');
  });

  it('goes back to choosing a game', () => {
    const { onBack, $ } = render();

    $<HTMLButtonElement>('.category-screen__back').click();

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('hides the way back to the games while play is locked', () => {
    const { screen, $ } = render();

    screen.setLocked(true);
    expect($('.category-screen__back').hidden).toBe(true);

    screen.setLocked(false);
    expect($('.category-screen__back').hidden).toBe(false);
  });

  it('moves keyboard focus to its title when asked', () => {
    const { screen, $ } = render();
    screen.element.hidden = false;

    screen.focus();

    expect(document.activeElement).toBe($('.choice-screen__title'));
  });
});
