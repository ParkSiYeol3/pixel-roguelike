import type { Enemy } from './enemy'
import { isSamePosition, neighborAt, type Direction, type Position } from './map'

/**
 * 기사(장검): 한 턴에 한 번만 다치고, 때린 적 모두에게 반격한다. 적의 차례에 생기는 일이라 enemyTurn.ts에 있다.
 * 창병(창): 두 칸 앞의 적까지 찌른다.
 * 전사(도끼): 공격하면 주변 여덟 칸의 적을 모두 때린다.
 */
export type Job = 'knight' | 'lancer' | 'warrior'

export const JOBS: readonly Job[] = ['knight', 'lancer', 'warrior']

/**
 * 그 방향으로 가려고 할 때 공격하게 되는 적들. 빈 배열이면 공격하지 않고 움직인다.
 * 바로 앞 칸이 벽이 아닐 때만 부른다. 그래서 창이 벽 너머를 찌르는 일은 없다.
 */
export function attackTargets(
  job: Job | null,
  from: Position,
  direction: Direction,
  enemies: readonly Enemy[],
): readonly Enemy[] {
  const front = neighborAt(from, direction)
  const inFront = enemies.filter((enemy) => isSamePosition(enemy, front))

  if (job === 'warrior' && inFront.length > 0) {
    return enemies.filter(
      (enemy) => Math.abs(enemy.x - from.x) <= 1 && Math.abs(enemy.y - from.y) <= 1,
    )
  }
  if (job === 'lancer' && inFront.length === 0) {
    const second = neighborAt(front, direction)
    return enemies.filter((enemy) => isSamePosition(enemy, second))
  }
  return inFront
}
