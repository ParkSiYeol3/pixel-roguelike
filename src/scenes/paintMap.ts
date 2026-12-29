import Phaser from 'phaser'
import type { Theme } from '../game/area'
import { isWalkable, neighborAt, type GameMap, type Position } from '../game/map'
import { THEME_LOOKS, TILE_SIZE, type TileImage } from './tiles'

/** 벽 테두리의 두께(px) */
const EDGE = 2

/** 지역의 바닥과 벽을 container에 그린다. 지역이 바뀔 때만 부른다. */
export function paintMap(container: Phaser.GameObjects.Container, map: GameMap, theme: Theme) {
  const { scene } = container
  const look = THEME_LOOKS[theme]
  const { wall } = look
  const shapes = scene.add.graphics()

  container.removeAll(true)
  container.add(shapes)

  const addTile = (cell: Position, { sheet, frame }: TileImage, tint = 0xffffff) =>
    container.add(
      scene.add
        .image(cell.x * TILE_SIZE, cell.y * TILE_SIZE, sheet, frame)
        .setOrigin(0)
        .setTint(tint),
    )

  /** 아래 칸이 바닥인 벽은 앞면이 보인다. */
  const isFace = (cell: Position) =>
    !isWalkable(map, cell) && isWalkable(map, neighborAt(cell, 'down'))
  /** 벽의 윗면. 맵 밖도 윗면으로 본다. */
  const isTop = (cell: Position) => !isWalkable(map, cell) && !isFace(cell)

  map.tiles.forEach((row, y) => {
    row.forEach((tile, x) => {
      const cell = { x, y }

      if (tile === 'floor') {
        const isShaded = look.shadedFloor && isFace(neighborAt(cell, 'up'))
        addTile(cell, isShaded ? look.shadedFloor : pick(look.floors, cell))
        return
      }
      if (wall.kind === 'trees') {
        shapes.fillStyle(wall.ground).fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE)
        addTile(cell, pick(wall.trees, cell))
        return
      }
      if (isFace(cell)) {
        addTile(cell, pick(wall.face, cell), wall.faceTint)
        return
      }
      shapes.fillStyle(wall.top).fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE)
      shapes.fillStyle(wall.edge)
      paintEdges(shapes, cell, isTop)
    })
  })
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
