import Phaser from 'phaser'
import type { Theme } from '../game/area'
import {
  isSamePosition,
  isWalkable,
  neighborAt,
  type GameMap,
  type Position,
} from '../game/map'
import { createLight, isFace, type Lamp } from './light'
import {
  SHADOW_COLOR,
  SLIME_TILE,
  THEME_LOOKS,
  TILE_SIZE,
  TORCH_WALL_TILE,
  type TileImage,
} from './tiles'

/** 벽 테두리의 두께(px) */
const EDGE = 2
/** 벽이 바닥에 드리우는 그림자. 벽에서 멀어질수록 옅어진다. */
const SHADOW_STEPS = [0.34, 0.22, 0.1]
const SHADOW_STEP = 2

/** 지역의 바닥과 벽을 container에 그린다. 지역이 바뀌거나 벽이 부서졌을 때만 부른다. */
export function paintMap(
  container: Phaser.GameObjects.Container,
  map: GameMap,
  theme: Theme,
  lamps: readonly Lamp[],
) {
  const { scene } = container
  const look = THEME_LOOKS[theme]
  const { wall } = look
  const shapes = scene.add.graphics()
  const shadows = scene.add.graphics()
  const lightAt = createLight(map, theme, lamps)

  container.removeAll(true)
  container.add(shapes)

  const addTile = ({ x, y }: Position, { sheet, frame }: TileImage) => {
    const image = scene.add.image(x * TILE_SIZE, y * TILE_SIZE, sheet, frame).setOrigin(0)
    container.add(image)
    return image
  }
  /** 모서리마다 다른 밝기를 입혀서, 칸의 경계 없이 빛이 번지게 한다. */
  const addLitTile = (cell: Position, tile: TileImage, tint = 0xffffff) => {
    const { x, y } = cell
    const corner = (dx: number, dy: number) => multiply(lightAt(x + dx, y + dy), tint)
    addTile(cell, tile).setTint(corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1))
  }

  /** 벽의 윗면. 맵 밖도 윗면으로 본다. */
  const isTop = (cell: Position) => !isWalkable(map, cell) && !isFace(map, cell)

  map.tiles.forEach((row, y) => {
    row.forEach((tile, x) => {
      const cell = { x, y }

      if (tile !== 'wall') {
        const isShaded = look.shadedFloor && isFace(map, neighborAt(cell, 'up'))
        if (tile === 'rubble') look.rubble.forEach((layer) => addLitTile(cell, layer))
        else addLitTile(cell, isShaded ? look.shadedFloor : pick(look.floors, cell))
        if (wall.kind === 'trees') paintTreeShadow(shadows, map, cell)
        else paintWallShadow(shadows, map, cell)
        return
      }
      if (wall.kind === 'trees') {
        shapes.fillStyle(wall.ground).fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE)
        addTile(cell, pick(wall.trees, cell))
        return
      }
      if (isFace(map, cell)) {
        const lamp = lamps.find((lamp) => isSamePosition(lamp, cell))
        if (lamp?.kind === 'slime') addTile(cell, SLIME_TILE)
        else addLitTile(cell, lamp ? TORCH_WALL_TILE : pick(wall.face, cell), wall.faceTint)
        return
      }
      shapes.fillStyle(wall.top).fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE)
      shapes.fillStyle(wall.edge)
      paintEdges(shapes, cell, isTop)
    })
  })
  container.add(shadows)
}

/** 빛이 왼쪽 위에서 들어온다고 보고, 위쪽 벽과 왼쪽 벽의 그림자를 그린다. */
function paintWallShadow(shapes: Phaser.GameObjects.Graphics, map: GameMap, cell: Position) {
  const [x, y] = [cell.x * TILE_SIZE, cell.y * TILE_SIZE]
  const hasWall = (direction: 'up' | 'left') => !isWalkable(map, neighborAt(cell, direction))

  SHADOW_STEPS.forEach((alpha, i) => {
    shapes.fillStyle(SHADOW_COLOR, alpha)
    if (hasWall('up')) shapes.fillRect(x, y + i * SHADOW_STEP * 2, TILE_SIZE, SHADOW_STEP * 2)
    if (hasWall('left')) shapes.fillRect(x + i * SHADOW_STEP, y, SHADOW_STEP, TILE_SIZE)
  })
}

/** 위 칸이 나무면 나무 밑동의 둥근 그림자를 그린다. */
function paintTreeShadow(shapes: Phaser.GameObjects.Graphics, map: GameMap, cell: Position) {
  if (isWalkable(map, neighborAt(cell, 'up'))) return
  const [x, y] = [cell.x * TILE_SIZE + TILE_SIZE / 2, cell.y * TILE_SIZE]
  shapes.fillStyle(SHADOW_COLOR, 0.16).fillEllipse(x + 2, y + 1, 18, 12)
  shapes.fillStyle(SHADOW_COLOR, 0.2).fillEllipse(x + 1, y, 14, 8)
}

/** 두 색을 겹쳐 입힌 색 */
function multiply(a: number, b: number): number {
  return [16, 8, 0].reduce((color, shift) => {
    const amount = (((a >> shift) & 255) * ((b >> shift) & 255)) / 255
    return color + (Math.round(amount) << shift)
  }, 0)
}

/** 벽 윗면이 끝나는 쪽에 밝은 테두리를 그려서 높이가 느껴지게 한다. */
function paintEdges(
  shapes: Phaser.GameObjects.Graphics,
  { x, y }: Position,
  isTop: (cell: Position) => boolean,
) {
  for (const dy of [-1, 0, 1]) {
    for (const dx of [-1, 0, 1]) {
      if (isTop({ x: x + dx, y: y + dy })) continue
      shapes.fillRect(
        x * TILE_SIZE + (dx === 1 ? TILE_SIZE - EDGE : 0),
        y * TILE_SIZE + (dy === 1 ? TILE_SIZE - EDGE : 0),
        dx === 0 ? TILE_SIZE : EDGE,
        dy === 0 ? TILE_SIZE : EDGE,
      )
    }
  }
}

/** 칸 위치로 정하므로, 같은 맵은 언제 그려도 같은 모습이다. */
function pick<T>(options: readonly T[], { x, y }: Position): T {
  // 옆 칸과 규칙적으로 이어지면 무늬가 줄지어 보이므로, 비트를 여러 번 섞는다.
  let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
  hash ^= hash >>> 16
  return options[(hash >>> 0) % options.length]!
}
