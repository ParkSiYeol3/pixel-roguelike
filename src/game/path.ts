import { isSamePosition, isWalkable, neighborsOf, type GameMap, type Position } from './map'

/**
 * from에서 to까지 가장 짧은 길을 돌려준다. 다음에 밟을 칸이 맨 앞, to가 맨 끝이다.
 * 그래서 길의 길이가 곧 남은 칸 수다. 길이 없으면 빈 배열을 돌려준다.
 *
 * to에서 시작해 한 칸씩 사방으로 퍼져 나간다(너비 우선 탐색, BFS).
 * 가까운 칸부터 차례로 보므로, 처음으로 from에 닿은 길이 가장 짧다.
 */
export function findPath(map: GameMap, from: Position, to: Position): readonly Position[] {
  // 칸마다 다른 번호. 글자("3,5")로 만들면 느려서 숫자로 둔다.
  const toKey = ({ x, y }: Position) => y * map.width + x

  const queue = [to]
  /** 칸마다 "to 쪽으로 한 칸 가면 어디인지"를 적어 둔다. */
  const nextByKey = new Map<number, Position | null>([[toKey(to), null]])

  // 도는 동안 queue 뒤에 칸이 추가되고, for...of는 추가된 칸까지 돈다.
  for (const current of queue) {
    if (isSamePosition(current, from)) break

    for (const neighbor of neighborsOf(current)) {
      if (!isWalkable(map, neighbor) || nextByKey.has(toKey(neighbor))) continue

      nextByKey.set(toKey(neighbor), current)
      queue.push(neighbor)
    }
  }

  const path: Position[] = []
  let next = nextByKey.get(toKey(from))
  while (next) {
    path.push(next)
    next = nextByKey.get(toKey(next))
  }
  return path
}
