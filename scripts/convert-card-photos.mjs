// 낱말 카드 사진 만들기: 받은 사진을 가운데 정사각형으로 잘라 1080px WebP로 바꾼다.
// 실행: npm run photos -- <사진 폴더>   (파일 이름은 카드 id: dog.jpg, police-car.png …)
// 결과: public/cards/<id>.webp   출처는 src/games/cards/credits.json에 직접 적는다.
import { Buffer } from 'node:buffer';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.join(ROOT, 'public', 'cards');
const SIZE_PX = 1080;
const QUALITY = 0.8;
/** 읽히는 번호판과 등록 번호 자리들: 결과 사진 위의 [왼쪽, 위, 너비, 높이] px. 이 사진들을 바꾸면 함께 고친다. */
const BLURRED_NUMBERS = {
  ambulance: [[0, 790, 88, 84]],
  bus: [[744, 904, 110, 80]],
  car: [[1030, 612, 50, 90]],
  convertible: [[0, 630, 100, 142]],
  crane: [[0, 888, 76, 68]],
  'double-decker-bus': [[796, 788, 78, 36]],
  'garbage-truck': [[116, 632, 54, 42]],
  'ladder-truck': [
    [854, 784, 52, 38],
    [1010, 670, 42, 24],
  ],
  'mixer-truck': [[900, 760, 106, 80]],
  motorboat: [[478, 472, 88, 48]],
  'school-bus': [[88, 866, 80, 54]],
  snowplow: [[262, 536, 80, 76]],
  truck: [[108, 786, 170, 84]],
};
const PAGE_URL = 'http://card-photos.localhost/';

const sourceDir = process.argv[2];
if (!sourceDir) {
  process.stderr.write('사진 폴더를 적어 주세요: npm run photos -- <사진 폴더>\n');
  process.exit(1);
}

/** 브라우저 안에서 실행된다. 잘라 줄인 WebP를 base64로 돌려준다. */
async function convertInPage({ url, size, quality, blurred }) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    return null;
  }
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  const left = (image.naturalWidth - side) / 2;
  const top = (image.naturalHeight - side) / 2;
  context.drawImage(image, left, top, side, side, 0, 0, size, size);
  for (const area of blurred) {
    context.save();
    context.beginPath();
    context.rect(...area);
    context.clip();
    context.filter = 'blur(16px)';
    // 사진 끝에서는 흐린 그림이 반투명해져 번호가 비치므로 두 번 겹친다.
    context.drawImage(canvas, 0, 0);
    context.drawImage(canvas, 0, 0);
    context.restore();
  }
  return { side, base64: canvas.toDataURL('image/webp', quality).split(',')[1] };
}

const entries = await readdir(sourceDir, { withFileTypes: true });
const files = entries
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name)
  .sort();
await mkdir(OUTPUT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  // 인터넷에 나가지 않는다: 이 페이지의 모든 요청에 폴더의 파일로 답한다.
  await page.route('**/*', async (route) => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
    if (name === '') {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
    } else if (files.includes(name)) {
      await route.fulfill({ body: await readFile(path.join(sourceDir, name)) });
    } else {
      await route.abort();
    }
  });
  await page.goto(PAGE_URL);
  for (const file of files) {
    const id = path.parse(file).name;
    const converted = await page.evaluate(convertInPage, {
      url: PAGE_URL + encodeURIComponent(file),
      size: SIZE_PX,
      quality: QUALITY,
      blurred: BLURRED_NUMBERS[id] ?? [],
    });
    if (!converted) {
      process.stderr.write(`그림으로 읽을 수 없어 건너뜀: ${file}\n`);
      process.exitCode = 1;
      continue;
    }
    const { side, base64 } = converted;
    const webp = Buffer.from(base64, 'base64');
    await writeFile(path.join(OUTPUT_DIR, `${id}.webp`), webp);
    const note = side < SIZE_PX ? ` (원본이 작음: ${side}px)` : '';
    process.stdout.write(`만듦: ${id}.webp ${Math.round(webp.length / 1024)}KB${note}\n`);
  }
} finally {
  await browser.close();
}
