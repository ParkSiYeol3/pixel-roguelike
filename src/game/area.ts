import { BOSS_SIGHT, ENEMY_SIGHT, enemyKinds, POTION_COUNT } from './balance'
import { createEnemy, type Enemy } from './enemy'
import { distanceBetween, type GameMap, type Position } from './map'
import { generateCave } from './maps/cave'
import { generateCellar } from './maps/cellar'
import { generateForest } from './maps/forest'
import { floorCells, reachableFrom } from './maps/region'
import { monsterAt } from './monster'
import { createRng, randomInt, type Rng } from './rng'

export type Theme = 'cellar' | 'forest' | 'cave'

/** 새 컨셉은 여기에 맵 만드는 함수를 추가하면 된다. */
const GENERATORS: Record<Theme, (rng: Rng) => GameMap> = {
  cellar: (rng) => generateCellar(rng).map,
  forest: generateForest,
  cave: generateCave,
}
const THEMES = Object.keys(GENERATORS) as Theme[]

/** 적끼리 떨어지는 거리(칸) */
const ENEMY_GAP = 4

export type Actor = Position & { readonly hp: number; readonly attack: number }

/** potion: 물약, whetstone: 숫돌, chest: 보스가 떨어뜨리는 상자 */
export type Item = Position & { readonly kind: 'potion' | 'whetstone' | 'chest' }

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

  const kinds = enemyKinds(areaNumber)
  const hasBoss = kinds.includes('boss')
  const bossSpots = hasBoss ? [bossSpot(map, start, exit)] : []
  const enemySpots = [
    ...bossSpots,
    ...pickSpread(
      rng,
      // 시작하자마자 쫓아오지 않도록 떨어뜨려 놓는다.
      cells.filter(
        (cell) =>
          isFree(cell) &&
          cell.distance > ENEMY_SIGHT + 1 &&
          bossSpots.every((spot) => distanceBetween(spot, cell) >= ENEMY_GAP),
      ),
      kinds.length - bossSpots.length,
      ENEMY_GAP,
    ),
  ]
  const itemSpots = pickSpread(
    rng,
    cells.filter((cell) => isFree(cell) && cell.distance > 3),
    POTION_COUNT,
    8,
  )

  return {
    theme,
    map,
    start,
    exit,
    enemies: placeEnemies(rng, theme, areaNumber, enemySpots),
    items: itemSpots.map((spot) => ({ ...spot, kind: 'potion' })),
  }
}

/** 자리마다 몬스터를 놓는다. 어느 속성이 몇 마리인지는 고르고, 어디에 있는지만 지역마다 다르다. */
function placeEnemies(
  rng: Rng,
  theme: Theme,
  areaNumber: number,
  spots: readonly Position[],
): readonly Enemy[] {
  const kinds = enemyKinds(areaNumber)
  const first = randomInt(rng, 0, 5)
  return spots.map((spot, i) =>
    createEnemy(i, monsterAt(theme, kinds[i]!, first + i), areaNumber, spot),
  )
}

function farthest(map: GameMap, from: Position): Position {
  const { x, y } = reachableFrom(map, from).at(-1)!
  return { x, y }
}

/** 문 가까이에서 가장 트인 칸. 보스의 공격을 피할 자리가 있어야 한다. */
function bossSpot(map: GameMap, start: Position, exit: Position): Position {
  const floors = floorCells(map)
  const openness = (cell: Position) =>
    floors.filter(({ x, y }) => Math.max(Math.abs(x - cell.x), Math.abs(y - cell.y)) <= 2).length

  const near = reachableFrom(map, exit)
    // 보스는 벽을 부수고 오므로, 벽 너머로도 시작 위치와 떨어뜨려 놓는다.
    .filter((cell) => cell.distance >= 3 && distanceBetween(cell, start) > BOSS_SIGHT + 2)
    .slice(0, 40)
  // 똑같이 트인 칸이 여럿이면 문에 가까운 칸을 고른다. 정렬해도 원래 순서가 유지된다.
  const { x, y } = near.toSorted((a, b) => openness(b) - openness(a))[0]!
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
