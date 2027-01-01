import { describe, expect, it } from 'vitest'
import {
  CLEAR_HEAL,
  ENEMY_SIGHT,
  enemyStats,
  FIRST_PROMOTION_LEVEL,
  GUARDIAN_BLOCKS,
  PALADIN_HEAL,
  PLAYER_ATTACK,
  PLAYER_HP,
  POTION_HEAL,
  RAGE_HP,
  SECOND_PROMOTION_LEVEL,
  WHETSTONE_ATTACK,
} from './balance'
import { blessingsEarned, killsForLevel } from './growth'
import { FIRST_JOBS, SECOND_JOBS, type Job } from './job'
import { parseLevel } from './level'
import type { Direction } from './map'
import {
  isGameOver,
  newGame,
  promotionChoices,
  step,
  targetsToward,
  type GameState,
  type Player,
} from './state'

const ENEMY_HP = enemyStats(1, 'grunt').hp
const FIRST_PROMOTION_KILLS = killsForLevel(FIRST_PROMOTION_LEVEL)
const SECOND_PROMOTION_KILLS = killsForLevel(SECOND_PROMOTION_LEVEL)

const move = (direction: Direction) => ({ type: 'move', direction }) as const

const withPlayer = (state: GameState, changes: Partial<Player>): GameState => ({
  ...state,
  player: { ...state.player, ...changes },
})

/** 그만큼 잡았고, 그동안 받을 축복은 모두 고른 상태. 싸움에 영향이 없는 행운으로 채운다. */
const withKills = (state: GameState, kills: number): GameState => ({
  ...withPlayer(state, { blessings: Array(blessingsEarned(kills)).fill('luck') }),
  kills,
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
  const ready = withKills(parseLevel(['e..@.']), FIRST_PROMOTION_KILLS)

  it('정해진 수만큼 잡으면 고를 수 있다', () => {
    expect(promotionChoices({ ...ready, kills: FIRST_PROMOTION_KILLS - 1 })).toEqual([])
    expect(promotionChoices(ready)).toEqual(FIRST_JOBS)
    expect(promotionChoices(withPlayer(ready, { hp: 0 }))).toEqual([])
  })

  it.each(FIRST_JOBS)('%s: 더 잡으면 이어지는 두 직업 중 하나를 고르고, 거기서 끝난다', (job) => {
    const first = withPlayer(ready, { job })
    const second = withKills(first, SECOND_PROMOTION_KILLS)
    const [left, right] = SECOND_JOBS[job]

    expect(promotionChoices({ ...second, kills: SECOND_PROMOTION_KILLS - 1 })).toEqual([])
    expect(promotionChoices(second)).toEqual([left, right])
    // 고르기 전에는 움직일 수 없다.
    expect(step(second, move('right'))).toBe(second)

    const promoted = step(second, { type: 'promote', job: right! })
    expect(promoted.player.job).toBe(right)
    expect(promotionChoices(promoted)).toEqual([])
  })

  it('다른 갈래의 2차 직업이나, 1차를 건너뛴 2차 직업은 고를 수 없다', () => {
    const knight = withKills(withPlayer(ready, { job: 'knight' }), SECOND_PROMOTION_KILLS)

    expect(step(knight, { type: 'promote', job: 'berserker' })).toBe(knight)
    expect(step(knight, { type: 'promote', job: 'lancer' })).toBe(knight)
    expect(step(ready, { type: 'promote', job: 'paladin' })).toBe(ready)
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
    const warrior = withPlayer(parseLevel(['@>']), { job: 'warrior' })
    const next = step(withKills(warrior, 9), move('right'))

    expect(next).toMatchObject({ areaNumber: 2, kills: 9, player: { job: 'warrior' } })
  })
})

const as = (job: Job | null, rows: string[], changes: Partial<Player> = {}) =>
  withPlayer(parseLevel(rows), { job, ...changes })
const hpOf = (state: GameState) => state.enemies.map((enemy) => enemy.hp)

describe('step: 직업', () => {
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

  it.each([...FIRST_JOBS, ...Object.values(SECOND_JOBS).flat()])('%s: 받은 상태를 고치지 않는다', (job) => {
    const before = as(job, ['eee', 'e@e', 'eee'])
    const copy = structuredClone(before)
    step(before, move('right'))

    expect(before).toEqual(copy)
  })
})

describe('step: 2차 직업', () => {
  /** 2배 피해를 견디고 남는 적의 체력을 볼 수 있게, 적의 체력을 넉넉하게 바꾼다. */
  const tough = (state: GameState): GameState => ({
    ...state,
    enemies: state.enemies.map((enemy) => ({ ...enemy, hp: 20 })),
  })
  const typesOf = (state: GameState) => state.events.map(({ type }) => type)

  it.each([
    ['paladin', 'guardian'],
    ['dragoon', 'pikeman'],
    ['berserker', 'executioner'],
  ] as const)('%s, %s: 1차 직업의 규칙이 그대로 남는다', (...jobs) => {
    for (const job of jobs) {
      // 기사: 반격, 창병: 두 칸 앞 찌르기, 전사: 대각선까지 공격
      const counter = step(as(job, ['@e'], { hp: 9 }), move('right'))
      const thrust = step(as(job, ['@.e.']), move('right'))
      const sweep = step(as(job, ['e..', '.@e'], { attack: 5, hp: 9 }), move('right'))

      const hits = typesOf(counter).filter((type) => type === 'enemyHurt')
      expect(hits).toHaveLength(jobs[0] === 'paladin' ? 2 : 1)
      expect(typesOf(thrust).includes('playerAttack')).toBe(jobs[0] === 'dragoon')
      expect(sweep.enemies).toHaveLength(jobs[0] === 'berserker' ? 0 : 1)
    }
  })

  it('성기사: 쓰러뜨린 적의 수만큼 바로 회복하고, 반격으로 쓰러뜨려도 회복한다', () => {
    const far = '.'.repeat(ENEMY_SIGHT + 1)
    const attack = as('paladin', [`@e${far}e`], { hp: 3, attack: ENEMY_HP })
    expect(step(attack, move('right')).player.hp).toBe(3 + PALADIN_HEAL)
    expect(step(withPlayer(attack, { job: 'knight' }), move('right')).player.hp).toBe(3)

    // 오른쪽으로 비켜서면 왼쪽 두 적이 다가오지 못하고, 옆의 적만 때렸다가 반격에 쓰러진다.
    const counter = as('paladin', [`.@.${far}e`, '#.e' + '#'.repeat(far.length + 1)], {
      hp: 5,
      attack: ENEMY_HP,
    })
    expect(step(counter, move('right')).player.hp).toBe(5 - 1 + PALADIN_HEAL)
  })

  it('성기사: 적의 차례보다 먼저 회복해서 버티지만, 쓰러진 뒤에는 회복하지 않는다', () => {
    const saved = step(as('paladin', ['e@e'], { hp: 1, attack: ENEMY_HP }), move('right'))
    // 1 + 1 - 1에서, 반격으로 마지막 적까지 쓰러뜨려 다시 1과 지역 보상을 얻는다.
    expect(saved.player.hp).toBe(1 + PALADIN_HEAL + CLEAR_HEAL)

    // 공격으로는 쓰러뜨리지 못하고, 맞아 쓰러지면서 한 반격이 적을 쓰러뜨린다.
    const dead = step(as('paladin', ['@e'], { hp: 1 }), move('right'))
    expect(dead).toMatchObject({ enemies: [], player: { hp: 0 } })
  })

  it('수호 기사: 정해진 횟수만큼 막고, 막으면서도 반격한다', () => {
    let state = tough(as('guardian', ['@e'], { blocks: GUARDIAN_BLOCKS }))
    for (let i = 0; i < GUARDIAN_BLOCKS; i++) state = step(state, move('right'))

    expect(state.player).toMatchObject({ hp: PLAYER_HP, blocks: 0 })
    // 공격과 반격을 합쳐 한 턴에 두 번씩 때렸다.
    expect(hpOf(state)).toEqual([20 - GUARDIAN_BLOCKS * 2])
    expect(step(state, move('right')).player.hp).toBe(PLAYER_HP - 1)
  })

  it('수호 기사: 여럿이 때려도 한 턴에 한 번만 막은 것으로 센다', () => {
    const next = step(tough(as('guardian', ['.e.', 'e@e'], { blocks: 2 })), move('up'))

    expect(next.player).toMatchObject({ hp: PLAYER_HP, blocks: 1 })
  })

  it('수호 기사: 전직할 때와 지역이 바뀔 때 막을 수 있는 횟수가 다시 찬다', () => {
    const ready = withKills(as('knight', ['@.']), SECOND_PROMOTION_KILLS)
    const promote = (job: Job) => step(ready, { type: 'promote', job }).player.blocks
    expect(promote('guardian')).toBe(GUARDIAN_BLOCKS)
    expect(promote('paladin')).toBe(0)

    const enter = (job: Job) => step(as(job, ['@>'], { blocks: 1 }), move('right')).player.blocks
    expect(enter('guardian')).toBe(GUARDIAN_BLOCKS)
    expect(enter('knight')).toBe(0)
  })

  it('용기병: 같은 방향으로 두 칸 달린 뒤 그대로 공격하면 피해가 2배다', () => {
    // 두 칸 달리는 동안 적도 다가와서, 세 번째 입력은 공격이 된다.
    const rush = (job: Job) => {
      let state = tough(as(job, ['@....e']))
      for (let i = 0; i < 3; i++) state = step(state, move('right'))
      return state
    }

    expect(rush('dragoon').player.x).toBe(2)
    expect(hpOf(rush('dragoon'))).toEqual([20 - PLAYER_ATTACK * 2])
    expect(hpOf(rush('lancer'))).toEqual([20 - PLAYER_ATTACK])
  })

  it('용기병: 방향이 다르거나, 한 칸만 달렸거나, 이미 공격한 뒤에는 2배가 아니다', () => {
    const hit = (run: Player['run']) =>
      step(tough(as('dragoon', ['@e'], { run })), move('right'))

    expect(hpOf(hit({ direction: 'right', steps: 2 }))).toEqual([18])
    expect(hpOf(hit({ direction: 'right', steps: 1 }))).toEqual([19])
    expect(hpOf(hit({ direction: 'left', steps: 5 }))).toEqual([19])
    expect(hpOf(hit(null))).toEqual([19])
    expect(hit({ direction: 'right', steps: 2 }).player.run).toBeNull()
  })

  it('달린 칸은 방향을 바꾸면 1부터 다시 세고, 지역이 바뀌면 사라진다', () => {
    const open = parseLevel(['@...', '....'])
    const runs = (['right', 'right', 'down', 'right'] as const).reduce<GameState[]>(
      (states, direction) => [...states, step(states.at(-1) ?? open, move(direction))],
      [],
    )

    expect(runs.map(({ player }) => player.run)).toEqual([
      { direction: 'right', steps: 1 },
      { direction: 'right', steps: 2 },
      { direction: 'down', steps: 1 },
      { direction: 'right', steps: 1 },
    ])
    expect(step(parseLevel(['@>']), move('right')).player.run).toBeNull()
  })

  it('장창병: 앞 세 칸의 적을 모두 찌르고, 떨어진 적에게는 절반(올림)만 들어간다', () => {
    const next = step(tough(as('pikeman', ['@eeee'], { attack: 3 })), move('right'))
    expect(hpOf(next)).toEqual([17, 18, 18, 20])

    expect(hpOf(step(tough(as('pikeman', ['@..e'])), move('right')))).toEqual([19])
    expect(step(as('pikeman', ['@...e']), move('right')).player).toMatchObject({ x: 1 })
  })

  it('장창병: 벽 너머의 적은 찌르지 못한다', () => {
    const wall = as('pikeman', ['@.#e', '...#'])

    expect(targetsToward(wall, 'right')).toEqual([])
    expect(step(wall, move('right')).player).toMatchObject({ x: 1, y: 0 })
  })

  it('광전사: 체력이 정해진 값 이하일 때만 피해가 2배다', () => {
    const hit = (job: Job, hp: number) => hpOf(step(tough(as(job, ['@e'], { hp })), move('right')))

    expect(hit('berserker', RAGE_HP)).toEqual([18])
    expect(hit('berserker', RAGE_HP + 1)).toEqual([19])
    expect(hit('warrior', RAGE_HP)).toEqual([19])
  })

  it('처형인: 쓰러뜨리면 적의 차례 없이 한 번 더 행동하고, 다음 공격은 2배다', () => {
    const rows = ['.e.', 'o@.', '...']
    const first = step(as('executioner', rows, { attack: ENEMY_HP }), move('up'))
    // 전사처럼 옆의 거인도 때렸지만 거인은 살아남았고, 이번 턴에는 때리지 못한다.
    expect(first.player).toMatchObject({ hp: PLAYER_HP, isNextDoubled: true })
    expect(first.enemies).toHaveLength(1)
    expect(typesOf(first)).toContain('extraTurn')

    const second = step(tough(first), move('left'))
    expect(hpOf(second)).toEqual([20 - ENEMY_HP * 2])
    expect(second.player.isNextDoubled).toBe(false)
    expect(second.player.hp).toBeLessThan(PLAYER_HP)

    const warrior = step(as('warrior', rows, { attack: ENEMY_HP }), move('up'))
    expect(warrior.player.hp).toBeLessThan(PLAYER_HP)
    expect(warrior.player.isNextDoubled).toBe(false)
  })

  it('처형인: 쓰러뜨리지 못하면 적의 차례가 오고, 2배 공격으로 쓰러뜨리면 다시 2배가 되지 않는다', () => {
    const miss = step(as('executioner', ['@e']), move('right'))
    expect(miss.player).toMatchObject({ hp: PLAYER_HP - 1, isNextDoubled: false })

    const far = '.'.repeat(ENEMY_SIGHT + 1)
    const doubled = as('executioner', [`@e${far}e`], { attack: ENEMY_HP, isNextDoubled: true })
    const next = step(doubled, move('right'))
    expect(next.player.isNextDoubled).toBe(false)
    expect(typesOf(next)).toContain('extraTurn')
  })

  it('처형인: 움직여도 2배가 남아 있고, 마지막 적을 쓰러뜨리면 한 번 더 행동할 일이 없다', () => {
    const waiting = as('executioner', ['@..'], { isNextDoubled: true })
    expect(step(waiting, move('right')).player.isNextDoubled).toBe(true)

    const last = step(as('executioner', ['@e'], { attack: ENEMY_HP }), move('right'))
    expect(typesOf(last)).not.toContain('extraTurn')
    expect(typesOf(last)).toContain('clear')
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
      { type: 'enemyHurt', id: 0, x: 1, y: 0, damage: ENEMY_HP, affinity: 'even' },
      { type: 'enemyDeath', kind: 'grunt', monster: 'spider', element: 'earth', x: 1, y: 0 },
      { type: 'absorb', element: 'earth', x: 1, y: 0 },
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

    const ready = withKills(parseLevel(['@.']), FIRST_PROMOTION_KILLS)
    expect(step(ready, { type: 'promote', job: 'knight' }).events).toEqual([
      { type: 'promote', job: 'knight' },
    ])

    const dead = step(withPlayer(parseLevel(['.@e']), { hp: 1 }), move('right'))
    expect(typesOf(dead).at(-1)).toBe('gameOver')
    // 결과 화면에서 누구에게 쓰러졌는지 보여 줄 때 쓴다.
    const bitten = step(withPlayer(parseLevel(['.@b']), { hp: 1, attack: 0 }), move('right'))
    expect(bitten.events).toContainEqual({
      type: 'enemyAttack',
      id: 0,
      monster: 'squirrel',
      damage: 1,
    })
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
