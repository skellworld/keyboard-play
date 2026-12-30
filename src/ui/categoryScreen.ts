import {
  CARD_CATEGORIES,
  cardPhotoUrl,
  type CardChoice,
  type CategoryInfo,
} from '../games/cards/cardData';
import { button, el, photo } from './dom';
import { createPictureTile, createTileArt } from './pictureTile';

export interface CategoryScreenOptions {
  /** 탭 처리 안에서 불린다: 여기서 바로 전체화면을 요청할 수 있다. */
  readonly onChoose: (choice: CardChoice) => void;
  readonly onBack: () => void;
}

export interface CategoryScreen {
  readonly element: HTMLElement;
  /** 화면이 나타났을 때 키보드·화면 읽기 사용자가 여기서 시작하도록 제목에 초점을 둔다. */
  focus(): void;
  /** 놀이 중에 열었으면 놀이 선택으로 가는 버튼을 숨긴다: 아이가 잠금 밖으로 나가지 않게. */
  setLocked(locked: boolean): void;
}

function createCategoryTile(
  { id, title, coverId }: CategoryInfo,
  onChoose: CategoryScreenOptions['onChoose'],
): HTMLElement {
  const tile = createPictureTile({
    title,
    art: createTileArt(id, [
      coverId === null
        ? el('span', 'picture-tile__digits', '123')
        : photo('picture-tile__photo', cardPhotoUrl(coverId)),
    ]),
    onSelect: () => onChoose(id),
  });
  tile.dataset.choice = id;
  return tile;
}

/** 낱말 카드의 분야 선택 화면 */
export function createCategoryScreen(options: CategoryScreenOptions): CategoryScreen {
  const element = el('section', 'choice-screen category-screen');
  element.setAttribute('aria-label', '낱말 카드 분야 선택');
  element.hidden = true;

  const title = el('h2', 'choice-screen__title', '무엇을 볼까?');
  title.tabIndex = -1;

  const tiles = el('div', 'choice-screen__tiles choice-screen__tiles--four');
  tiles.append(
    ...CARD_CATEGORIES.map((category) => createCategoryTile(category, options.onChoose)),
  );

  const all = button('category-screen__all', '모두 보기', () => options.onChoose('all'));
  all.dataset.choice = 'all';

  const back = button(
    'choice-screen__corner-button category-screen__back',
    '← 놀이 고르기',
    options.onBack,
  );

  element.append(title, tiles, all, back);

  return {
    element,
    focus: () => title.focus({ preventScroll: true }),
    setLocked(locked) {
      back.hidden = locked;
      element.classList.toggle('category-screen--locked', locked);
    },
  };
}
