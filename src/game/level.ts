import type { GameState, Position, Tile } from './state'

/** 1단계 확인용 고정 맵. 2단계에서 랜덤 던전으로 바꾼다. */
export const TEST_LEVEL = [
  '####################',
  '#........#.........#',
  '#.@......#.........#',
  '#........#....##...#',
  '#.............##...#',
  '#........#.........#',
  '####.#####.........#',
  '#........#####.#####',
  '#..##....#.........#',
  '#..##..............#',
  '#........#.........#',
  '####################',
]

/** 글자로 그린 맵을 게임 상태로 바꾼다. #: 벽, .: 바닥, @: 시작 위치(바닥) */
export function parseLevel(rows: readonly string[]): GameState {
  const width = rows[0]?.length ?? 0
  let player: Position | undefined

  const tiles = rows.map((row, y) => {
    if (row.length !== width) {
      throw new Error(`맵 ${y}번째 줄의 길이가 ${row.length}입니다. ${width}이어야 합니다.`)
    }
    return [...row].map((char, x): Tile => {
      if (char === '#') return 'wall'
      if (char === '.') return 'floor'
      if (char === '@') {
        player = { x, y }
        return 'floor'
      }
      throw new Error(`맵에 모르는 글자가 있습니다: ${char}`)
    })
  })

  if (!player) throw new Error('맵에 시작 위치(@)가 없습니다.')

  return { map: { width, height: rows.length, tiles }, player }
}
