import { describe, expect, it } from 'vitest';
import { createTimeUpScreen } from './timeUpScreen';

describe('createTimeUpScreen', () => {
  it('sends the child off to real play and tells the parent how to leave', () => {
    const { element } = createTimeUpScreen();

    expect(element.hidden).toBe(true);
    expect(element.textContent).toContain('이제 진짜 놀이 하자');
    expect(element.textContent).toContain('오른쪽 위 모서리');
  });

  it('has nothing to press, so a child cannot start again alone', () => {
    expect(createTimeUpScreen().element.querySelector('button')).toBeNull();
  });

  it('moves the focus to its title when it appears', () => {
    const screen = createTimeUpScreen();
    document.body.append(screen.element);
    screen.element.hidden = false;

    screen.focus();

    expect(document.activeElement?.textContent).toContain('이제 진짜 놀이 하자');
    screen.element.remove();
  });
});
