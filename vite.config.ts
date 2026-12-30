import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

/**
 * GitHub Pages는 https://<사용자>.github.io/<저장소>/ 아래에서 열린다.
 * 배포 워크플로(.github/workflows/deploy.yml)가 저장소 이름으로 BASE_PATH를 넣어 준다.
 */
const base = process.env.BASE_PATH ?? '/';

const BRAND_BACKGROUND = '#fff4e6';

export default defineConfig({
  base,
  server: { port: 5173, strictPort: true },
  plugins: [
    VitePWA({
      // 새 버전은 다음 실행 때 적용된다 (놀이 도중 페이지가 새로고침되어 전체화면이 풀리는 일 없게).
      registerType: 'autoUpdate',
      injectRegister: 'script',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon-180.png'],
      manifest: {
        name: '아이 놀이방',
        short_name: '아이 놀이방',
        description: '키보드 놀이와 낱말 카드를 골라 노는 아이용 놀이방',
        lang: 'ko',
        dir: 'ltr',
        start_url: '.',
        scope: '.',
        display: 'fullscreen',
        orientation: 'any',
        background_color: BRAND_BACKGROUND,
        theme_color: BRAND_BACKGROUND,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // 앱 전체(글꼴, 음성, 낱말 카드 사진 포함)를 처음 열 때 저장해 두고 오프라인에서 쓴다.
        globPatterns: ['**/*.{js,css,html,woff2,svg,png,ogg,webp}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    // 글꼴 검사(cardData.test.ts)가 fonts.css의 실제 내용을 읽을 수 있게 한다.
    css: true,
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/main.ts'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
