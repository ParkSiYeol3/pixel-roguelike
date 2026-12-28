import Phaser from 'phaser'
import { newGame } from './game/newGame'
import { parseSeed } from './input/parseSeed'
import { DungeonScene, TILE_SIZE } from './scenes/DungeonScene'

// 시드를 고르는 일만 Math.random에 맡긴다. 맵은 이 시드로만 정해진다.
const seed = parseSeed(location.search) ?? Math.floor(Math.random() * 1_000_000)
const state = newGame(seed)

const game = new Phaser.Game({
  parent: 'game',
  width: state.map.width * TILE_SIZE,
  height: state.map.height * TILE_SIZE,
  backgroundColor: '#111111',
  pixelArt: true,
  scale: {
    // 창에 들어가는 가장 큰 정수 배율로 키운다. 1.5배 같은 배율은 픽셀 크기가 고르지 않다.
    zoom: Phaser.Scale.MAX_ZOOM,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: new DungeonScene(state),
})

window.addEventListener('resize', () => game.scale.setMaxZoom())

// 누르면 주소에 시드가 붙어서, 같은 맵을 다시 열거나 공유할 수 있다.
const seedLink = document.querySelector<HTMLAnchorElement>('#seed')!
seedLink.textContent = `시드 ${seed}`
seedLink.href = `?seed=${seed}`
