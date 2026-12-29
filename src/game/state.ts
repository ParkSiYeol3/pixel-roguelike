// 게임 규칙. 이 폴더(src/game)에서는 Phaser를 import하지 않는다.

import { createArea, type Actor, type Area, type Item } from './area'
import {
  CLEAR_HEAL,
  FIRST_PROMOTION_KILLS,
  GUARDIAN_BLOCKS,
  PALADIN_HEAL,
  PLAYER_ATTACK,
  PLAYER_HP,
  POTION_HEAL,
  SECOND_PROMOTION_KILLS,
  WHETSTONE_ATTACK,
} from './balance'
import type { Enemy } from './enemy'
import { hurtEnemy, runEnemyTurn } from './enemyTurn'
import type { GameEvent } from './events'
import {
  attackDamage,
  attackTargets,
  FIRST_JOBS,
  isDoubled,
  isFirstJob,
  SECOND_JOBS,
  type Job,
} from './job'
import { isSamePosition, isWalkable, neighborAt, type Direction, type Position } from './map'

export type Action =
  | { readonly type: 'move'; readonly direction: Direction }
  | { readonly type: 'promote'; readonly job: Job }

export type Player = Actor & {
  /** 전직하기 전에는 null이다. */
  readonly job: Job | null
  /** 수호 기사가 이 지역에서 더 막을 수 있는 공격의 수. 다른 직업은 0이다. */
  readonly blocks: number
  /** 같은 방향으로 이어서 움직인 칸 수. 공격하거나 지역이 바뀌면 null이 된다. 용기병만 쓴다. */
  readonly run: { readonly direction: Direction; readonly steps: number } | null
  /** 처형인이 적을 쓰러뜨려서 다음 공격의 피해가 2배인지. 다른 직업은 항상 false다. */
  readonly isNextDoubled: boolean
}

/** enemies에는 살아 있는 적만, items에는 아직 줍지 않은 아이템만 들어 있다. */
export type GameState = Omit<Area, 'start'> & {
  readonly seed: number
  /** 몇 번째 지역인지. 1부터 센다. */
  readonly areaNumber: number
  readonly player: Player
  /** 지금까지 잡은 적의 수 */
  readonly kills: number
  /** 바로 앞의 행동으로 일어난 일 */
  readonly events: readonly GameEvent[]
}

export function createPlayer({ x, y }: Position): Player {
  return {
    x,
    y,
    hp: PLAYER_HP,
    attack: PLAYER_ATTACK,
    job: null,
    blocks: 0,
    run: null,
    isNextDoubled: false,
  }
}

export function newGame(seed: number): GameState {
  const { start, ...area } = createArea(seed, 1)
  return {
    ...area,
    seed,
    areaNumber: 1,
    player: createPlayer(start),
    kills: 0,
    events: [],
  }
}

export function isGameOver(state: GameState): boolean {
  return state.player.hp <= 0
}

/**
 * 지금 고를 수 있는 직업들. 빈 배열이면 고를 차례가 아니다.
 * 고를 차례면 고를 때까지 다른 행동은 할 수 없다.
 */
export function promotionChoices({ player: { hp, job }, kills }: GameState): readonly Job[] {
  if (hp <= 0) return []
  if (job === null) return kills >= FIRST_PROMOTION_KILLS ? FIRST_JOBS : []
  return isFirstJob(job) && kills >= SECOND_PROMOTION_KILLS ? SECOND_JOBS[job] : []
}

/**
 * 다음 상태 = step(지금 상태, 행동)
 * 받은 상태는 고치지 않는다.
 * 할 수 없는 행동이면 턴이 지나지 않고, 받은 상태를 그대로 돌려준다.
 */
export function step(state: GameState, action: Action): GameState {
  if (isGameOver(state)) return state
  const choices = promotionChoices(state)
  if (action.type === 'promote' ? !choices.includes(action.job) : choices.length > 0) return state

  // 함수들이 일어난 일을 여기에 차례로 적는다. 이 함수 안에서 만들고 끝나서 밖에는 영향이 없다.
  const events: GameEvent[] = []
  const next =
    action.type === 'promote'
      ? promote(state, action.job, events)
      : moveOrAttack(state, action.direction, events)

  if (next === state) return state
  if (isGameOver(next)) events.push({ type: 'gameOver' })
  return { ...next, events }
}

function promote(state: GameState, job: Job, events: GameEvent[]): GameState {
  events.push({ type: 'promote', job })
  return { ...state, player: { ...state.player, job, blocks: blocksPerArea(job) } }
}

function blocksPerArea(job: Job | null): number {
  return job === 'guardian' ? GUARDIAN_BLOCKS : 0
}

/** 그 방향키를 누르면 공격하게 되는 적들. 빈 배열이면 공격하지 않는다. 화면에 표시할 때도 쓴다. */
export function targetsToward(state: GameState, direction: Direction): readonly Enemy[] {
  const { map, player, enemies } = state
  return attackTargets(map, player, direction, enemies)
}

/**
 * 공격할 적이 있으면 공격하고, 없으면 움직여서 아이템을 쓴다. 그다음 적이 행동한다.
 * 출구를 밟으면 적의 차례 없이 바로 다음 지역으로 간다.
 */
function moveOrAttack(state: GameState, direction: Direction, events: GameEvent[]): GameState {
  const { map, player, enemies, exit } = state
  const front = neighborAt(player, direction)
  if (!isWalkable(map, front)) return state

  const targets = targetsToward(state, direction)
  if (targets.length > 0) {
    events.push({ type: 'playerAttack', direction })
    const left = enemies
      .map((enemy) =>
        targets.includes(enemy)
          ? hurtEnemy(enemy, attackDamage(player, direction, enemy), events)
          : enemy,
      )
      .filter(isAlive)

    // 2배 공격으로 쓰러뜨렸을 때는 다시 2배가 되지 않는다. 그러지 않으면 한 번에 하나씩 끝없이 이어진다.
    const isNextDoubled =
      player.job === 'executioner' && left.length < enemies.length && !isDoubled(player)
    const attacker = { ...player, run: null, isNextDoubled }
    return finishTurn(state, { ...state, player: attacker, enemies: left }, events)
  }

  events.push({ type: 'step' })
  const steps = player.run?.direction === direction ? player.run.steps + 1 : 1
  const runner = { ...moveTo(player, front), run: { direction, steps } }
  const moved = takeItems({ ...state, player: runner }, events)
  return isSamePosition(front, exit)
    ? enterNextArea(moved, events)
    : finishTurn(state, moved, events)
}

/** 적의 차례를 마치고, 이번 턴에 잡은 적을 센다. before는 플레이어가 행동하기 전의 상태다. */
function finishTurn(before: GameState, acted: GameState, events: GameEvent[]): GameState {
  const next = passEnemyTurn(before, acted, events)
  const kills = before.kills + before.enemies.length - next.enemies.length

  const lastDeath = events.findLast((event) => event.type === 'enemyDeath')
  const isCleared = lastDeath !== undefined && next.enemies.length === 0
  if (!isCleared || isGameOver(next)) return { ...next, kills }

  // 지역의 적을 모두 잡으면 체력을 회복하고, 마지막 적이 쓰러진 자리에 숫돌이 떨어진다.
  events.push({ type: 'clear' })
  return {
    ...next,
    kills,
    player: heal(next.player, CLEAR_HEAL, events),
    items: [...next.items, { x: lastDeath.x, y: lastDeath.y, kind: 'whetstone' }],
  }
}

/** 적의 차례. 처형인이 적을 쓰러뜨렸으면 건너뛰어서, 플레이어가 한 번 더 행동하게 한다. */
function passEnemyTurn(before: GameState, acted: GameState, events: GameEvent[]): GameState {
  const healed = healByKills(before, acted, events)
  const isLeft = acted.enemies.length > 0
  if (acted.player.job === 'executioner' && isLeft && acted.enemies.length < before.enemies.length) {
    events.push({ type: 'extraTurn' })
    return healed
  }
  // 기사는 적의 차례에도 반격으로 쓰러뜨릴 수 있다.
  return healByKills(healed, runEnemyTurn(healed, events), events)
}

/** 성기사는 before와 after 사이에 쓰러진 적의 수만큼 회복한다. 이미 쓰러졌으면 회복하지 않는다. */
function healByKills(before: GameState, after: GameState, events: GameEvent[]): GameState {
  const { player } = after
  const count = before.enemies.length - after.enemies.length
  if (player.job !== 'paladin' || count === 0 || !isAlive(player)) return after
  return { ...after, player: heal(player, count * PALADIN_HEAL, events) }
}

/** 체력, 공격력, 직업, 잡은 수는 그대로 가지고 다음 지역으로 간다. */
function enterNextArea(state: GameState, events: GameEvent[]): GameState {
  const { seed, areaNumber, theme, player, kills } = state
  const next = areaNumber + 1
  const { start, ...area } = createArea(seed, next, theme)
  events.push({ type: 'enterArea' })
  const arrived = { ...moveTo(player, start), blocks: blocksPerArea(player.job), run: null }
  return { ...area, seed, areaNumber: next, player: arrived, kills, events }
}

export function moveTo<T extends Actor>(actor: T, { x, y }: Position): T {
  return { ...actor, x, y }
}

export function hurt<T extends Actor>(actor: T, damage: number): T {
  return { ...actor, hp: Math.max(0, actor.hp - damage) }
}

function heal(player: Player, amount: number, events: GameEvent[]): Player {
  const hp = Math.min(PLAYER_HP, player.hp + amount)
  if (hp > player.hp) events.push({ type: 'heal', amount: hp - player.hp })
  return { ...player, hp }
}

export function isAlive({ hp }: Actor): boolean {
  return hp > 0
}

/** 밟은 칸의 아이템을 바로 쓴다. 체력이 가득 차 있으면 물약은 그 자리에 남겨 둔다. */
function takeItems(state: GameState, events: GameEvent[]): GameState {
  const { player, items } = state
  const taken = items.filter(
    (item) => isSamePosition(item, player) && (item.kind !== 'potion' || player.hp < PLAYER_HP),
  )
  if (taken.length === 0) return state

  return {
    ...state,
    player: taken.reduce((current, item) => applyItem(current, item, events), player),
    items: items.filter((item) => !taken.includes(item)),
  }
}

function applyItem(player: Player, item: Item, events: GameEvent[]): Player {
  events.push({ type: 'takeItem', kind: item.kind })
  switch (item.kind) {
    case 'potion':
      return heal(player, POTION_HEAL, events)
    case 'whetstone':
      return { ...player, attack: player.attack + WHETSTONE_ATTACK }
  }
}
