import Phaser from 'phaser'
import { TEST_LEVEL } from './game/level'
import { DungeonScene, TILE_SIZE } from './scenes/DungeonScene'

const game = new Phaser.Game({
  parent: 'game',
  width: TEST_LEVEL[0]!.length * TILE_SIZE,
  height: TEST_LEVEL.length * TILE_SIZE,
  backgroundColor: '#111111',
  pixelArt: true,
  scale: {
    // 창에 들어가는 가장 큰 정수 배율로 키운다. 1.5배 같은 배율은 픽셀 크기가 고르지 않다.
    zoom: Phaser.Scale.MAX_ZOOM,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: DungeonScene,
})

window.addEventListener('resize', () => game.scale.setMaxZoom())
