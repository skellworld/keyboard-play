import { el } from './dom';

export interface TimeUpScreen {
  readonly element: HTMLElement;
  /** 화면이 나타났을 때 화면 읽기 사용자가 여기서 시작하도록 제목에 초점을 둔다. */
  focus(): void;
}

const REAL_TOYS = ['🧸', '⚽', '📚'];

/** 정한 놀이 시간이 끝난 화면. 아이가 혼자 다시 시작하지 못하게 누를 것이 없다. */
export function createTimeUpScreen(): TimeUpScreen {
  const element = el('section', 'time-up');
  element.setAttribute('aria-label', '놀이 시간 끝');
  element.hidden = true;

  const toys = el('div', 'time-up__toys');
  toys.setAttribute('aria-hidden', 'true');
  toys.append(...REAL_TOYS.map((toy) => el('span', '', toy)));
  const title = el('h2', 'time-up__title', '이제 진짜 놀이 하자!');
  title.tabIndex = -1;

  element.append(
    toys,
    title,
    el(
      'p',
      'time-up__hint',
      '부모님께: 정한 놀이 시간이 끝났어요. 오른쪽 위 모서리나 Ctrl + Alt + P를 3초 누르면 나갈 수 있어요.',
    ),
  );

  return { element, focus: () => title.focus({ preventScroll: true }) };
}
