import type { Theme } from './area'
import { BOSS_CHARGE_RANGE, BOSS_WEB_RANGE } from './balance'
import { distanceBetween, isInside, isSamePosition, type GameMap, type Position } from './map'

/**
 * bolt(번개): 보스의 상하좌우로 뻗는다. 옆으로 비켜서면 피한다.
 * web(거미줄): 멀리서 플레이어가 선 자리에 바둑판 모양으로 떨어진다. 어느 쪽으로든 한 칸 움직이면 피한다.
 * slam(집게): 보스 주변 여덟 칸을 휩쓴다. 한 칸 물러서면 피한다.
 * charge(돌진): 플레이어가 선 자리까지 곧장 달린다. 옆으로 비켜서면 피하고, 바로 옆에서 멈춘 보스를 때릴 수 있다.
 */
export type BossSkill = 'bolt' | 'web' | 'slam' | 'charge'

/** 다음 차례에 쓸 공격과 맞는 칸들 */
export type Aim = { readonly skill: BossSkill; readonly cells: readonly Position[] }

/**
 * 공격의 모양. x와 !가 맞는 칸이다. 가운데에는 보스(@)나 플레이어(!)가 있다.
 * 처음 만났을 때 보여 주는 카드에도 이 그림을 쓴다.
 */
export const BOSS_PATTERNS: Record<Exclude<BossSkill, 'charge'>, readonly string[]> = {
  bolt: ['...x...', '...x...', '...x...', 'xxx@xxx', '...x...', '...x...', '...x...'],
  web: ['x.x.x', '.x.x.', 'x.!.x', '.x.x.', 'x.x.x'],
  slam: ['xxx', 'x@x', 'xxx'],
}

/** 플레이어를 맞힐 수 있는 공격을 고른다. 닿지 않으면 null이다. 지역마다 보스가 쓰는 공격이 다르다. */
export function chooseAim(map: GameMap, theme: Theme, boss: Position, player: Position): Aim | null {
  const reaching = (skill: BossSkill, cells: readonly Position[]) =>
    cells.some((cell) => isSamePosition(cell, player)) ? { skill, cells } : null
  const pattern = (skill: keyof typeof BOSS_PATTERNS, center: Position) =>
    reaching(skill, cellsOf(map, BOSS_PATTERNS[skill], center))

  switch (theme) {
    case 'cellar':
      return pattern('bolt', boss)
    case 'forest':
      return distanceBetween(boss, player) <= BOSS_WEB_RANGE ? pattern('web', player) : null
    case 'cave':
      return pattern('slam', boss) ?? reaching('charge', cellsTo(boss, player))
  }
}

/** 맵의 테두리는 부서지지 않아서 넣지 않는다. */
function cellsOf(map: GameMap, pattern: readonly string[], center: Position): readonly Position[] {
  const middle = (pattern.length - 1) / 2
  return pattern
    .flatMap((row, y) =>
      [...row].flatMap((char, x) =>
        char === 'x' || char === '!'
          ? [{ x: center.x + x - middle, y: center.y + y - middle }]
          : [],
      ),
    )
    .filter((cell) => isInside(map, cell))
}

/** 같은 줄에 있으면 보스의 앞 칸부터 플레이어가 선 칸까지. 같은 줄이 아니거나 멀면 비어 있다. */
function cellsTo(boss: Position, player: Position): readonly Position[] {
  const length = distanceBetween(boss, player)
  const isStraight = boss.x === player.x || boss.y === player.y
  if (!isStraight || length > BOSS_CHARGE_RANGE) return []

  const [dx, dy] = [Math.sign(player.x - boss.x), Math.sign(player.y - boss.y)]
  return Array.from({ length }, (_, i) => ({ x: boss.x + dx * (i + 1), y: boss.y + dy * (i + 1) }))
}

/** 보스가 플레이어 쪽으로 갈 때 들어갈 칸들. 많이 떨어진 쪽부터 들어 있다. 벽이 있어도 돌아가지 않는다. */
export function stepsToward(boss: Position, player: Position): readonly Position[] {
  const [dx, dy] = [player.x - boss.x, player.y - boss.y]
  const across = { x: boss.x + Math.sign(dx), y: boss.y }
  const down = { x: boss.x, y: boss.y + Math.sign(dy) }
  const steps = Math.abs(dx) >= Math.abs(dy) ? [across, down] : [down, across]
  return steps.filter((step) => !isSamePosition(step, boss))
}
