import { BOSS_CHARGE_RANGE, BOSS_THROW_RANGE } from './balance'
import {
  distanceBetween,
  isInside,
  isSamePosition,
  neighborAt,
  type GameMap,
  type Position,
} from './map'
import type { MonsterId } from './monster'

/**
 * bolt(번개): 보스의 상하좌우로 뻗는다. 옆으로 비켜서면 피한다.
 * web(거미줄): 멀리서 플레이어가 선 자리에 바둑판 모양으로 떨어진다. 어느 쪽으로든 한 칸 움직이면 피한다.
 * slam(집게): 보스 주변 여덟 칸을 휩쓴다. 한 칸 물러서면 피한다.
 * charge(돌진): 플레이어가 선 자리까지 곧장 달린다. 옆으로 비켜서면 피하고, 바로 옆에서 멈춘 보스를 때릴 수 있다.
 * flame(불길): 플레이어가 선 줄을 한 줄 걸러 태운다. 줄을 따라가면 계속 타고, 옆줄로 비켜야 피한다.
 * vine(덩굴): 같은 줄에 있으면 뻗는다. 맞으면 보스의 바로 앞까지 끌려간다.
 * eye(폭풍의 눈): 보스를 둘러싼 고리. 붙거나 더 멀어지면 피한다.
 * gale(돌풍): 바로 옆에 붙으면 십자로 분다. 비스듬한 칸으로 돌면 피한다.
 */
export type BossSkill = 'bolt' | 'web' | 'slam' | 'charge' | 'flame' | 'vine' | 'eye' | 'gale'

/** 다음 차례에 쓸 공격과 맞는 칸들 */
export type Aim = { readonly skill: BossSkill; readonly cells: readonly Position[] }

/**
 * 공격의 모양. x와 !가 맞는 칸이다. 가운데에는 보스(@)나 플레이어(!)가 있다.
 * 처음 만났을 때 보여 주는 카드에도 이 그림을 쓴다.
 */
export const BOSS_PATTERNS: Record<Exclude<BossSkill, 'charge' | 'vine'>, readonly string[]> = {
  bolt: ['...x...', '...x...', '...x...', 'xxx@xxx', '...x...', '...x...', '...x...'],
  web: ['x.x.x', '.x.x.', 'x.!.x', '.x.x.', 'x.x.x'],
  slam: ['xxx', 'x@x', 'xxx'],
  flame: ['xxxxx', '.....', 'xx!xx', '.....', 'xxxxx'],
  eye: ['.xxx.', 'x...x', 'x.@.x', 'x...x', '.xxx.'],
  gale: ['..x..', '..x..', 'xx@xx', '..x..', '..x..'],
}

/**
 * 플레이어를 맞힐 수 있는 공격을 고른다. 닿지 않으면 null이다. 보스마다 쓰는 공격이 다르다.
 * canStand는 플레이어가 비켜설 수 있는 칸인지 알려 준다. 벽, 다른 적, 잠긴 문은 비켜설 수 없다.
 */
export function chooseAim(
  map: GameMap,
  monster: MonsterId,
  boss: Position,
  player: Position,
  canStand: (cell: Position) => boolean,
): Aim | null {
  const reaching = (skill: BossSkill, cells: readonly Position[]) =>
    cells.some((cell) => isSamePosition(cell, player)) ? { skill, cells } : null
  const pattern = (skill: keyof typeof BOSS_PATTERNS, center: Position) =>
    reaching(skill, cellsOf(map, BOSS_PATTERNS[skill], center))

  const canThrow = distanceBetween(boss, player) <= BOSS_THROW_RANGE

  switch (monster) {
    case 'crab':
      return pattern('slam', boss) ?? reaching('charge', cellsTo(boss, player))
    case 'dragon': {
      if (!canThrow) return null
      // 좁은 길에서도 피할 수 있게, 비켜설 자리가 있는 쪽으로 태운다.
      const canStepAside = (['up', 'down'] as const).some((direction) =>
        canStand(neighborAt(player, direction)),
      )
      const rows = BOSS_PATTERNS.flame
      return reaching('flame', cellsOf(map, canStepAside ? rows : transpose(rows), player))
    }
    case 'vineQueen':
      return reaching('vine', cellsTo(boss, player))
    case 'spiderQueen':
      return canThrow ? pattern('web', player) : null
    case 'wizard':
      return pattern('bolt', boss)
    case 'owl':
      return pattern('eye', boss) ?? pattern('gale', boss)
    default:
      return null
  }
}

/** 가로줄과 세로줄을 바꾼다. */
function transpose(pattern: readonly string[]): readonly string[] {
  return pattern.map((row, y) => [...row].map((_, x) => pattern[x]![y]!).join(''))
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
