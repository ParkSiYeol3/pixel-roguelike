import { describe, expect, it } from 'vitest'
import { BOSS_SIGHT, BOSS_SUMMON_COUNT, enemyKinds, enemyStats } from './balance'
import { chooseAim, type BossSkill } from './boss'
import type { Enemy } from './enemy'
import { parseLevel } from './level'
import { isSamePosition, neighborsOf, type Direction, type Position } from './map'
import { MONSTERS, type MonsterId } from './monster'
import { step, type GameState, type Player } from './state'

const BOSS = enemyStats(1, 'boss')

const move = (direction: Direction) => ({ type: 'move', direction }) as const
const bossOf = ({ enemies }: GameState) => enemies.find(({ kind }) => kind === 'boss')!
const typesOf = ({ events }: GameState) => events.map(({ type }) => type)

/** 글자 맵으로 보스와 싸우는 상태를 만든다. 첫 지역의 숫자를 쓴다. */
function fight(
  monster: MonsterId,
  rows: readonly string[],
  boss: Partial<Enemy> = {},
  player: Partial<Player> = {},
): GameState {
  const state = parseLevel(rows)
  const { element } = MONSTERS[monster]
  return {
    ...state,
    player: { ...state.player, ...player },
    enemies: state.enemies.map((enemy) =>
      enemy.kind === 'boss' ? { ...enemy, monster, element, ...boss } : enemy,
    ),
  }
}

const OPEN = Array.from({ length: 21 }, () => '.'.repeat(21))
const CENTER = { x: 10, y: 10 }

describe('chooseAim', () => {
  const { map } = parseLevel(['@' + '.'.repeat(20), ...OPEN.slice(1)])
  const spots = OPEN.flatMap((row, y) => [...row].map((_, x) => ({ x, y }))).filter(
    (cell) => !isSamePosition(cell, CENTER),
  )

  const BOSS_SKILLS: [MonsterId, BossSkill[]][] = [
    ['crab', ['slam', 'charge']],
    ['dragon', ['flame']],
    ['vineQueen', ['vine']],
    ['spiderQueen', ['web']],
    ['wizard', ['bolt']],
    ['owl', ['eye', 'gale']],
  ]

  it.each(BOSS_SKILLS)('%s: 플레이어를 맞히는 공격만 고르고, 한 칸만 움직이면 피할 수 있다', (monster, skills) => {
    const used = new Set<BossSkill>()

    for (const player of spots) {
      const aim = chooseAim(map, monster, CENTER, player, () => true)
      if (!aim) continue
      const isAimed = (cell: Position) => aim.cells.some((aimed) => isSamePosition(aimed, cell))
      used.add(aim.skill)

      expect(isAimed(player)).toBe(true)
      expect(neighborsOf(player).some((cell) => !isAimed(cell) && !isSamePosition(cell, CENTER))).toBe(true)
    }
    expect(used).toEqual(new Set(skills))
  })

  it('멀리 있으면 공격하지 않는다', () => {
    const far = { x: CENTER.x, y: CENTER.y + BOSS_SIGHT }

    expect(BOSS_SKILLS.map(([monster]) => chooseAim(map, monster, CENTER, far, () => true))).toEqual(
      BOSS_SKILLS.map(() => null),
    )
  })
})

describe('step: 보스', () => {
  /** 보스와 같은 줄에 들어서서, 번개를 맞을 자리에 서 있다. */
  const aimed = step(fight('wizard', ['.....', 'B...@', '.....']), move('left'))

  it('공격할 칸을 먼저 보여 주고, 그 턴에는 다치지 않는다', () => {
    expect(bossOf(aimed).aim).toMatchObject({ skill: 'bolt' })
    expect(aimed.player.hp).toBe(10)
    expect(typesOf(aimed)).toEqual(['step', 'bossAim'])
  })

  it('보여 준 칸에 남아 있으면 맞고, 비켜서면 맞지 않는다', () => {
    const stayed = step(aimed, move('left'))
    const dodged = step(aimed, move('up'))

    expect(stayed.player.hp).toBe(10 - BOSS.attack)
    expect(typesOf(stayed)).toEqual(['step', 'bossStrike', 'enemyAttack'])
    expect(dodged.player.hp).toBe(10)
    expect(typesOf(dodged)).toEqual(['step', 'bossStrike'])
  })

  it('공격한 다음 턴은 쉰다', () => {
    const struck = step(aimed, move('up'))
    const rested = step(struck, move('down'))

    expect(bossOf(struck)).toMatchObject({ aim: null, isResting: true, x: 0, y: 1 })
    expect(bossOf(rested)).toMatchObject({ aim: null, isResting: false, x: 0, y: 1 })
    expect(bossOf(step(rested, move('left'))).aim).not.toBeNull()
  })

  it('쉬지 않을 때는 벽을 부수며 곧장 다가온다', () => {
    const next = step(fight('spiderQueen', ['#########', '#B##...@#', '#########']), move('left'))

    expect(bossOf(next)).toMatchObject({ x: 1, y: 1, aim: { skill: 'web' } })

    const far = step(fight('wizard', ['##########', '#B##....@#', '##########']), move('left'))
    expect(bossOf(far)).toMatchObject({ x: 2, y: 1 })
    expect(far.map.tiles[1]!.slice(0, 5)).toEqual(['wall', 'floor', 'rubble', 'wall', 'floor'])
    expect(far.events).toContainEqual({ type: 'breakWalls', cells: [{ x: 2, y: 1 }] })
  })

  it('공격한 칸의 벽도 부서지고, 맵의 테두리는 부서지지 않는다', () => {
    const state = fight('crab', ['#####', '#B#.#', '#@..#', '#####'])
    const struck = step(step(state, move('right')), move('right'))

    expect(struck.map.tiles).toEqual([
      ['wall', 'wall', 'wall', 'wall', 'wall'],
      ['wall', 'floor', 'rubble', 'floor', 'wall'],
      ['wall', 'floor', 'floor', 'floor', 'wall'],
      ['wall', 'wall', 'wall', 'wall', 'wall'],
    ])
    // 부서진 자리는 걸을 수 있다.
    expect(step(struck, move('up')).player).toMatchObject({ x: 3, y: 1 })
  })

  it('돌진하면 플레이어가 서 있던 칸까지 달려가고, 그 사이에 서 있으면 맞는다', () => {
    const start = step(fight('crab', ['.......', 'B....@.', '.......']), move('left'))
    expect(bossOf(start).aim).toMatchObject({ skill: 'charge' })

    const dodged = step(start, move('down'))
    expect(dodged.player.hp).toBe(10)
    expect(bossOf(dodged)).toMatchObject({ x: 4, y: 1 })

    const stayed = step(start, move('left'))
    expect(stayed.player.hp).toBe(10 - BOSS.attack)
    expect(bossOf(stayed)).toMatchObject({ x: 4, y: 1 })
  })

  it.each([
    ['벽', ['#########', '#B...@.##', '#########']],
    ['잠긴 문', ['#########', '#B..@...#', '###>#####']],
  ])('불길은 위아래가 %s이면 옆으로 비켜설 수 있게 세로로 탄다', (_, rows) => {
    const aimed = step(fight('dragon', rows), move('left'))
    const { aim } = bossOf(aimed)
    const isAimed = (cell: Position) => aim!.cells.some((aimed) => isSamePosition(aimed, cell))

    expect(aim).toMatchObject({ skill: 'flame' })
    expect(isAimed(aimed.player)).toBe(true)
    expect(isAimed({ x: aimed.player.x + 1, y: 1 })).toBe(false)
  })

  it('덩굴에 맞으면 보스의 바로 앞까지 끌려가고, 비켜서면 그대로다', () => {
    const aimed = step(fight('vineQueen', ['......', 'B....@', '......']), move('left'))
    expect(bossOf(aimed).aim).toMatchObject({ skill: 'vine' })

    // 창병이 달린 것으로 치지 않게, 끌려가면 달리던 기록도 지운다.
    const pulled = step(aimed, move('left'))
    expect(pulled.player).toMatchObject({ x: 1, y: 1, hp: 10 - BOSS.attack, run: null })
    expect(step(aimed, move('up')).player).toMatchObject({ x: 4, y: 0, hp: 10 })
  })

  it('덩굴은 앞에 다른 적이 있으면 그 바로 뒤까지만 끌어당긴다', () => {
    const state = fight('vineQueen', ['.......', 'Bo....@', '.......'])
    // 거인은 쉬는 차례라 자리를 비켜 주지 않는다.
    const rest = (now: GameState): GameState => ({
      ...now,
      enemies: now.enemies.map((enemy) => (enemy.kind === 'ogre' ? { ...enemy, isResting: true } : enemy)),
    })
    const aimed = step(rest(state), move('left'))

    expect(step(rest(aimed), move('left')).player).toMatchObject({ x: 2, y: 1 })
  })

  it('앞을 다른 적이 막고 있으면 겹쳐 들어가지 않는다', () => {
    const state = fight('wizard', ['Bo......@.'])
    // 거인은 쉬는 차례라 자리를 비켜 주지 않는다.
    const enemies = state.enemies.map((enemy) => ({ ...enemy, isResting: enemy.kind === 'ogre' }))
    const next = step({ ...state, enemies }, move('left'))

    expect(next.enemies).toMatchObject([
      { kind: 'boss', x: 0, y: 0 },
      { kind: 'ogre', x: 1, y: 0 },
    ])
  })

  it('체력이 절반이 되면 부하를 한 번만 부르고, 부하의 번호는 겹치지 않는다', () => {
    const half = { hp: Math.floor(BOSS.hp / 2) }
    const summoned = step(fight('wizard', ['.....', 'B...@', '.....'], half), move('left'))
    const guards = summoned.enemies.filter(({ kind }) => kind === 'grunt')

    expect(guards).toHaveLength(BOSS_SUMMON_COUNT)
    expect(guards.every(({ id }) => id >= enemyKinds(1).length)).toBe(true)
    expect(typesOf(summoned)).toEqual(['step', 'bossSummon'])
    expect(bossOf(summoned).hasSummoned).toBe(true)
    expect(typesOf(step(summoned, move('right')))).not.toContain('bossSummon')
  })

  it('부하를 부른 턴에 다른 적을 잡아도, 잡은 수를 바르게 센다', () => {
    const half = { hp: Math.floor(BOSS.hp / 2) }
    const state = fight('wizard', ['B....', '....@', '....e'], half, { attack: 99 })
    const next = step(state, move('down'))

    expect(next.kills).toBe(1)
    expect(next.enemies).toHaveLength(1 + BOSS_SUMMON_COUNT)
  })

  it('기사의 반격은 붙어 있는 보스에게만 닿는다', () => {
    const near = step(fight('wizard', ['...', 'B@.', '...'], {}, { job: 'knight' }), move('left'))
    const hit = step(near, move('left'))
    // 공격 두 번과 반격 한 번
    expect(bossOf(hit).hp).toBe(BOSS.hp - 3)

    const far = step(fight('wizard', ['.....', 'B..@.', '.....'], {}, { job: 'knight' }), move('left'))
    const struck = step(far, move('right'))
    expect(struck.player.hp).toBe(10 - BOSS.attack)
    expect(bossOf(struck).hp).toBe(BOSS.hp)
  })
})

describe('step: 보스의 문과 상자', () => {
  const last = { hp: 1 }

  it('보스가 살아 있으면 문으로 나갈 수 없고, 턴도 지나지 않는다', () => {
    const locked = fight('wizard', ['B......@>'])
    expect(step(locked, move('right'))).toBe(locked)

    const opened = step(fight('wizard', ['....@B.', '......>'], last), move('right'))
    expect(typesOf(opened)).toContain('enemyDeath')
    const next = ['right', 'right', 'down'].reduce(
      (state, direction) => step(state, move(direction as Direction)),
      { ...opened, items: [] } as GameState,
    )
    expect(next.areaNumber).toBe(2)
  })

  it('쓰러진 자리에 상자를 떨어뜨리고, 마지막 적이었으면 숫돌도 떨어뜨린다', () => {
    const alone = step(fight('wizard', ['.@B'], last), move('right'))
    expect(alone.items).toEqual([
      { x: 2, y: 0, kind: 'chest' },
      { x: 2, y: 0, kind: 'whetstone' },
    ])

    const guarded = step(fight('wizard', [`.@B${'.'.repeat(20)}e`], last), move('right'))
    expect(guarded.items).toEqual([{ x: 2, y: 0, kind: 'chest' }])
  })
})
