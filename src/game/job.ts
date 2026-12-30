import { AMBUSH_DAMAGE, CHARGE_STEPS, FOCUS_STRIKES, RAGE_HP } from './balance'
import { countOf, hasBlessing } from './blessing'
import type { Enemy } from './enemy'
import {
  distanceBetween,
  isSamePosition,
  isWalkable,
  neighborAt,
  type Direction,
  type GameMap,
  type Position,
} from './map'
import type { Player } from './state'

/**
 * 1차 직업은 무기로 갈린다.
 * 기사(장검): 한 턴에 한 번만 다치고, 때린 적 모두에게 반격한다. 적의 차례에 생기는 일이라 enemyTurn.ts에 있다.
 * 창병(창): 두 칸 앞의 적까지 찌른다.
 * 전사(도끼): 공격하면 주변 여덟 칸의 적을 모두 때린다.
 */
export const FIRST_JOBS = ['knight', 'lancer', 'warrior'] as const
export type FirstJob = (typeof FIRST_JOBS)[number]

/**
 * 2차 직업은 1차 직업의 규칙을 그대로 가지고, 하나를 더 얻는다.
 * 성기사: 적을 쓰러뜨릴 때마다 체력을 회복한다.
 * 수호 기사: 지역마다 처음 맞는 공격 몇 번을 막는다.
 * 용기병: 곧장 달린 뒤 공격하면 피해가 2배다.
 * 장창병: 앞 세 칸의 적을 한 번에 꿰뚫는다. 붙어 있지 않은 적에게는 피해가 절반이다.
 * 광전사: 체력이 얼마 남지 않으면 피해가 2배다.
 * 처형인: 공격으로 적을 쓰러뜨리면 한 번 더 행동하고, 다음 공격의 피해가 2배다.
 */
export type SecondJob =
  | 'paladin'
  | 'guardian'
  | 'dragoon'
  | 'pikeman'
  | 'berserker'
  | 'executioner'

export type Job = FirstJob | SecondJob

export const SECOND_JOBS: Record<FirstJob, readonly SecondJob[]> = {
  knight: ['paladin', 'guardian'],
  lancer: ['dragoon', 'pikeman'],
  warrior: ['berserker', 'executioner'],
}

export function isFirstJob(job: Job): job is FirstJob {
  return job in SECOND_JOBS
}

/** 2차 직업이면 어느 1차 직업에서 이어졌는지 찾는다. */
export function firstJobOf(job: Job): FirstJob {
  if (isFirstJob(job)) return job
  return FIRST_JOBS.find((first) => SECOND_JOBS[first].includes(job))!
}

/**
 * 그 방향으로 가려고 할 때 공격하게 되는 적들. 빈 배열이면 공격하지 않고 움직인다.
 * 창은 벽 너머를 찌르지 못한다.
 */
export function attackTargets(
  map: GameMap,
  { x, y, job }: Player,
  direction: Direction,
  enemies: readonly Enemy[],
): readonly Enemy[] {
  const at = (cell: Position | undefined) =>
    enemies.filter((enemy) => cell && isSamePosition(enemy, cell))
  const [front, second, third] = cellsAhead(map, { x, y }, direction, 3)

  if (job === 'pikeman') return [...at(front), ...at(second), ...at(third)]

  const inFront = at(front)
  if (inFront.length === 0) return job && firstJobOf(job) === 'lancer' ? at(second) : []

  return job && firstJobOf(job) === 'warrior'
    ? enemies.filter((enemy) => Math.abs(enemy.x - x) <= 1 && Math.abs(enemy.y - y) <= 1)
    : inFront
}

/** 그 방향으로 벽을 만나기 전까지의 칸들. 많아야 count개다. */
function cellsAhead(
  map: GameMap,
  from: Position,
  direction: Direction,
  count: number,
): readonly Position[] {
  const next = neighborAt(from, direction)
  if (count === 0 || !isWalkable(map, next)) return []
  return [next, ...cellsAhead(map, next, direction, count - 1)]
}

/**
 * 그 방향으로 공격하면 피해가 2배인지. 방향이 상관있는 직업은 용기병뿐이다.
 * 방향을 넘기지 않으면 달려온 방향으로 본다. 화면에 준비된 상태를 표시할 때 쓴다.
 */
export function isDoubled(player: Player, direction = player.run?.direction): boolean {
  const { job, hp, run, isNextDoubled } = player
  switch (job) {
    case 'dragoon':
      return run !== null && run.direction === direction && run.steps >= CHARGE_STEPS
    case 'berserker':
      return hp <= RAGE_HP
    default:
      return isNextDoubled
  }
}

/** 이번 공격이 집중의 축복으로 2배가 되는 차례인지 */
export function isFocused(player: Player): boolean {
  return hasBlessing(player, 'focus') && player.strikes % FOCUS_STRIKES === FOCUS_STRIKES - 1
}

/** 유리 칼의 축복까지 더한 공격력. 반격, 번개, 폭발의 피해는 이만큼이다. */
export function powerOf(player: Player): number {
  return player.attack * (hasBlessing(player, 'glass') ? 2 : 1)
}

/** 그 방향으로 공격할 때 적 하나에게 들어가는 피해. 2배가 여럿이면 모두 곱한다. */
export function attackDamage(player: Player, direction: Direction, enemy: Enemy): number {
  const isFresh = enemy.hp === enemy.maxHp
  const ambush = isFresh ? countOf(player, 'ambush') * AMBUSH_DAMAGE : 0
  const isFar = player.job === 'pikeman' && distanceBetween(player, enemy) > 1

  const doubles = [isDoubled(player, direction), isFocused(player)].filter(Boolean).length
  const damage = (powerOf(player) + ambush) * 2 ** doubles
  return isFar ? Math.ceil(damage / 2) : damage
}
