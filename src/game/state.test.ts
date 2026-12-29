import { describe, expect, it } from 'vitest'
import {
  CLEAR_HEAL,
  ENEMY_SIGHT,
  enemyStats,
  PLAYER_ATTACK,
  PLAYER_HP,
  POTION_HEAL,
  PROMOTION_KILLS,
  WHETSTONE_ATTACK,
} from './balance'
import { JOBS, type Job } from './job'
import { parseLevel } from './level'
import type { Direction } from './map'
import {
  canPromote,
  isGameOver,
  newGame,
  step,
  targetsToward,
  type GameState,
  type Player,
} from './state'

const ENEMY_HP = enemyStats(1, 'grunt').hp

const move = (direction: Direction) => ({ type: 'move', direction }) as const

const withPlayer = (state: GameState, changes: Partial<Player>): GameState => ({
  ...state,
  player: { ...state.player, ...changes },
})

describe('step: 이동', () => {
  const open = parseLevel([
    '#####',
    '#...#',
    '#.@.#',
    '#...#',
    '#####',
  ])

  it.each([
    ['up', { x: 2, y: 1 }],
    ['down', { x: 2, y: 3 }],
    ['left', { x: 1, y: 2 }],
    ['right', { x: 3, y: 2 }],
  ] as const)('%s 방향으로 한 칸 움직인다', (direction, expected) => {
    expect(step(open, move(direction)).player).toMatchObject(expected)
  })

  it('받은 상태를 고치지 않고 새 상태를 돌려준다', () => {
    const next = step(open, move('right'))

    expect(next).not.toBe(open)
    expect(open.player).toMatchObject({ x: 2, y: 2 })
  })

  it('벽까지 움직인 뒤에는 더 나아가지 않는다', () => {
    const once = step(open, move('right'))
    const twice = step(once, move('right'))

    expect(twice.player).toMatchObject({ x: 3, y: 2 })
  })
})

describe('step: 막힘', () => {
  it.each(['up', 'down', 'left', 'right'] as const)(
    '%s 방향이 벽이면 받은 상태를 그대로 돌려준다',
    (direction) => {
      const closed = parseLevel(['###', '#@#', '###'])

      expect(step(closed, move(direction))).toBe(closed)
    },
  )

  it.each(['up', 'down', 'left', 'right'] as const)(
    '%s 방향이 맵 밖이면 움직이지 않는다',
    (direction) => {
      const edge = parseLevel(['@'])

      expect(step(edge, move(direction))).toBe(edge)
    },
  )
})

describe('step: 적의 이동', () => {
  it('플레이어가 한 칸 움직이면 적도 한 칸 다가온다', () => {
    const next = step(parseLevel(['e...@.']), move('right'))

    expect(next.player).toMatchObject({ x: 5, y: 0 })
    expect(next.enemies).toMatchObject([{ x: 1, y: 0 }])
  })

  it('플레이어가 벽에 막히면 적도 움직이지 않는다', () => {
    const state = parseLevel(['e..@#'])

    expect(step(state, move('right'))).toBe(state)
  })

  it('걸어서 정해진 칸 수 안일 때만 쫓아온다', () => {
    // 플레이어가 오른쪽으로 한 칸 간 뒤의 거리가 딱 ENEMY_SIGHT가 되는 맵
    const near = parseLevel([`e${'.'.repeat(ENEMY_SIGHT - 2)}@.`])
    const far = parseLevel([`e${'.'.repeat(ENEMY_SIGHT - 1)}@.`])

    expect(step(near, move('right')).enemies).toMatchObject([{ x: 1, y: 0 }])
    expect(step(far, move('right')).enemies).toMatchObject([{ x: 0, y: 0 }])
  })

  it('적끼리 같은 칸에 겹치지 않는다', () => {
    const next = step(
      parseLevel([
        'e.@.', //
        '#e##',
      ]),
      move('right'),
    )

    // 둘 다 (1, 0)으로 가려고 하지만 먼저 움직인 적만 들어간다.
    expect(next.enemies).toMatchObject([
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ])
  })
})

describe('step: 전투', () => {
  it('적 쪽으로 움직이면 자리는 그대로이고 적의 체력이 1 줄어든다', () => {
    const next = step(parseLevel(['.@e.']), move('right'))

    expect(next.player).toMatchObject({ x: 1, y: 0 })
    expect(next.enemies).toMatchObject([{ x: 2, y: 0, hp: ENEMY_HP - 1 }])
  })

  it('공격한 적 하나만 체력이 줄어든다', () => {
    const next = step(parseLevel(['e@e']), move('right'))

    expect(next.enemies.map((enemy) => enemy.hp)).toEqual([ENEMY_HP, ENEMY_HP - 1])
  })

  it('체력이 다 떨어진 적은 사라지고 반격하지 않는다', () => {
    // 멀리 있는 적은 남는다. 모두 잡으면 체력을 회복하기 때문이다.
    let state = parseLevel([`.@e${'.'.repeat(ENEMY_SIGHT + 1)}e`])
    for (let i = 0; i < ENEMY_HP; i++) state = step(state, move('right'))

    expect(state.enemies).toHaveLength(1)
    // 마지막 공격 전까지만 맞는다.
    expect(state.player.hp).toBe(PLAYER_HP - (ENEMY_HP - 1))
  })

  it('턴이 끝날 때 바로 옆에 있는 적은 자리를 지키며 공격한다', () => {
    const next = step(parseLevel(['e.@']), move('left'))

    expect(next.player).toMatchObject({ x: 1, y: 0, hp: PLAYER_HP - 1 })
    expect(next.enemies).toMatchObject([{ x: 0, y: 0 }])
  })

  it('다가온 턴에는 공격하지 않는다', () => {
    const next = step(parseLevel(['e.@.']), move('right'))

    expect(next.enemies).toMatchObject([{ x: 1, y: 0 }])
    expect(next.player.hp).toBe(PLAYER_HP)
  })

  it('옆에 있는 적이 둘이면 둘 다 공격한다', () => {
    const next = step(parseLevel(['e@e']), move('right'))

    expect(next.player.hp).toBe(PLAYER_HP - 2)
  })

  it('체력은 0 아래로 내려가지 않고, 0이 되면 더 행동할 수 없다', () => {
    const dead = step(withPlayer(parseLevel(['.e@e']), { hp: 1 }), move('right'))

    expect(dead.player.hp).toBe(0)
    expect(isGameOver(dead)).toBe(true)
    expect(step(dead, move('left'))).toBe(dead)
  })
})

describe('step: 아이템', () => {
  it('물약을 밟으면 체력이 차고 물약이 사라진다', () => {
    const next = step(withPlayer(parseLevel(['@p']), { hp: 1 }), move('right'))

    expect(next.player.hp).toBe(1 + POTION_HEAL)
    expect(next.items).toEqual([])
  })

  it('물약으로 최대 체력을 넘지 않는다', () => {
    const next = step(withPlayer(parseLevel(['@p']), { hp: PLAYER_HP - 1 }), move('right'))

    expect(next.player.hp).toBe(PLAYER_HP)
  })

  it('체력이 가득 차 있으면 물약을 남겨 둔다', () => {
    const next = step(parseLevel(['@p']), move('right'))

    expect(next.player).toMatchObject({ x: 1, y: 0 })
    expect(next.items).toHaveLength(1)
  })

  it('물약을 남겨 둔 칸에 숫돌이 겹쳐 있어도 숫돌은 쓴다', () => {
    const potion = parseLevel(['@p'])
    const both: GameState = { ...potion, items: [...potion.items, { x: 1, y: 0, kind: 'whetstone' }] }

    expect(step(both, move('right')).items).toEqual(potion.items)
    expect(step(withPlayer(both, { hp: 1 }), move('right')).items).toEqual([])
  })

  it('숫돌을 밟으면 공격력이 오르고, 그만큼 적의 체력을 더 깎는다', () => {
    const sharpened = step(parseLevel(['@w']), move('right'))
    expect(sharpened.player.attack).toBe(PLAYER_ATTACK + WHETSTONE_ATTACK)
    expect(sharpened.items).toEqual([])

    const strong = withPlayer(parseLevel(['@e.']), { attack: ENEMY_HP })
    expect(step(strong, move('right')).enemies).toEqual([])
  })
})

describe('step: 적을 잡은 보상', () => {
  const strong = { hp: 1, attack: ENEMY_HP }

  it('잡은 적의 수를 센다', () => {
    const next = step(withPlayer(parseLevel(['e@e']), strong), move('right'))

    expect(next.kills).toBe(1)
    expect(step(parseLevel(['.@e']), move('right')).kills).toBe(0)
  })

  it('지역의 적을 모두 잡으면 체력을 회복한다', () => {
    const cleared = step(withPlayer(parseLevel(['@e']), strong), move('right'))
    expect(cleared.player.hp).toBe(1 + CLEAR_HEAL)

    const almostFull = withPlayer(parseLevel(['@e']), { ...strong, hp: PLAYER_HP - 1 })
    expect(step(almostFull, move('right')).player.hp).toBe(PLAYER_HP)
  })

  it('마지막 적은 쓰러진 자리에 숫돌을 떨어뜨린다', () => {
    const cleared = step(withPlayer(parseLevel(['@e']), strong), move('right'))
    expect(cleared.items).toEqual([{ x: 1, y: 0, kind: 'whetstone' }])

    const taken = step(cleared, move('right'))
    expect(taken.items).toEqual([])
    expect(taken.player.attack).toBe(strong.attack + WHETSTONE_ATTACK)
  })

  it('적이 남아 있거나, 원래 적이 없던 지역에서는 보상이 없다', () => {
    const oneLeft = withPlayer(parseLevel([`@e${'.'.repeat(ENEMY_SIGHT)}e`]), strong)
    const empty = withPlayer(parseLevel(['@.']), strong)

    for (const state of [oneLeft, empty]) {
      expect(step(state, move('right'))).toMatchObject({ items: [], player: { hp: 1 } })
    }
  })
})

describe('step: 전직', () => {
  const ready = { ...parseLevel(['e..@.']), kills: PROMOTION_KILLS }

  it('정해진 수만큼 잡으면 고를 수 있다', () => {
    expect(canPromote({ ...ready, kills: PROMOTION_KILLS - 1 })).toBe(false)
    expect(canPromote(ready)).toBe(true)
    expect(canPromote(withPlayer(ready, { hp: 0 }))).toBe(false)
  })

  it('고르기 전에는 움직일 수 없고, 고르는 동안 적은 움직이지 않는다', () => {
    expect(step(ready, move('right'))).toBe(ready)

    const promoted = step(ready, { type: 'promote', job: 'lancer' })
    expect(promoted.player.job).toBe('lancer')
    expect(promoted.enemies).toEqual(ready.enemies)
    expect(step(promoted, move('right')).player).toMatchObject({ x: 4, y: 0 })
  })

  it('아직 때가 아니거나 이미 전직했으면 고를 수 없다', () => {
    const early = { ...ready, kills: 0 }
    const knight = withPlayer(ready, { job: 'knight' })

    expect(step(early, { type: 'promote', job: 'warrior' })).toBe(early)
    expect(step(knight, { type: 'promote', job: 'warrior' })).toBe(knight)
  })

  it('직업과 잡은 수는 다음 지역에서도 이어진다', () => {
    const next = step({ ...withPlayer(parseLevel(['@>']), { job: 'warrior' }), kills: 9 }, move('right'))

    expect(next).toMatchObject({ areaNumber: 2, kills: 9, player: { job: 'warrior' } })
  })
})

describe('step: 직업', () => {
  const as = (job: Job | null, rows: string[], changes: Partial<Player> = {}) =>
    withPlayer(parseLevel(rows), { job, ...changes })
  const hpOf = (state: GameState) => state.enemies.map((enemy) => enemy.hp)

  it('기사: 때린 적 모두에게 반격하고, 한 턴에 한 번만 다친다', () => {
    const rows = ['.e.', 'e@.', '...']

    // 위의 적을 공격한 뒤 위와 왼쪽의 적에게 맞는다.
    const knight = step(as('knight', rows), move('up'))
    expect(knight.player.hp).toBe(PLAYER_HP - 1)
    // 위의 적은 공격과 반격을 모두 맞아 사라지고, 왼쪽 적은 반격만 맞는다.
    expect(hpOf(knight)).toEqual([ENEMY_HP - PLAYER_ATTACK])
    expect(knight.kills).toBe(1)

    const beginner = step(as(null, rows), move('up'))
    expect(beginner.player.hp).toBe(PLAYER_HP - 2)
  })

  it('기사: 반격으로 마지막 적을 잡아도 쓰러졌으면 회복하지 않는다', () => {
    const dead = step(as('knight', ['@e'], { hp: 1 }), move('right'))

    expect(dead).toMatchObject({ enemies: [], items: [], player: { hp: 0 } })
    expect(isGameOver(dead)).toBe(true)
  })

  it('창병: 두 칸 앞의 적을 제자리에서 찌른다', () => {
    const lancer = step(as('lancer', ['@.e']), move('right'))
    expect(lancer.player).toMatchObject({ x: 0, y: 0 })
    expect(hpOf(lancer)).toEqual([ENEMY_HP - PLAYER_ATTACK])

    expect(step(as(null, ['@.e']), move('right')).player).toMatchObject({ x: 1, y: 0 })
  })

  it('창병: 바로 앞에 적이 있으면 앞의 적만 찌르고, 벽 너머나 세 칸 앞은 찌르지 못한다', () => {
    expect(hpOf(step(as('lancer', ['@ee']), move('right')))).toEqual([
      ENEMY_HP - PLAYER_ATTACK,
      ENEMY_HP,
    ])

    const wall = as('lancer', ['@#e'])
    expect(targetsToward(wall, 'right')).toEqual([])
    expect(step(wall, move('right'))).toBe(wall)
    expect(step(as('lancer', ['@..e']), move('right')).player).toMatchObject({ x: 1, y: 0 })
  })

  it('전사: 공격하면 대각선까지 주변의 적을 모두 때린다', () => {
    const rows = ['e.e.', '.@e.', '....', '...e']
    const attack = { attack: ENEMY_HP }

    // 두 칸 떨어진 오른쪽 아래 적만 남는다.
    expect(step(as('warrior', rows, attack), move('right')).kills).toBe(3)
    expect(step(as(null, rows, attack), move('right')).kills).toBe(1)
  })

  it('전사: 앞에 적이 없으면 옆에 적이 있어도 움직인다', () => {
    expect(step(as('warrior', ['e@.']), move('right')).player).toMatchObject({ x: 2, y: 0 })
  })

  it.each(JOBS)('%s: 받은 상태를 고치지 않는다', (job) => {
    const before = as(job, ['eee', 'e@e', 'eee'])
    const copy = structuredClone(before)
    step(before, move('right'))

    expect(before).toEqual(copy)
  })
})

describe('step: 박쥐', () => {
  it('한 턴에 두 칸을 난다', () => {
    const next = step(parseLevel(['b.....@.']), move('right'))

    expect(next.enemies).toMatchObject([{ x: 2, y: 0 }])
    expect(next.player.hp).toBe(PLAYER_HP)
  })

  it('두 칸 앞에 있으면 다가와서 바로 문다', () => {
    const next = step(parseLevel(['b..@.']), move('left'))

    expect(next.enemies).toMatchObject([{ x: 1, y: 0 }])
    expect(next.player.hp).toBe(PLAYER_HP - 1)
  })

  it('세 칸 앞에 있으면 두 칸을 날아와도 물지 못한다', () => {
    const next = step(parseLevel(['b.@.']), move('right'))

    expect(next.enemies).toMatchObject([{ x: 2, y: 0 }])
    expect(next.player.hp).toBe(PLAYER_HP)
  })

  it('바로 옆에 있어도 한 턴에 한 번만 문다', () => {
    expect(step(parseLevel(['b@.']), move('right')).player.hp).toBe(PLAYER_HP - 1)
    expect(step(parseLevel(['b.@']), move('left')).player.hp).toBe(PLAYER_HP - 1)
  })
})

describe('step: 외눈 거인', () => {
  const OGRE = enemyStats(1, 'ogre')

  it('한 칸 다가온 다음 턴은 쉰다', () => {
    const first = step(parseLevel(['o....@..']), move('right'))
    expect(first.enemies).toMatchObject([{ x: 1, isResting: true }])

    const second = step(first, move('right'))
    expect(second.enemies).toMatchObject([{ x: 1, isResting: false }])
  })

  it('공격한 다음 턴은 쉬어서, 두 턴에 한 번만 때린다', () => {
    const first = step(parseLevel(['o@']), move('left'))
    expect(first.player.hp).toBe(PLAYER_HP - OGRE.attack)
    expect(first.enemies).toMatchObject([{ hp: OGRE.hp - PLAYER_ATTACK, isResting: true }])

    const second = step(first, move('left'))
    expect(second.player.hp).toBe(PLAYER_HP - OGRE.attack)
    expect(second.enemies).toMatchObject([{ isResting: false }])
  })

  it('멀리 있으면 쉬는 차례로 바뀌지 않는다', () => {
    const next = step(parseLevel([`o${'.'.repeat(ENEMY_SIGHT)}@.`]), move('right'))

    expect(next.enemies).toMatchObject([{ x: 0, isResting: false }])
  })
})

describe('step: 일어난 일(events)', () => {
  const typesOf = (state: GameState) => state.events.map(({ type }) => type)

  it('움직이기만 하면 step 하나이고, 지난 턴의 일은 남지 않는다', () => {
    const first = step(parseLevel(['.@e']), move('right'))
    expect(typesOf(first)).toEqual(['playerAttack', 'enemyHurt', 'enemyAttack'])

    expect(typesOf(step(parseLevel(['@..']), move('right')))).toEqual(['step'])
    expect(typesOf(step(first, move('left')))).toEqual(['step'])
  })

  it('마지막 적을 잡으면 쓰러진 자리와 회복한 양까지 순서대로 담긴다', () => {
    const next = step(
      withPlayer(parseLevel(['@e']), { attack: ENEMY_HP, hp: PLAYER_HP - 1 }),
      move('right'),
    )

    expect(next.events).toEqual([
      { type: 'playerAttack', direction: 'right' },
      { type: 'enemyHurt', id: 0, x: 1, y: 0, damage: ENEMY_HP },
      { type: 'enemyDeath', kind: 'grunt', x: 1, y: 0 },
      { type: 'clear' },
      { type: 'heal', amount: 1 },
    ])
  })

  it('기사가 막은 공격은 피해가 0이고, 반격당한 적도 담긴다', () => {
    const next = step(withPlayer(parseLevel(['e@.', '#e#']), { job: 'knight' }), move('left'))
    const attacks = next.events.filter((event) => event.type === 'enemyAttack')

    expect(attacks.map(({ damage }) => damage)).toEqual([1, 0])
    // 공격과 반격을 모두 맞은 왼쪽 적은 두 번, 아래 적은 반격으로 한 번 다친다.
    expect(typesOf(next).filter((type) => type === 'enemyHurt')).toHaveLength(3)
  })

  it('아이템, 전직, 다음 지역, 쓰러짐도 담긴다', () => {
    expect(typesOf(step(withPlayer(parseLevel(['@p']), { hp: 1 }), move('right')))).toEqual([
      'step',
      'takeItem',
      'heal',
    ])
    expect(typesOf(step(parseLevel(['@w']), move('right')))).toEqual(['step', 'takeItem'])
    expect(typesOf(step(parseLevel(['@>']), move('right')))).toEqual(['step', 'enterArea'])

    const ready = { ...parseLevel(['@.']), kills: PROMOTION_KILLS }
    expect(step(ready, { type: 'promote', job: 'knight' }).events).toEqual([
      { type: 'promote', job: 'knight' },
    ])

    const dead = step(withPlayer(parseLevel(['.@e']), { hp: 1 }), move('right'))
    expect(typesOf(dead).at(-1)).toBe('gameOver')
  })
})

describe('step: 다음 지역', () => {
  it('출구를 밟으면 체력과 공격력을 가지고 다른 컨셉의 다음 지역으로 간다', () => {
    const before = withPlayer(parseLevel(['e@>']), { hp: 3, attack: 4 })
    const next = step(before, move('right'))

    expect(next.areaNumber).toBe(2)
    expect(next.theme).not.toBe(before.theme)
    // 옆에 적이 있었지만 출구로 나가는 턴에는 맞지 않는다.
    expect(next.player).toMatchObject({ hp: 3, attack: 4 })
    expect(next.enemies.every(({ kind, hp }) => hp === enemyStats(2, kind).hp)).toBe(true)
  })

  it('같은 시드로 같은 입력을 하면 다음 지역도 같다', () => {
    const start = parseLevel(['@>'])

    expect(step(start, move('right'))).toEqual(step(start, move('right')))
    expect(step({ ...start, seed: 1 }, move('right')).map).not.toEqual(
      step(start, move('right')).map,
    )
  })
})

describe('newGame', () => {
  it('첫 지역에서 체력이 가득 찬 채로 시작한다', () => {
    const state = newGame(1)

    expect(state).toMatchObject({ seed: 1, areaNumber: 1, theme: 'cellar', kills: 0 })
    expect(state.player).toMatchObject({ hp: PLAYER_HP, attack: PLAYER_ATTACK, job: null })
  })
})
