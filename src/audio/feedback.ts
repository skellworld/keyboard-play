import type { GlyphItem } from '../games/keyboard/sprites';
import type { Settings } from '../settings/settingsStore';
import type { Sfx } from './sfx';
import type { Speaker } from './speech';

/** 화면 반응에 맞춰 효과음·읽어주기를 내는 창구. 설정(soundOn, speechOn, volume)을 여기서 적용한다. */
export interface Feedback {
  glyph(items: readonly GlyphItem[]): void;
  burst(): void;
  /** 새 낱말 카드가 나왔다: 효과음과 함께 읽는다. */
  card(word: string): void;
  /** 낱말 다시 듣기: 읽기만 한다. */
  word(word: string): void;
  unlock(): void;
  /** 읽어주기를 바로 멈춘다 (읽어주기 끔, 화면 숨김). */
  silence(): void;
  /** 한국어 음성이 있는지 (부모 메뉴 표시용) */
  hasVoice(): boolean;
  dispose(): void;
}

export function createFeedback(
  sfx: Sfx,
  speaker: Pick<Speaker, 'speak' | 'stop' | 'hasVoice' | 'dispose'>,
  getSettings: () => Settings,
): Feedback {
  function pop(): void {
    const settings = getSettings();
    if (settings.soundOn) {
      sfx.play('pop', settings.volume);
    }
  }

  /** 소리는 하나만: 새로 읽으면 speaker가 앞의 소리를 끊는다. */
  function read(text: string): void {
    const settings = getSettings();
    if (settings.speechOn && text !== '') {
      speaker.speak(text, settings.volume);
    }
  }

  return {
    glyph(items) {
      pop();
      read(
        items
          .map(({ info }) => info.speech)
          .filter((speech) => speech !== '')
          .join(' '),
      );
    },
    card(word) {
      pop();
      read(word);
    },
    word(word) {
      read(word);
    },
    burst() {
      const settings = getSettings();
      if (settings.soundOn) {
        sfx.play('sparkle', settings.volume);
      }
    },
    unlock() {
      // 소리를 끈 상태에서는 오디오 장치를 붙잡지 않는다.
      if (getSettings().soundOn) {
        sfx.unlock();
      }
    },
    silence() {
      speaker.stop();
    },
    hasVoice() {
      return speaker.hasVoice();
    },
    dispose() {
      sfx.dispose();
      speaker.dispose();
    },
  };
}
