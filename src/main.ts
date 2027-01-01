import Phaser from 'phaser'
import { newGame, type GameState } from './game/state'
import { lockZoom } from './input/lockZoom'
import { parseSeed } from './input/parseSeed'
import { listenTouchPad } from './input/touchPad'
import { DungeonScene } from './scenes/DungeonScene'
import { fitView } from './scenes/fitView'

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
document.querySelector('#start')!.addEventListener('click', () => scene.begin())
document.querySelector('#restart')!.addEventListener('click', () => scene.restartIfOver())
document.querySelector<HTMLElement>('#mute')!.addEventListener('click', (event) => {
  scene.toggleMute()
  // 버튼에 포커스가 남아 있으면, 카드를 닫으려고 누른 Enter가 버튼을 또 누른다.
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.blur()
})

listenTouchPad((direction) => scene.move(direction))
lockZoom()

const mapArea = document.querySelector<HTMLElement>('#game')!
const { zoom, width, height } = fitView(mapArea.clientWidth, mapArea.clientHeight)

const game = new Phaser.Game({
  parent: mapArea,
  width,
  height,
  // 배경은 페이지의 색이 비치게 한다.
  transparent: true,
  pixelArt: true,
  scale: { zoom, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene,
})

// 창의 크기뿐 아니라 옆에 있는 칸의 높이가 바뀔 때도 맵의 자리가 달라져서, 창 대신 맵의 자리를 지켜본다.
new ResizeObserver(() => {
  const { zoom, width, height } = fitView(mapArea.clientWidth, mapArea.clientHeight)
  game.scale.setZoom(zoom).resize(width, height)
}).observe(mapArea)
