import { createFeedback, type Feedback } from '../audio/feedback';
import { createSfx } from '../audio/sfx';
import { createSpeaker } from '../audio/speech';
import { createClipPlayer, createClipSpeaker } from '../audio/voiceClips';
import type { CardChoice } from '../games/cards/cardData';
import { createCardsGame } from '../games/cards/cardsGame';
import type { Game, GameContext, GamePointer } from '../games/game';
import { createKeyboardGame } from '../games/keyboard/keyboardGame';
import type { KeyTransition } from '../input/holdDetector';
import { armHistoryTrap, installGuards } from '../lock/guards';
import { createScreenLock, type LockStatus, type ScreenLock } from '../lock/screenLock';
import { createLiveSettings } from '../settings/liveSettings';
import { getSafeStorage, type Settings } from '../settings/settingsStore';
import { createCategoryScreen } from '../ui/categoryScreen';
import { el } from '../ui/dom';
import { createExitConfirm } from '../ui/exitConfirm';
import { createExitCornerMarker, createParentHint } from '../ui/hint';
import { createHomeScreen, detectPlatform, type Platform } from '../ui/homeScreen';
import { createHoldRing } from '../ui/holdRing';
import { createParentMenu } from '../ui/parentMenu';
import { createPauseOverlay } from '../ui/pauseOverlay';
import { createTimeUpScreen } from '../ui/timeUpScreen';
import {
  INITIAL_APP_STATE,
  isLocked,
  isPlayTime,
  reduceApp,
  type AppEvent,
  type AppState,
} from './appState';
import { createExitWatcher } from './exitWatcher';
import { createPlayTimer } from './playTimer';

const APP_TITLE = '아이 놀이방';
/** 하던 놀이로 돌아올 수 있는 화면. 다른 화면에서 시작하면 놀이를 새로 만든다. */
const RESUMABLE_FROM: ReadonlySet<AppState['screen']> = new Set(['paused', 'confirmExit']);
const CONFIRM_KEYS: ReadonlySet<string> = new Set(['Enter', 'NumpadEnter']);
const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
/** 확인·일시정지 화면과 놀이 중의 분야 선택이 뜬 직후의 입력은 받지 않는다 (아이가 마구 누르던 손이 그대로 닿는 것 방지) */
const ARRIVAL_GRACE_MS = 500;

export interface MountOptions {
  /** 생략하면 localStorage를 안전하게 사용하고, null이면 저장하지 않는다. */
  readonly storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  readonly random?: () => number;
  /** performance.now()와 같은 시계 */
  readonly now?: () => number;
  readonly feedback?: Feedback;
  readonly screenLock?: ScreenLock;
  readonly requestFrame?: (callback: FrameRequestCallback) => number;
  readonly cancelFrame?: (id: number) => void;
  readonly platform?: Platform;
}

function createTitle(): HTMLElement {
  const title = document.createElement('h1');
  title.className = 'visually-hidden';
  title.textContent = APP_TITLE;
  return title;
}

/** 효과음 + 미리 만든 음성 파일(없으면 기기 내장 음성으로 대신) */
function createDefaultFeedback(getSettings: () => Settings): Feedback {
  const clips = createClipPlayer({ baseUrl: `${import.meta.env.BASE_URL}voice/` });
  return createFeedback(createSfx(), createClipSpeaker(clips, createSpeaker()), getSettings);
}

function windowViewport() {
  return { width: window.innerWidth, height: window.innerHeight };
}

function toTransition(event: KeyboardEvent): KeyTransition {
  return {
    type: event.type === 'keyup' ? 'keyup' : 'keydown',
    code: event.code,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
  };
}

function pointerIdOf(event: PointerEvent): number {
  return Number.isFinite(event.pointerId) ? event.pointerId : 0;
}

function pointOf(event: PointerEvent) {
  return { x: event.clientX, y: event.clientY };
}

function gamePointerOf(event: PointerEvent): GamePointer {
  return { ...pointOf(event), id: pointerIdOf(event), target: event.target };
}

/**
 * 앱 전체를 root에 그리고 화면 전환·잠금·나가기·입력을 연결한다. 반환된 함수를 부르면 정리한다.
 * 키 처리 순서(02-plan 통합 규칙 1): 나가기 판정에 먼저 → 확인 화면의 Enter → 놀이 입력.
 */
export function mountApp(root: HTMLElement, options: MountOptions = {}): () => void {
  const now = options.now ?? (() => performance.now());
  const random = options.random ?? Math.random;
  const requestFrame = options.requestFrame ?? ((cb) => window.requestAnimationFrame(cb));
  const cancelFrame = options.cancelFrame ?? ((id) => window.cancelAnimationFrame(id));
  const settings = createLiveSettings(
    options.storage === undefined ? getSafeStorage() : options.storage,
  );
  const feedback = options.feedback ?? createDefaultFeedback(settings.get);
  const screenLock = options.screenLock ?? createScreenLock();
  const gameContext: GameContext = {
    feedback,
    getSettings: settings.get,
    now,
    random,
    viewport: windowViewport,
  };
  const gameSlot = el('div', 'game-slot');
  const watcher = createExitWatcher(windowViewport);
  const ring = createHoldRing();
  const timeUp = createTimeUpScreen();
  const playTimer = createPlayTimer(now, () => dispatch({ type: 'TIME_UP' }));

  let state: AppState = INITIAL_APP_STATE;
  /** 지금 놀이. 놀이를 고르기 전에는 없다. */
  let game: Game | null = null;
  /** 고른 놀이를 만드는 방법 ("다시 놀기"는 같은 놀이를 처음부터 새로 시작한다) */
  let createGame = (): Game => createKeyboardGame(gameContext);
  let lastLock: LockStatus = screenLock.status();
  let frameId: number | null = null;
  /** 지금 화면이 나타난 시각 (확인·일시정지 화면의 입력 유예 계산용) */
  let screenShownAt = 0;
  /** Enter로 확인해도 되는지: Ctrl+Alt+P로 나가기를 했을 때만 (모서리 터치였다면 버튼만) */
  let enterMayConfirm = false;

  const settled = (): boolean => now() - screenShownAt >= ARRIVAL_GRACE_MS;
  const confirm = createExitConfirm(() => {
    if (settled()) {
      dispatch({ type: 'EXIT_CONFIRMED', now: now() });
    }
  });
  const home = createHomeScreen({
    platform: options.platform ?? detectPlatform(navigator.userAgent),
    onPlayKeyboard: () => {
      createGame = () => createKeyboardGame(gameContext);
      beginPlay({ type: 'START' });
    },
    onChooseCards: () => dispatch({ type: 'CHOOSE_CARDS' }),
    onOpenMenu: () => dispatch({ type: 'OPEN_MENU' }),
  });
  const category = createCategoryScreen({
    onChoose: (choice: CardChoice) => {
      if (isLocked(state) && !settled()) {
        return; // "다른 카드" 버튼을 누른 손이 그대로 분야까지 누르지 않게
      }
      createGame = () =>
        createCardsGame(gameContext, choice, () => dispatch({ type: 'CHANGE_CARDS' }));
      beginPlay({ type: 'START' });
    },
    onBack: () => dispatch({ type: 'CHOOSE_GAME' }),
  });
  const pauseOverlay = createPauseOverlay(() => {
    if (settled()) {
      beginPlay({ type: 'RESUME' });
    }
  });
  const menu = createParentMenu({
    settings,
    getStatus: () => ({ lock: lastLock, voice: feedback.hasVoice() ? 'available' : 'missing' }),
    onPlay: () => beginPlay({ type: 'START' }),
    onChooseGame: () => dispatch({ type: 'CHOOSE_GAME' }),
  });

  root.replaceChildren(
    createTitle(),
    createParentHint(),
    gameSlot,
    timeUp.element,
    createExitCornerMarker(),
    ring.element,
    home.element,
    category.element,
    pauseOverlay,
    confirm.element,
    menu.element,
  );

  /** 클릭·탭 처리 안에서 불린다: 전체화면 요청을 바로 보내야 사용자 동작으로 인정된다. */
  function beginPlay(event: AppEvent): void {
    feedback.unlock();
    armHistoryTrap(window);
    const entering = screenLock.enter();
    dispatch(event);
    void entering.then(
      (status) => {
        lastLock = status;
        // 전체화면을 거부당하면 창 모드로 놀지 않도록 일시정지 화면으로 (지원 안 하는 브라우저는 그대로 놀이).
        if (status.fullscreen === 'failed' && state.screen === 'playing') {
          dispatch({ type: 'FULLSCREEN_LOST' });
        }
      },
      () => undefined,
    );
  }

  function dispatch(event: AppEvent): void {
    const previous = state;
    state = reduceApp(state, event);
    if (state === previous) {
      return;
    }
    if (state.screen !== previous.screen) {
      screenShownAt = now();
    }
    render();
    onTransition(previous, state);
    scheduleFrame();
  }

  function replaceGame(next: Game | null): void {
    game?.destroy();
    game = next;
    gameSlot.replaceChildren(...(next ? [next.element] : []));
  }

  /** 다른 카드로 바꿔도 이어서 세고, 부모를 거쳐 다시 시작하면 처음부터 센다. */
  function updatePlayTimer(previous: AppState, next: AppState): void {
    if (next.screen === 'playing' && !isLocked(previous)) {
      playTimer.start(settings.get().playMinutes * MS_PER_MINUTE);
    } else if (isPlayTime(next)) {
      playTimer.resume();
    } else if (isLocked(next)) {
      playTimer.pause();
    } else {
      playTimer.stop();
    }
  }

  function endPlay(): void {
    replaceGame(null);
    feedback.silence();
    screenLock.allowSleep();
    timeUp.focus();
  }

  function onTransition(previous: AppState, next: AppState): void {
    updatePlayTimer(previous, next);
    if (previous.screen === 'playing') {
      game?.suspend();
    }
    // 일시정지·나가기 확인에서 돌아올 때는 하던 놀이를 이어 간다.
    if (next.screen === 'playing' && !RESUMABLE_FROM.has(previous.screen)) {
      replaceGame(createGame());
    }
    if (next.screen === 'confirmExit' && previous.screen !== 'confirmExit') {
      enterMayConfirm = watcher.chordHeld();
      watcher.markFired();
      confirm.show(windowViewport(), random, enterMayConfirm);
    }
    if (next.screen === 'parentMenu') {
      if (previous.screen === 'confirmExit') {
        watcher.reset();
        void screenLock.exit().catch(() => undefined);
      }
      menu.refresh(next.canReplay);
    }
    if (next.screen === 'timeUp') {
      endPlay();
    }
    if (next.screen === 'home') {
      replaceGame(null);
      home.focus();
    }
    if (next.screen === 'category') {
      category.focus();
    }
  }

  function render(): void {
    home.element.hidden = state.screen !== 'home';
    // 나가기를 묻는 동안에도 뒤에 그대로 보여 준다.
    const choosing =
      state.screen === 'category' ||
      (state.screen === 'confirmExit' && state.returnTo === 'category');
    category.element.hidden = !choosing;
    timeUp.element.hidden = !(
      state.screen === 'timeUp' ||
      (state.screen === 'confirmExit' && state.returnTo === 'timeUp')
    );
    category.setLocked(isLocked(state));
    // 다른 화면에 가려진 놀이의 버튼으로 Tab 초점이 가지 않게 한다.
    gameSlot.toggleAttribute('inert', state.screen !== 'playing');
    pauseOverlay.hidden = state.screen !== 'paused';
    menu.element.hidden = state.screen !== 'parentMenu';
    if (state.screen !== 'confirmExit') {
      confirm.hide();
    }
    if (!isLocked(state)) {
      ring.setProgress(0);
    }
  }

  /** 누르고 있는 것이 있거나 확인 화면일 때만 프레임을 돌린다 (태블릿 배터리 절약). */
  function scheduleFrame(): void {
    const needed = isLocked(state) && (state.screen === 'confirmExit' || watcher.isActive());
    if (frameId === null && needed) {
      frameId = requestFrame(onFrame);
    }
  }

  /** 매 프레임: 나가기 판정 진행, 확인 화면의 남은 시간. */
  function onFrame(): void {
    frameId = null;
    if (!isLocked(state)) {
      return;
    }
    const time = now();
    const reading = watcher.update(time);
    if (state.screen === 'confirmExit') {
      ring.setProgress(0);
      const secondsLeft = Math.ceil((state.deadline - time) / MS_PER_SECOND);
      confirm.setSecondsLeft(Math.max(0, secondsLeft));
      dispatch({ type: 'TICK', now: time });
    } else {
      ring.setProgress(reading.progress);
      if (reading.completed) {
        dispatch({ type: 'EXIT_HOLD_COMPLETED', now: time });
      }
    }
    scheduleFrame();
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    watcher.key(toTransition(event));
    scheduleFrame();
    if (state.screen === 'confirmExit') {
      const confirmsExit =
        CONFIRM_KEYS.has(event.code) && !event.repeat && enterMayConfirm && settled();
      if (confirmsExit) {
        dispatch({ type: 'EXIT_CONFIRMED', now: now() });
      }
      return;
    }
    if (state.screen === 'playing') {
      feedback.unlock();
      game?.handleKeyDown(event);
    }
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    watcher.key(toTransition(event));
    scheduleFrame();
  };
  const onWindowPointerDown = (event: PointerEvent): void => {
    watcher.pointerDown(pointerIdOf(event), pointOf(event));
    scheduleFrame();
  };
  const onPointerMove = (event: PointerEvent): void => {
    watcher.pointerMove(pointerIdOf(event), pointOf(event));
    scheduleFrame();
    if (state.screen === 'playing') {
      game?.handlePointerMove(gamePointerOf(event));
    }
  };
  const onPointerEnd = (event: PointerEvent): void => watcher.pointerUp(pointerIdOf(event));
  const onPointerUp = (event: PointerEvent): void => {
    onPointerEnd(event);
    if (state.screen === 'playing') {
      game?.handlePointerUp(gamePointerOf(event));
    }
  };
  const onPointerCancel = (event: PointerEvent): void => {
    onPointerEnd(event);
    game?.suspend(pointerIdOf(event));
  };
  const onGamePointerDown = (event: PointerEvent): void => {
    if (state.screen === 'playing') {
      feedback.unlock();
      game?.handlePointerDown(gamePointerOf(event));
    }
  };
  const onBlur = (): void => {
    watcher.reset();
    game?.suspend();
  };
  const onVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') {
      watcher.reset();
      feedback.silence();
    }
  };

  const windowListeners: ReadonlyArray<readonly [string, EventListener, boolean]> = [
    ['keydown', onKeyDown as EventListener, false],
    ['keyup', onKeyUp as EventListener, false],
    ['pointerdown', onWindowPointerDown as EventListener, true],
    ['pointermove', onPointerMove as EventListener, false],
    ['pointerup', onPointerUp as EventListener, false],
    ['pointercancel', onPointerCancel as EventListener, false],
    ['lostpointercapture', onPointerEnd as EventListener, false],
    ['blur', onBlur, false],
  ];
  windowListeners.forEach(([type, listener, capture]) =>
    window.addEventListener(type, listener, { capture }),
  );
  document.addEventListener('visibilitychange', onVisibilityChange);
  gameSlot.addEventListener('pointerdown', onGamePointerDown);
  const removeGuards = installGuards(window, () => isLocked(state));
  const stopLostListener = screenLock.onFullscreenLost(() => {
    watcher.reset();
    dispatch({ type: 'FULLSCREEN_LOST' });
  });
  const stopSettingsListener = settings.subscribe((current) => {
    if (!current.speechOn) {
      feedback.silence();
    }
  });

  render();

  return () => {
    windowListeners.forEach(([type, listener, capture]) =>
      window.removeEventListener(type, listener, { capture }),
    );
    document.removeEventListener('visibilitychange', onVisibilityChange);
    gameSlot.removeEventListener('pointerdown', onGamePointerDown);
    if (frameId !== null) {
      cancelFrame(frameId);
      frameId = null;
    }
    removeGuards();
    stopLostListener();
    stopSettingsListener();
    playTimer.stop();
    replaceGame(null);
    feedback.dispose();
    screenLock.dispose();
  };
}
