import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Phaser의 원본 소스는 묶을 때 이 이름들을 정해 줘야 한다. Phaser가 배포 파일을 만들 때와 같은 값이다.
const phaserFlags = {
  'typeof CANVAS_RENDERER': 'true',
  'typeof WEBGL_RENDERER': 'true',
  'typeof WEBGL_DEBUG': 'false',
  'typeof FEATURE_SOUND': 'true',
  global: 'globalThis',
}

export default defineConfig({
  resolve: {
    alias: [
      { find: /^phaser$/, replacement: fileURLToPath(new URL('phaser-core.js', import.meta.url)) },
    ],
  },
  define: phaserFlags,
  // 핵심만 모아도 Phaser 하나가 500kB를 넘는다. 게임을 시작하려면 어차피 다 필요해서 나누지 않는다.
  build: { chunkSizeWarningLimit: 1000 },
  // 원본 소스는 CommonJS라서, 개발 서버에서도 미리 묶어야 브라우저가 읽을 수 있다.
  optimizeDeps: {
    include: ['phaser'],
    rolldownOptions: { transform: { define: phaserFlags } },
  },
})
