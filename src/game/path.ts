import { isSamePosition, isWalkable, neighborsOf, type GameMap, type Position } from './map'

const toKey = ({ x, y }: Position) => `${x},${y}`

/**
 * from에서 to까지 가장 짧은 길로 갈 때 처음 밟을 칸을 돌려준다. 길이 없으면 from을 돌려준다.
 *
 * to에서 시작해 한 칸씩 사방으로 퍼져 나간다(너비 우선 탐색, BFS).
 * 가까운 칸부터 차례로 보므로, 처음으로 from에 닿은 칸이 가장 짧은 길 위에 있다.
 */
export function nextStepToward(map: GameMap, from: Position, to: Position): Position {
  const queue = [to]
  const seen = new Set([toKey(to)])

  // 도는 동안 queue 뒤에 칸이 추가되고, for...of는 추가된 칸까지 돈다.
  for (const current of queue) {
    for (const next of neighborsOf(current)) {
      if (isSamePosition(next, from)) return current
      if (seen.has(toKey(next)) || !isWalkable(map, next)) continue

      seen.add(toKey(next))
      queue.push(next)
    }
  }
  return from
}
