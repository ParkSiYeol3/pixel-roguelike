import type { Theme } from '../game/area'
import { isWalkable, neighborAt, type GameMap, type Position } from '../game/map'

/** 빨강, 초록, 파랑의 밝기. 1이면 그림의 원래 색이다. */
type Rgb = readonly [number, number, number]

export type Lamp = Position & {
  /** 벽에 걸린 횃불, 벽에서 흐르는 물, 나뭇잎 사이로 드는 햇빛 */
  readonly kind: 'torch' | 'slime' | 'sun'
}

const LAMP_KINDS: Record<Theme, Lamp['kind']> = { cellar: 'torch', cave: 'slime', forest: 'sun' }

/** 불빛이 닿지 않는 곳의 밝기. 적을 놓치지 않을 만큼은 밝아야 한다. */
const AMBIENT: Record<Theme, Rgb> = {
  cellar: [0.66, 0.6, 0.78],
  forest: [0.76, 0.86, 0.88],
  cave: [0.78, 0.7, 0.96],
}

const LAMP_LIGHT: Record<Lamp['kind'], Rgb> = {
  torch: [0.6, 0.5, 0.2],
  slime: [0.1, 0.3, 0.45],
  sun: [0.4, 0.25, 0.1],
}

/** 불빛이 닿는 거리(칸) */
const LAMP_REACH = 5
/** 불빛끼리 떨어지는 거리(칸) */
const LAMP_GAP = 6
/** 벽에 붙은 바닥의 밝기. 구석이 어두우면 벽이 솟아 보인다. */
const CORNER_SHADE = 0.8

/** 아래 칸이 바닥이라 앞면이 보이는 벽 */
export function isFace(map: GameMap, cell: Position): boolean {
  return !isWalkable(map, cell) && isWalkable(map, neighborAt(cell, 'down'))
}

/** 불빛을 놓을 자리를 고른다. 위에서부터 훑으면서, 이미 고른 자리와 가까우면 건너뛴다. */
export function findLamps(map: GameMap, theme: Theme): readonly Lamp[] {
  const kind = LAMP_KINDS[theme]
  const lamps: Lamp[] = []

  map.tiles.forEach((row, y) =>
    row.forEach((_, x) => {
      const cell = { x, y }
      const isSpot =
        kind === 'sun'
          ? isWalkable(map, cell)
          : // 벽의 끝보다 가운데에 거는 편이 자연스럽다.
            [x - 1, x, x + 1].every((near) => isFace(map, { x: near, y }))
      const isApart = lamps.every((lamp) => Math.hypot(lamp.x - x, lamp.y - y) >= LAMP_GAP)
      if (isSpot && isApart) lamps.push({ ...cell, kind })
    }),
  )
  return lamps
}

/** 벽에 걸린 불빛은 그 벽이 부서지면 사라진다. */
export function keepLamps(map: GameMap, lamps: readonly Lamp[]): readonly Lamp[] {
  return lamps.filter((lamp) => lamp.kind === 'sun' || !isWalkable(map, lamp))
}

/**
 * 칸의 네 모서리마다 색을 구한다. 이웃한 칸끼리 모서리의 색이 같아서, 밝기가 끊기지 않고 이어진다.
 * 돌려주는 함수의 x, y는 칸이 아니라 모서리의 자리다. 칸의 왼쪽 위 모서리는 칸과 번호가 같다.
 */
export function createLight(map: GameMap, theme: Theme, lamps: readonly Lamp[]) {
  return (x: number, y: number): number => {
    const light = [...AMBIENT[theme]]
    for (const lamp of lamps) {
      // 벽에 걸린 불빛은 벽의 앞쪽만 비춘다.
      if (lamp.kind !== 'sun' && y < lamp.y) continue

      const distance = Math.hypot(lamp.x + 0.5 - x, lamp.y + 1 - y)
      const strength = Math.max(0, 1 - distance / LAMP_REACH)
      LAMP_LIGHT[lamp.kind].forEach((amount, i) => (light[i]! += amount * strength))
    }

    const isCorner = [
      { x: x - 1, y: y - 1 },
      { x, y: y - 1 },
      { x: x - 1, y },
      { x, y },
    ].some((cell) => !isWalkable(map, cell))
    return toColor(light.map((amount) => amount * (isCorner ? CORNER_SHADE : 1)))
  }
}

function toColor(light: readonly number[]): number {
  return light.reduce((color, amount) => color * 256 + Math.round(Math.min(1, amount) * 255), 0)
}
