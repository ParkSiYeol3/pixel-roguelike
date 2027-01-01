import type { Item } from './area'
import { createEnemy, type Enemy } from './enemy'
import type { Position, Tile } from './map'
import type { MonsterId } from './monster'
import { createPlayer, type GameState, type Player } from './state'

/**
 * 글자로 그린 맵을 첫 지역의 게임 상태로 바꾼다.
 * #: 벽, .: 바닥, @: 플레이어, e: 땅거미, b: 바람쥐, o: 외눈돌쇠, B: 실케나, p: 물약, w: 숫돌, c: 상자, >: 출구(없으면 맵 밖에 둔다)
 * 네 몬스터는 서로 이기거나 지지 않는 속성(땅, 공기)이라, 무엇을 먼저 잡아도 피해가 그대로다.
 * 테스트에서 작은 맵을 눈에 보이게 적을 때 쓴다.
 */
export function parseLevel(rows: readonly string[]): GameState {
  const width = rows[0]?.length ?? 0
  let player: Player | undefined
  const enemies: Enemy[] = []
  const addEnemy = (monster: MonsterId, x: number, y: number) =>
    enemies.push(createEnemy(enemies.length, monster, 1, { x, y }))
  const items: Item[] = []
  let exit: Position = { x: -1, y: -1 }

  const tiles = rows.map((row, y) => {
    if (row.length !== width) {
      throw new Error(`맵 ${y}번째 줄의 길이가 ${row.length}입니다. ${width}이어야 합니다.`)
    }
    return [...row].map((char, x): Tile => {
      switch (char) {
        case '#':
          return 'wall'
        case '.':
          return 'floor'
        case '@':
          player = createPlayer({ x, y })
          return 'floor'
        case 'e':
          addEnemy('spider', x, y)
          return 'floor'
        case 'b':
          addEnemy('squirrel', x, y)
          return 'floor'
        case 'o':
          addEnemy('cyclops', x, y)
          return 'floor'
        case 'B':
          addEnemy('spiderQueen', x, y)
          return 'floor'
        case 'p':
          items.push({ x, y, kind: 'potion' })
          return 'floor'
        case 'w':
          items.push({ x, y, kind: 'whetstone' })
          return 'floor'
        case 'c':
          items.push({ x, y, kind: 'chest' })
          return 'floor'
        case '>':
          exit = { x, y }
          return 'floor'
        default:
          throw new Error(`맵에 모르는 글자가 있습니다: ${char}`)
      }
    })
  })

  if (!player) throw new Error('맵에 시작 위치(@)가 없습니다.')

  return {
    seed: 0,
    areaNumber: 1,
    theme: 'cellar',
    map: { width, height: rows.length, tiles },
    player,
    kills: 0,
    events: [],
    exit,
    enemies,
    items,
  }
}
