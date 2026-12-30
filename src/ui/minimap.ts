import { isWalkable, type Position } from '../game/map'
import { isExitLocked, type GameState } from '../game/state'

const canvas = document.querySelector<HTMLCanvasElement>('#minimap')!

const COLORS = {
  floor: '#5a6988',
  item: '#63c74d',
  chest: '#fee761',
  exit: '#feae34',
  lockedExit: '#8b9bb4',
  enemy: '#e43b44',
  player: '#ffffff',
}

/** 맵 전체를 한 칸에 1px로 그린다. 크기는 CSS에서 키운다. 좁은 화면에서만 보인다. */
export function drawMinimap(state: GameState) {
  const { map, items, exit, enemies, player } = state
  canvas.width = map.width
  canvas.height = map.height
  const context = canvas.getContext('2d')
  if (!context) return

  const paint = ({ x, y }: Position, color: string, size = 1) => {
    context.fillStyle = color
    context.fillRect(x - (size - 1) / 2, y - (size - 1) / 2, size, size)
  }

  map.tiles.forEach((row, y) =>
    row.forEach((_, x) => isWalkable(map, { x, y }) && paint({ x, y }, COLORS.floor)),
  )
  paint(exit, isExitLocked(state) ? COLORS.lockedExit : COLORS.exit)
  items.forEach((item) => paint(item, item.kind === 'chest' ? COLORS.chest : COLORS.item))
  enemies.forEach((enemy) => paint(enemy, COLORS.enemy, enemy.kind === 'boss' ? 3 : 1))
  paint(player, COLORS.player)
}
