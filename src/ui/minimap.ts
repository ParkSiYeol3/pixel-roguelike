import { isWalkable, type Position } from '../game/map'
import type { GameState } from '../game/state'

const canvas = document.querySelector<HTMLCanvasElement>('#minimap')!

const COLORS = {
  floor: '#5a6988',
  item: '#63c74d',
  exit: '#feae34',
  enemy: '#e43b44',
  player: '#ffffff',
}

/** 맵 전체를 한 칸에 1px로 그린다. 크기는 CSS에서 키운다. 좁은 화면에서만 보인다. */
export function drawMinimap({ map, items, exit, enemies, player }: GameState) {
  canvas.width = map.width
  canvas.height = map.height
  const context = canvas.getContext('2d')
  if (!context) return

  const paint = ({ x, y }: Position, color: string) => {
    context.fillStyle = color
    context.fillRect(x, y, 1, 1)
  }

  map.tiles.forEach((row, y) =>
    row.forEach((_, x) => isWalkable(map, { x, y }) && paint({ x, y }, COLORS.floor)),
  )
  items.forEach((item) => paint(item, COLORS.item))
  paint(exit, COLORS.exit)
  enemies.forEach((enemy) => paint(enemy, COLORS.enemy))
  paint(player, COLORS.player)
}
