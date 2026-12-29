import Phaser from 'phaser'
import { MAP_HEIGHT, MAP_WIDTH } from './game/map'
import { newGame, type GameState } from './game/state'
import { parseSeed } from './input/parseSeed'
import { DungeonScene } from './scenes/DungeonScene'
import { TILE_SIZE } from './scenes/tiles'
import { setupJobPicker } from './ui/jobPicker'

const seedLink = document.querySelector<HTMLAnchorElement>('#seed')!

/** 주소에 시드가 있으면 다시 시작해도 같은 맵, 없으면 시작할 때마다 새 맵이 나온다. */
function startNewGame(): GameState {
  // 시드를 고르는 일만 Math.random에 맡긴다. 맵은 이 시드로만 정해진다.
  const seed = parseSeed(location.search) ?? Math.floor(Math.random() * 1_000_000)

  // 누르면 주소에 시드가 붙어서, 같은 맵을 다시 열거나 공유할 수 있다.
  seedLink.textContent = `시드 ${seed}`
  seedLink.href = `?seed=${seed}`

  return newGame(seed)
}

const scene = new DungeonScene(startNewGame)
setupJobPicker((job) => scene.pickJob(job))
document.querySelector('#restart')!.addEventListener('click', () => scene.restartIfOver())
document.querySelector<HTMLElement>('#mute')!.addEventListener('click', (event) => {
  scene.toggleMute()
  // 버튼에 포커스가 남아 있으면, 카드를 닫으려고 누른 Enter가 버튼을 또 누른다.
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.blur()
})

const game = new Phaser.Game({
  parent: 'game',
  width: MAP_WIDTH * TILE_SIZE,
  height: MAP_HEIGHT * TILE_SIZE,
  // 배경은 페이지의 색이 비치게 한다.
  transparent: true,
  pixelArt: true,
  scale: {
    // 창에 들어가는 가장 큰 정수 배율로 키운다. 1.5배 같은 배율은 픽셀 크기가 고르지 않다.
    zoom: Phaser.Scale.MAX_ZOOM,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene,
})

window.addEventListener('resize', () => game.scale.setMaxZoom())
