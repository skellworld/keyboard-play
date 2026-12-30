import { button, el } from './dom';

export interface PictureTileOptions {
  readonly title: string;
  readonly art: HTMLElement;
  readonly onSelect: () => void;
}

/** 타일 그림: 글자를 모르는 아이도 알아보게. 화면 읽기에는 제목만 들리게 숨긴다. */
export function createTileArt(modifier: string, parts: readonly HTMLElement[]): HTMLElement {
  const art = el('span', `picture-tile__art picture-tile__art--${modifier}`);
  art.setAttribute('aria-hidden', 'true');
  art.append(...parts);
  return art;
}

/** 놀이·분야를 고르는 그림 타일 */
export function createPictureTile(options: PictureTileOptions): HTMLButtonElement {
  const tile = button('picture-tile', '', options.onSelect);
  tile.append(options.art, el('span', 'picture-tile__title', options.title));
  return tile;
}
