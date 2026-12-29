import {
  ENEMY_COUNT,
  ENEMY_SIGHT,
  enemyKinds,
  POTION_COUNT,
} from './balance'
import { createEnemy, type Enemy } from './enemy'
import { distanceBetween, type GameMap, type Position } from './map'
import { generateCave } from './maps/cave'
import { generateCellar } from './maps/cellar'
import { generateForest } from './maps/forest'
import { floorCells, reachableFrom } from './maps/region'
import { createRng, randomInt, type Rng } from './rng'

export type Theme = 'cellar' | 'forest' | 'cave'

/** 새 컨셉은 여기에 맵 만드는 함수를 추가하면 된다. */
const GENERATORS: Record<Theme, (rng: Rng) => GameMap> = {
  cellar: (rng) => generateCellar(rng).map,
  forest: generateForest,
  cave: generateCave,
}
const THEMES = Object.keys(GENERATORS) as Theme[]

export type Actor = Position & { readonly hp: number; readonly attack: number }

export type Item = Position & { readonly kind: 'potion' | 'whetstone' }

/** 플레이어가 지나가는 지역 하나 */
export type Area = {
  readonly theme: Theme
  readonly map: GameMap
  readonly start: Position
  readonly exit: Position
  readonly enemies: readonly Enemy[]
  readonly items: readonly Item[]
}

/**
 * 시드와 지역 번호가 같으면 항상 같은 지역이 나온다.
 * 첫 지역은 성 지하이고, 그다음부터는 바로 앞과 다른 컨셉이 나온다.
 */
export function createArea(seed: number, areaNumber: number, previousTheme?: Theme): Area {
  // 지역마다 시드를 멀리 떨어뜨려서 다른 맵이 나오게 한다.
  const rng = createRng(seed + (areaNumber - 1) * 0x9e3779b9)
  const theme = previousTheme
    ? pickOne(rng, THEMES.filter((other) => other !== previousTheme))
    : 'cellar'
  const map = GENERATORS[theme](rng)

  // 아무 칸에서나 가장 먼 칸은 맵의 한쪽 끝이다. 거기서 시작하고, 다시 가장 먼 칸에 출구를 둔다.
  const start = farthest(map, pickOne(rng, floorCells(map)))
  const cells = reachableFrom(map, start)
  const exit = farthest(map, start)
  const isFree = (cell: Position) => distanceBetween(cell, exit) > 0

  const enemySpots = pickSpread(
    rng,
    // 시작하자마자 쫓아오지 않도록 떨어뜨려 놓는다.
    cells.filter((cell) => isFree(cell) && cell.distance > ENEMY_SIGHT + 1),
    ENEMY_COUNT,
    4,
  )
  const itemSpots = pickSpread(
    rng,
    cells.filter((cell) => isFree(cell) && cell.distance > 3),
    POTION_COUNT,
    8,
  )

  const kinds = enemyKinds(areaNumber)

  return {
    theme,
    map,
    start,
    exit,
    enemies: enemySpots.map((spot, i) => createEnemy(i, kinds[i]!, areaNumber, spot)),
    items: itemSpots.map((spot) => ({ ...spot, kind: 'potion' })),
  }
}

function farthest(map: GameMap, from: Position): Position {
  const { x, y } = reachableFrom(map, from).at(-1)!
  return { x, y }
}

function pickOne<T>(rng: Rng, options: readonly T[]): T {
  return options[randomInt(rng, 0, options.length - 1)]!
}

/** 서로 minGap칸 이상 떨어진 칸을 count개까지 랜덤으로 고른다. */
function pickSpread(
  rng: Rng,
  candidates: readonly Position[],
  count: number,
  minGap: number,
): readonly Position[] {
  const picked: Position[] = []
  let left = candidates

  while (picked.length < count && left.length > 0) {
    const { x, y } = pickOne(rng, left)
    picked.push({ x, y })
    left = left.filter((cell) => distanceBetween(cell, { x, y }) >= minGap)
  }
  return picked
}
