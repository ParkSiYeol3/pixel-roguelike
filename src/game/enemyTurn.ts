import { ENEMY_SIGHT } from './balance'
import type { Enemy } from './enemy'
import type { GameEvent } from './events'
import { firstJobOf } from './job'
import { distanceBetween, isSamePosition } from './map'
import { findPath } from './path'
import { hurt, isAlive, moveTo, type GameState } from './state'

/** 적이 차례로 행동한다. 바로 옆이면 공격하고, 가까우면 한 칸 다가오고, 멀면 가만히 있는다. */
export function runEnemyTurn(state: GameState, events: GameEvent[]): GameState {
  const { map } = state
  let player = state.player
  let wasAttacked = false
  const enemies = [...state.enemies]
  const isKnight = player.job !== null && firstJobOf(player.job) === 'knight'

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

    // 기사는 여럿이 때려도 한 턴에 한 번만 다치고, 때린 적 모두에게 반격한다.
    const isCovered = isKnight && wasAttacked
    wasAttacked = true

    // 수호 기사는 그 한 번도 정해진 횟수만큼 막는다.
    const isBlocked = !isCovered && player.blocks > 0
    if (isBlocked) player = { ...player, blocks: player.blocks - 1 }

    const damage = isCovered || isBlocked ? 0 : enemy.attack
    const attacker = { ...enemy, isResting }
    player = hurt(player, damage)
    events.push({ type: 'enemyAttack', id: enemy.id, kind: enemy.kind, damage })
    enemies[i] = isKnight ? hurtEnemy(attacker, player.attack, events) : attacker
    return false
  }

  state.enemies.forEach((enemy, i) => {
    if (enemy.isResting) {
      enemies[i] = { ...enemy, isResting: false }
      return
    }
    // 박쥐는 다가온 뒤에 한 번 더 행동한다. 공격은 한 턴에 한 번뿐이다.
    if (act(i, enemy) && enemy.kind === 'bat') act(i, enemies[i]!)
  })

  return { ...state, player, enemies: enemies.filter(isAlive) }
}

/** 적의 체력을 깎고, 다쳤거나 쓰러진 일을 적어 둔다. */
export function hurtEnemy(enemy: Enemy, damage: number, events: GameEvent[]): Enemy {
  const { id, kind, x, y } = enemy
  const next = hurt(enemy, damage)

  events.push({ type: 'enemyHurt', id, x, y, damage })
  if (!isAlive(next)) events.push({ type: 'enemyDeath', kind, x, y })
  return next
}
