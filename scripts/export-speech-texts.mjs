// 앱의 글자 표(src/games/keyboard/glyphs.ts)와 낱말 카드 목록(src/games/cards/cardData.ts)에서
// 읽어줄 문장 목록을 뽑아 음성 생성 스크립트가 읽을 tools/tts/texts.json으로 쓴다.
// Node 24는 TypeScript 파일을 타입만 지우고 바로 실행할 수 있다.
// 실행: npm run voice:texts
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { voiceClipFile } from '../src/audio/voiceClips.ts';
import { WORD_CARDS } from '../src/games/cards/cardData.ts';
import { allSpeechTexts } from '../src/games/keyboard/glyphs.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'tools', 'tts', 'texts.json');

const texts = new Set([...allSpeechTexts(), ...WORD_CARDS.map(({ word }) => word)]);
const items = [...texts].map((text) => ({ text, file: voiceClipFile(text) }));
await writeFile(OUTPUT, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
process.stdout.write(`문장 ${items.length}개 → tools/tts/texts.json\n`);
