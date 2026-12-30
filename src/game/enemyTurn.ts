import { BOSS_SIGHT, BOSS_SUMMON_COUNT, ENEMY_SIGHT, enemyKinds } from './balance'
import { hasBlessing } from './blessing'
import { chooseAim, stepsToward } from './boss'
import { explodeFallen, hurtEnemy } from './combat'
import { createEnemy, type Enemy } from './enemy'
import type { GameEvent } from './events'
import { firstJobOf, powerOf } from './job'
import { breakWalls, distanceBetween, isSamePosition, isWalkable, type Position } from './map'
import { reachableFrom } from './maps/region'
import { findPath } from './path'
import { hurt, isAlive, moveTo, type GameState } from './state'

/** 적이 차례로 행동한다. 바로 옆이면 공격하고, 가까우면 한 칸 다가오고, 멀면 가만히 있는다. */
export function runEnemyTurn(state: GameState, events: GameEvent[]): GameState {
  const { theme, areaNumber } = state
  let map = state.map
  let player = state.player
  let wasAttacked = false
  /** 불사의 축복으로 버틴 턴에는 더 다치지 않는다. */
  let isEnduring = false
  const enemies = [...state.enemies]
  const isKnight = player.job !== null && firstJobOf(player.job) === 'knight'

  /** 플레이어를 때린다. 때린 적을 돌려준다. 반격당했으면 다쳐 있다. */
  function attack(attacker: Enemy): Enemy {
    // 기사는 여럿이 때려도 한 턴에 한 번만 다치고, 때린 적 모두에게 반격한다.
    const isCovered = isKnight && wasAttacked
    wasAttacked = true

    // 수호 기사는 그 한 번도 정해진 횟수만큼 막는다.
    const isBlocked = !isCovered && player.blocks > 0
    if (isBlocked) player = { ...player, blocks: player.blocks - 1 }

    const damage = isCovered || isBlocked || isEnduring ? 0 : attacker.attack
    events.push({ type: 'enemyAttack', id: attacker.id, kind: attacker.kind, damage })
    if (damage >= player.hp && hasBlessing(player, 'undying') && !player.hasEndured) {
      isEnduring = true
      player = { ...player, hp: player.maxHp, hasEndured: true }
      events.push({ type: 'endure' })
    } else {
      player = hurt(player, damage)
    }

    // 멀리서 공격한 보스에게는 반격이 닿지 않는다.
    const canCounter = isKnight && distanceBetween(attacker, player) === 1
    return canCounter ? hurtEnemy(player, attacker, powerOf(player), events) : attacker
  }

  /** i번째 적이 한 번 행동한다. 더 행동할 수 있으면(한 칸 다가왔으면) true를 돌려준다. */
  function act(i: number, enemy: Enemy): boolean {
    // 확실히 먼 적은 길을 찾아 볼 필요가 없다.
    if (distanceBetween(enemy, player) > ENEMY_SIGHT) return false

    const path = findPath(map, enemy, player)
    const next = path[0]
    if (!next || path.length > ENEMY_SIGHT) return false

    const isResting = enemy.kind === 'ogre'

    if (path.length > 1) {
      // 다른 적이 있는 칸에는 들어가지 않는다.
      if (enemies.some((other) => isSamePosition(other, next))) return false
      enemies[i] = { ...moveTo(enemy, next), isResting }
      return true
    }

    enemies[i] = attack({ ...enemy, isResting })
    return false
  }

  /** 보스는 공격할 칸을 먼저 보여 준다. 그 칸에서 벗어나면 맞지 않는다. */
  function actBoss(i: number, boss: Enemy) {
    const { aim } = boss
    if (aim) {
      events.push({ type: 'bossStrike', ...aim })
      smash(aim.cells)
      const isHit = aim.cells.some((cell) => isSamePosition(cell, player))
      const stop = aim.skill === 'charge' ? aim.cells.findLast((cell) => isFree(cell)) : undefined
      const tired = { ...moveTo(boss, stop ?? boss), aim: null, isResting: true }
      enemies[i] = isHit ? attack(tired) : tired
      return
    }
    if (!boss.hasSummoned && boss.hp * 2 <= boss.maxHp) {
      enemies[i] = { ...boss, hasSummoned: true }
      return summon(boss)
    }
    if (distanceBetween(boss, player) > BOSS_SIGHT) return

    const nextAim = chooseAim(map, theme, boss, player)
    if (nextAim) {
      events.push({ type: 'bossAim' })
      enemies[i] = { ...boss, aim: nextAim }
      return
    }
    const next = stepsToward(boss, player).find(isFree)
    if (!next) return
    smash([next])
    enemies[i] = moveTo(boss, next)
  }

  /** 플레이어나 다른 적이 없는 칸인지. 벽은 따지지 않는다. */
  function isFree(cell: Position): boolean {
    return [player, ...enemies].every((actor) => !isSamePosition(actor, cell))
  }

  /** 가까운 빈칸에 부하가 나타난다. 나타난 턴에는 행동하지 않는다. */
  function summon(boss: Enemy) {
    const cells = reachableFrom(map, boss).filter(isFree).slice(0, BOSS_SUMMON_COUNT)
    // 처음부터 있던 적의 번호와 겹치지 않게 이어서 센다.
    const firstId = enemyKinds(areaNumber).length
    enemies.push(...cells.map((cell, n) => createEnemy(firstId + n, 'grunt', areaNumber, cell)))
    events.push({ type: 'bossSummon', cells: cells.map(({ x, y }) => ({ x, y })) })
  }

  function smash(cells: readonly Position[]) {
    const walls = cells.filter((cell) => !isWalkable(map, cell))
    if (walls.length === 0) return
    map = breakWalls(map, walls)
    events.push({ type: 'breakWalls', cells: walls })
  }

  state.enemies.forEach((enemy, i) => {
    if (enemy.isResting) {
      enemies[i] = { ...enemy, isResting: false }
      return
    }
    if (enemy.kind === 'boss') return actBoss(i, enemy)
    // 박쥐는 다가온 뒤에 한 번 더 행동한다. 공격은 한 턴에 한 번뿐이다.
    if (act(i, enemy) && enemy.kind === 'bat') act(i, enemies[i]!)
  })

  const left = explodeFallen(player, enemies, events).filter(isAlive)
  return { ...state, map, player, enemies: left }
}
