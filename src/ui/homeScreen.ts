import { cardPhotoUrl } from '../games/cards/cardData';
import { button, el, photo } from './dom';
import { createPictureTile, createTileArt } from './pictureTile';

export type Platform = 'android' | 'desktop';

export interface HomeScreenOptions {
  readonly platform: Platform;
  readonly onPlayKeyboard: () => void;
  /** 낱말 카드는 분야를 먼저 고른 뒤에 시작한다. */
  readonly onChooseCards: () => void;
  readonly onOpenMenu: () => void;
}

export interface HomeScreen {
  readonly element: HTMLElement;
  /** 부모 메뉴에서 돌아왔을 때 키보드·화면 읽기 사용자가 여기서 시작하도록 제목에 초점을 둔다. */
  focus(): void;
}

export function detectPlatform(userAgent: string): Platform {
  return /Android/i.test(userAgent) ? 'android' : 'desktop';
}

const TOGETHER_GUIDE =
  '아이와 함께 보며 이야기해 주세요. "사과네! 우리 집 사과는 어디 있지?"처럼 진짜 물건과 이어 주면 좋아요.';
const AVOID_GUIDE = '우는 아이를 달랠 때, 잠들기 전, 밥 먹을 때는 쓰지 않는 것이 좋아요.';
const TIME_GUIDE = '정한 시간이 지나면 놀이가 끝나요. 설정에서 5·10·15분 중에 고를 수 있어요.';
const EXIT_GUIDE =
  '나가기: 오른쪽 위 모서리를 3초 누르거나 Ctrl + Alt + P를 3초 누른 뒤, 나타나는 "나가기" 버튼을 누르세요.';
const ANDROID_GUIDE =
  '앱 고정을 켜 두면 홈·최근 앱 버튼으로도 나갈 수 없어요. 설정 › 보안 및 개인정보 보호 › 기타 보안 설정 › 앱 고정';
const DESKTOP_GUIDE =
  'Chrome 또는 Edge에서 실행하세요. Esc를 길게 누르면 전체화면이 풀리고 놀이가 잠깐 멈춰요.';

function createKeyboardArt(): HTMLElement {
  return createTileArt(
    'keyboard',
    ['ㄱ', '7', '🐻'].map((key) => el('span', 'art-key', key)),
  );
}

function createCardsArt(): HTMLElement {
  const card = el('span', 'art-card');
  card.append(
    photo('art-card__picture', cardPhotoUrl('rabbit')),
    el('span', 'art-card__word', '토끼'),
  );
  return createTileArt('cards', [card]);
}

function createParentGuide(platform: Platform): HTMLElement {
  const guide = el('div', 'home-screen__guide');
  const list = el('ul', 'home-screen__guide-list');
  const platformGuide = platform === 'android' ? ANDROID_GUIDE : DESKTOP_GUIDE;
  list.append(
    ...[TOGETHER_GUIDE, AVOID_GUIDE, TIME_GUIDE, EXIT_GUIDE, platformGuide].map((text) =>
      el('li', '', text),
    ),
  );
  guide.append(el('p', 'home-screen__guide-title', '부모님께'), list);
  return guide;
}

/** 놀이 선택 화면: 키보드 놀이 타일을 누르는 것이 전체화면 요청에 필요한 "사용자 동작"이 된다 (FR-20). */
export function createHomeScreen(options: HomeScreenOptions): HomeScreen {
  const element = el('section', 'choice-screen home-screen');
  element.setAttribute('aria-label', '놀이 선택');

  const title = el('h2', 'choice-screen__title', '무엇을 하고 놀까?');
  title.tabIndex = -1;

  const keyboard = createPictureTile({
    title: '키보드 놀이',
    art: createKeyboardArt(),
    onSelect: options.onPlayKeyboard,
  });
  keyboard.dataset.game = 'keyboard';
  const cards = createPictureTile({
    title: '낱말 카드',
    art: createCardsArt(),
    onSelect: options.onChooseCards,
  });
  cards.dataset.game = 'cards';
  const games = el('div', 'choice-screen__tiles');
  games.append(keyboard, cards);

  element.append(
    title,
    games,
    createParentGuide(options.platform),
    button('choice-screen__corner-button home-screen__menu', '설정', options.onOpenMenu),
  );

  return {
    element,
    focus: () => title.focus({ preventScroll: true }),
  };
}
