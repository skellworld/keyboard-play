/**
 * 화면 상태 전환 (순수 함수).
 *
 *   home ───START──► playing ◄──RESUME── paused
 *                      │  ▲                ▲ │
 *        EXIT_HOLD_    │  │ TICK(시간 초과) │ │ EXIT_HOLD_COMPLETED
 *        COMPLETED     ▼  │                │ ▼
 *                    confirmExit ──────────┘
 *                      │ EXIT_CONFIRMED
 *                      ▼
 *                   parentMenu ──START──► playing
 *
 * home ──CHOOSE_CARDS──► category ──START──► playing (category ──CHOOSE_GAME──► home)
 * playing ──CHANGE_CARDS──► category(duringPlay) ──START──► playing
 *   놀이 중에 연 분야 선택은 잠긴 채다: home으로 못 가고, EXIT_HOLD_COMPLETED로만 나간다.
 * home ──OPEN_MENU──► parentMenu ──CHOOSE_GAME──► home
 * home에서 연 부모 메뉴(canReplay: false)에서는 START를 받지 않는다: 놀이를 먼저 골라야 한다.
 *
 * playing·category(duringPlay) ──TIME_UP──► timeUp: 아이는 못 나가고, EXIT_HOLD_COMPLETED로만 나간다.
 *
 * playing 중 FULLSCREEN_LOST → paused (나가기 확인 중이면 돌아갈 곳을 paused로 바꿈)
 */

export const CONFIRM_EXIT_MS = 5000;

/** 나가기를 확인하지 않으면 돌아갈 화면 (category는 놀이 중에 연 분야 선택) */
export type ResumableScreen = 'playing' | 'paused' | 'category' | 'timeUp';

export type AppState =
  | { readonly screen: 'home' }
  /** 낱말 카드의 분야 선택. duringPlay: 놀이 중에 다른 카드로 바꾸려고 열었다 (잠금 유지) */
  | { readonly screen: 'category'; readonly duringPlay: boolean }
  | { readonly screen: 'playing' }
  | { readonly screen: 'paused' }
  /** 부모가 정한 놀이 시간이 끝났다 (잠금 유지) */
  | { readonly screen: 'timeUp' }
  | {
      readonly screen: 'confirmExit';
      readonly deadline: number;
      readonly returnTo: ResumableScreen;
    }
  | {
      readonly screen: 'parentMenu';
      /** 놀이에서 바로 나와 "다시 놀기"를 할 수 있는지 (home에서 열었으면 false) */
      readonly canReplay: boolean;
    };

export type AppEvent =
  | { readonly type: 'START' }
  | { readonly type: 'OPEN_MENU' }
  | { readonly type: 'CHOOSE_GAME' }
  | { readonly type: 'CHOOSE_CARDS' }
  | { readonly type: 'CHANGE_CARDS' }
  | { readonly type: 'FULLSCREEN_LOST' }
  | { readonly type: 'RESUME' }
  | { readonly type: 'TIME_UP' }
  | { readonly type: 'EXIT_HOLD_COMPLETED'; readonly now: number }
  | { readonly type: 'EXIT_CONFIRMED'; readonly now: number }
  | { readonly type: 'TICK'; readonly now: number };
// 모든 now 값은 같은 시계(performance.now())를 써야 한다. deadline과 비교하기 때문.

const PLAYING: AppState = Object.freeze({ screen: 'playing' });
const PAUSED: AppState = Object.freeze({ screen: 'paused' });
const TIME_UP: AppState = Object.freeze({ screen: 'timeUp' });
const HOME: AppState = Object.freeze({ screen: 'home' });
const CATEGORY: AppState = Object.freeze({ screen: 'category', duringPlay: false });
const CATEGORY_DURING_PLAY: AppState = Object.freeze({ screen: 'category', duringPlay: true });
const MENU_FROM_HOME: AppState = Object.freeze({ screen: 'parentMenu', canReplay: false });
const MENU_AFTER_PLAY: AppState = Object.freeze({ screen: 'parentMenu', canReplay: true });

export const INITIAL_APP_STATE: AppState = HOME;

export function reduceApp(state: AppState, event: AppEvent): AppState {
  switch (event.type) {
    case 'START':
      return canStart(state) ? PLAYING : state;
    case 'OPEN_MENU':
      return state.screen === 'home' ? MENU_FROM_HOME : state;
    case 'CHOOSE_GAME':
      return state.screen === 'parentMenu' || (state.screen === 'category' && !state.duringPlay)
        ? HOME
        : state;
    case 'CHOOSE_CARDS':
      return state.screen === 'home' ? CATEGORY : state;
    case 'CHANGE_CARDS':
      return state.screen === 'playing' ? CATEGORY_DURING_PLAY : state;
    case 'RESUME':
      return state.screen === 'paused' ? PLAYING : state;
    case 'TIME_UP':
      return isPlayTime(state) ? TIME_UP : state;
    case 'FULLSCREEN_LOST':
      return onFullscreenLost(state);
    case 'EXIT_HOLD_COMPLETED':
      return state.screen === 'playing' ||
        state.screen === 'paused' ||
        state.screen === 'timeUp' ||
        (state.screen === 'category' && state.duringPlay)
        ? { screen: 'confirmExit', deadline: event.now + CONFIRM_EXIT_MS, returnTo: state.screen }
        : state;
    case 'EXIT_CONFIRMED':
      if (state.screen !== 'confirmExit') {
        return state;
      }
      // TICK보다 늦게 처리된 확인도 시간 제한을 지킨다 (화면이 느려도 5초 규칙 유지).
      return event.now < state.deadline ? MENU_AFTER_PLAY : screenFor(state.returnTo);
    case 'TICK':
      return state.screen === 'confirmExit' && event.now >= state.deadline
        ? screenFor(state.returnTo)
        : state;
    default:
      return state;
  }
}

function canStart(state: AppState): boolean {
  return (
    state.screen === 'home' ||
    state.screen === 'category' ||
    (state.screen === 'parentMenu' && state.canReplay)
  );
}

function onFullscreenLost(state: AppState): AppState {
  if (state.screen === 'playing') {
    return PAUSED;
  }
  if (state.screen === 'confirmExit' && state.returnTo === 'playing') {
    return { ...state, returnTo: 'paused' };
  }
  // 놀이 중에 연 분야 선택은 그대로 잠겨 있다: 분야를 고르면 다시 전체화면이 된다.
  return state;
}

function screenFor(screen: ResumableScreen): AppState {
  if (screen === 'category') {
    return CATEGORY_DURING_PLAY;
  }
  if (screen === 'timeUp') {
    return TIME_UP;
  }
  return screen === 'playing' ? PLAYING : PAUSED;
}

/** 잠금이 걸려 있고 나가기 판정이 돌아가는 화면인지 */
export function isLocked(state: AppState): boolean {
  return (
    state.screen === 'playing' ||
    state.screen === 'paused' ||
    state.screen === 'timeUp' ||
    state.screen === 'confirmExit' ||
    (state.screen === 'category' && state.duringPlay)
  );
}

/** 놀이 시간으로 세는 화면인지 (다른 카드를 고르는 동안도 센다) */
export function isPlayTime(state: AppState): boolean {
  return state.screen === 'playing' || (state.screen === 'category' && state.duringPlay);
}

/** 놀이 입력(글자·효과 생성)을 받아도 되는 화면인지 */
export function acceptsPlayInput(state: AppState): boolean {
  return state.screen === 'playing';
}
