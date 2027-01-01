import { describe, expect, it } from 'vitest'
import {
  AMBUSH_DAMAGE,
  BARRIER_BLOCKS,
  CLEAR_HEAL,
  EXPLOSION_RANGE,
  FOCUS_STRIKES,
  FORGE_ATTACK,
  GUARDIAN_BLOCKS,
  HERBS_HEAL,
  LEECH_KILLS,
  LUCKY_TIER_CHANCES,
  PLAYER_ATTACK,
  PLAYER_HP,
  POTION_HEAL,
  REST_HEAL,
  REVIVE_HP,
  STORM_RANGE,
  STRENGTH_ATTACK,
  TIER_CHANCES,
  VITALITY_HP,
  WHETSTONE_ATTACK,
} from './balance'
import {
  ALL_BLESSINGS,
  offerBlessings,
  OFFER_SIZE,
  tierOf,
  TIERS,
  type Blessing,
  type Tier,
} from './blessing'
import type { Enemy } from './enemy'
import { killsForLevel } from './growth'
import { parseLevel } from './level'
import type { Direction } from './map'
import { choicesOf, isGameOver, step, type GameState, type Player } from './state'

const move = (direction: Direction) => ({ type: 'move', direction }) as const
const take = (blessing: Blessing) => ({ type: 'takeBlessing', blessing }) as const
const withPlayer = (state: GameState, changes: Partial<Player>): GameState => ({
  ...state,
  player: { ...state.player, ...changes },
})
const typesOf = (state: GameState) => state.events.map(({ type }) => type)
const hpOf = (state: GameState) => state.enemies.map(({ hp }) => hp)

/** 축복을 가진 채로 싸움을 시작한다. 피해를 볼 수 있게, 적의 체력은 따로 정하지 않으면 넉넉하게 둔다. */
function battle(
  rows: string[],
  blessings: readonly Blessing[],
  changes: Partial<Player> = {},
  enemyHp: Pick<Enemy, 'hp' | 'maxHp'> = { hp: 20, maxHp: 20 },
): GameState {
  const state = parseLevel(rows)
  const enemies = state.enemies.map((enemy) => ({ ...enemy, ...enemyHp }))
  return withPlayer({ ...state, enemies }, { blessings, ...changes })
}

describe('offerBlessings', () => {
  const none = { blessings: [], hasRerolled: false }
  const SEEDS = Array.from({ length: 3000 }, (_, seed) => seed)

  it('등급이 같은 서로 다른 셋이 나오고, 같은 시드면 항상 같다', () => {
    for (const seed of SEEDS.slice(0, 300)) {
      const offer = offerBlessings(seed, none)

      expect(new Set(offer).size).toBe(OFFER_SIZE)
      expect(new Set(offer.map(tierOf)).size).toBe(1)
      expect(offerBlessings(seed, none)).toEqual(offer)
    }
  })

  it.each([
    ['처음에는', [], TIER_CHANCES],
    ['행운이 있으면', ['luck'], LUCKY_TIER_CHANCES],
  ] as const)('%s 정해진 확률에 가깝게 나온다', (_, blessings, chances) => {
    const counts: Record<Tier, number> = { common: 0, rare: 0, legendary: 0 }
    for (const seed of SEEDS) {
      counts[tierOf(offerBlessings(seed, { blessings, hasRerolled: false })[0]!)]++
    }

    for (const tier of TIERS) {
      expect(Math.abs(counts[tier] / SEEDS.length - chances[tier])).toBeLessThan(0.03)
    }
  })

  it('한 번만 고를 수 있는 축복은 다시 나오지 않고, 모자라면 일반으로 채운다', () => {
    const owned: readonly Blessing[] = ALL_BLESSINGS.filter(
      (blessing) => tierOf(blessing) !== 'common' && blessing !== 'undying',
    )
    const almostAll = { blessings: owned, hasRerolled: false }
    const offers = SEEDS.slice(0, 300).map((seed) => offerBlessings(seed, almostAll))

    for (const offer of offers) {
      expect(new Set(offer).size).toBe(OFFER_SIZE)
      // 방패는 겹칠 수 있어서 다시 나온다.
      const again = offer.filter((b) => owned.includes(b) && b !== 'barrier')
      expect(again).toEqual([])
    }
    expect(offers.some((offer) => offer.includes('undying'))).toBe(true)
  })
})

describe('step: 축복 고르기', () => {
  /** 한 마리만 더 잡으면 2레벨이 되는 상태 */
  const almost = withPlayer(
    { ...parseLevel(['@e.........e']), kills: killsForLevel(2) - 1 },
    { attack: 5 },
  )
  const leveled = step(almost, move('right'))

  it('레벨이 오르면 고를 때까지 움직일 수 없고, 고르는 동안 적은 움직이지 않는다', () => {
    expect(leveled.events).toContainEqual({ type: 'levelUp', level: 2 })
    const offer = offerBlessings(leveled.seed, leveled.player)
    expect(choicesOf(leveled)).toEqual([...offer.map(take), { type: 'reroll' }])
    expect(step(leveled, move('right'))).toBe(leveled)

    const taken = step(leveled, take(offer[0]!))
    expect(taken.player.blessings).toEqual([offer[0]])
    expect(taken.enemies).toEqual(leveled.enemies)
    expect(taken.events).toEqual([{ type: 'takeBlessing', blessing: offer[0] }])
    expect(choicesOf(taken)).toEqual([])
  })

  it('나오지 않은 축복이나, 레벨이 오르지 않았을 때는 고를 수 없다', () => {
    const offer = offerBlessings(leveled.seed, leveled.player)
    const other = ALL_BLESSINGS.find((blessing) => !offer.includes(blessing))!

    expect(step(leveled, take(other))).toBe(leveled)
    expect(step(almost, take(offer[0]!))).toBe(almost)
    expect(step(almost, { type: 'reroll' })).toBe(almost)
  })

  it('레벨마다 한 번만 다시 뽑고, 고르고 나면 다음 레벨에서 다시 뽑을 수 있다', () => {
    const rerolled = step(leveled, { type: 'reroll' })
    const offer = offerBlessings(leveled.seed, rerolled.player)

    expect(offer).not.toEqual(offerBlessings(leveled.seed, leveled.player))
    expect(choicesOf(rerolled)).toEqual(offer.map(take))
    expect(step(rerolled, { type: 'reroll' })).toBe(rerolled)
    expect(step(rerolled, take(offer[1]!)).player.hasRerolled).toBe(false)
  })

  it('한꺼번에 여러 레벨이 오르면 그만큼 이어서 고르고, 전직이 먼저 나온다', () => {
    let state: GameState = { ...parseLevel(['@.']), kills: killsForLevel(4) }
    const kinds: string[] = []
    while (choicesOf(state).length > 0 && kinds.length < 9) {
      const choice = choicesOf(state)[0]!
      kinds.push(choice.type)
      state = step(state, choice)
    }

    expect(kinds).toEqual(['promote', 'takeBlessing', 'takeBlessing'])
  })
})

/** 축복 하나를 고른 직후의 상태 */
function choose(blessing: Blessing, changes: Partial<Player> = {}): Player {
  const state = withPlayer({ ...parseLevel(['@.']), kills: killsForLevel(2) }, changes)
  const seed = Array.from({ length: 5000 }, (_, i) => i).find((i) =>
    offerBlessings(i, state.player).includes(blessing),
  )!
  return step({ ...state, seed }, take(blessing)).player
}

describe('step: 일반 축복', () => {
  it('힘: 공격력이 오른다', () => {
    expect(choose('strength').attack).toBe(PLAYER_ATTACK + STRENGTH_ATTACK)
  })

  it('생명: 최대 체력이 늘고 그만큼 회복한다', () => {
    expect(choose('vitality', { hp: 2 })).toMatchObject({
      hp: 2 + VITALITY_HP,
      maxHp: PLAYER_HP + VITALITY_HP,
    })
  })

  it('약초: 고른 수만큼 물약이 더 회복한다', () => {
    const drink = (blessings: Blessing[]) =>
      step(withPlayer(parseLevel(['@p']), { hp: 1, maxHp: 30, blessings }), move('right')).player.hp

    expect(drink(['herbs'])).toBe(1 + POTION_HEAL + HERBS_HEAL)
    expect(drink(['herbs', 'herbs'])).toBe(1 + POTION_HEAL + HERBS_HEAL * 2)
  })

  it('휴식: 지역의 적을 모두 잡으면 더 회복한다', () => {
    const state = battle(['@e'], ['rest', 'rest'], { hp: 1 }, { hp: 1, maxHp: 1 })

    expect(step(state, move('right')).player.hp).toBe(1 + CLEAR_HEAL + REST_HEAL * 2)
  })

  it('기습: 아직 다치지 않은 적에게만 더 세게 때린다', () => {
    const first = step(battle(['.@e'], ['ambush']), move('right'))
    const second = step(first, move('right'))

    expect(hpOf(first)).toEqual([20 - PLAYER_ATTACK - AMBUSH_DAMAGE])
    expect(hpOf(second)).toEqual([20 - PLAYER_ATTACK * 2 - AMBUSH_DAMAGE])
  })
})

describe('step: 희귀 축복', () => {
  it('피: 정해진 수만큼 쓰러뜨릴 때마다 회복한다', () => {
    const far = '.'.repeat(12)
    const kill = (kills: number) =>
      step(
        { ...battle([`@e${far}e`], ['leech'], { hp: 5 }, { hp: 1, maxHp: 1 }), kills },
        move('right'),
      ).player.hp

    expect(LEECH_KILLS).toBe(2)
    expect(kill(0)).toBe(5)
    expect(kill(1)).toBe(6)
  })

  it('집중: 정해진 횟수마다 마지막 공격의 피해가 2배다', () => {
    let state = battle(['.@e'], ['focus'], { hp: 9 })
    const damages = Array.from({ length: FOCUS_STRIKES * 2 }, () => {
      const before = hpOf(state)[0]!
      state = step(state, move('right'))
      return before - hpOf(state)[0]!
    })

    expect(damages).toEqual([1, 1, 2, 1, 1, 2])
  })

  it('대장장이: 숫돌로 공격력이 더 오른다', () => {
    const state = withPlayer(parseLevel(['@w']), { blessings: ['forge'] })

    expect(step(state, move('right')).player.attack).toBe(
      PLAYER_ATTACK + WHETSTONE_ATTACK + FORGE_ATTACK,
    )
  })

  it('방패: 고르자마자 막을 수 있고, 지역마다 다시 차며, 수호 기사와 겹친다', () => {
    expect(choose('barrier').blocks).toBe(BARRIER_BLOCKS)

    const struck = step(battle(['.@e'], ['barrier'], { blocks: 1 }), move('right'))
    expect(struck.player).toMatchObject({ hp: PLAYER_HP, blocks: 0 })
    expect(step(struck, move('right')).player.hp).toBe(PLAYER_HP - 1)

    const blessings: Blessing[] = ['barrier', 'barrier']
    const guardian = withPlayer(parseLevel(['@>']), { job: 'guardian', blessings })
    expect(step(guardian, move('right')).player.blocks).toBe(GUARDIAN_BLOCKS + BARRIER_BLOCKS * 2)
  })
})

describe('step: 전설 축복', () => {
  it('서리: 처음 맞은 적은 다음 차례를 쉬고, 두 번째부터는 쉬지 않는다', () => {
    const first = step(battle(['.@e'], ['frost']), move('right'))
    expect(typesOf(first)).toEqual(['playerAttack', 'enemyHurt', 'freeze'])
    expect(first.player.hp).toBe(PLAYER_HP)

    const second = step(first, move('right'))
    expect(typesOf(second)).toEqual(['playerAttack', 'enemyHurt', 'enemyAttack'])
  })

  it('사신: 절반 이하로 남은 적은 바로 쓰러지지만, 보스는 버틴다', () => {
    const swing = (rows: string[], attack: number) =>
      hpOf(step(battle(rows, ['reaper'], { attack }), move('right')))[0]

    expect(swing(['.@e'], 9)).toBe(11)
    expect(swing(['.@e'], 10)).toBeUndefined()
    expect(swing(['.@B'], 10)).toBe(10)
  })

  it('폭풍: 공격하지 않은 적 가운데 가장 가까운 하나에게 번개가 떨어진다', () => {
    const near = step(battle(['e.@e', '....'], ['storm']), move('right'))
    expect(hpOf(near)).toEqual([19, 19])

    const far = '.'.repeat(STORM_RANGE)
    const tooFar = step(battle([`e${far}@e`], ['storm']), move('right'))
    expect(hpOf(tooFar)).toEqual([20, 19])

    const alone = step(battle(['.@e'], ['storm']), move('right'))
    expect(typesOf(alone)).not.toContain('storm')
  })

  it('폭발: 쓰러진 적이 터져서 주변의 적이 다치고, 쓰러지면 이어서 터진다', () => {
    const rows = ['#..e......', '@e...e....', '#..e....e.']
    const state = battle(rows, ['explosion'], {}, { hp: 1, maxHp: 8 })
    const next = step(state, move('right'))

    // 떨어져 있는 적들이 차례로 터진다.
    expect(next.enemies).toEqual([])
    expect(next.kills).toBe(5)
    expect(typesOf(next).filter((type) => type === 'explode')).toHaveLength(5)

    // 범위 밖의 적에게는 닿지 않고, 피해는 쓰러진 적의 최대 체력만큼이다.
    const tough = battle([`@ee${'.'.repeat(EXPLOSION_RANGE - 1)}e`], ['explosion'])
    const weak = {
      ...tough,
      enemies: tough.enemies.map((enemy, i) => (i === 0 ? { ...enemy, hp: 1, maxHp: 8 } : enemy)),
    }
    expect(hpOf(step(weak, move('right')))).toEqual([12, 20])
  })

  it('폭발: 기사의 반격으로 쓰러진 적도 터진다', () => {
    const state = battle(['e@e.', '####'], ['explosion'], { job: 'knight' }, { hp: 2, maxHp: 8 })
    const next = step(state, move('right'))

    expect(next.enemies).toEqual([])
    expect(typesOf(next)).toContain('explode')
  })

  it('유리 칼: 최대 체력이 절반이 되고, 공격력은 앞으로 오를 것까지 2배다', () => {
    const glass = choose('glass', { hp: 9 })
    expect(glass.maxHp).toBe(PLAYER_HP / 2)
    expect(glass.hp).toBeLessThanOrEqual(glass.maxHp)

    const swing = (attack: number) =>
      hpOf(step(battle(['.@e'], ['glass'], { attack }), move('right')))
    expect(swing(1)).toEqual([18])
    expect(swing(4)).toEqual([12])
  })

  it('불사조의 깃털: 지역마다 한 번, 쓰러질 공격을 버티고 모두 회복한다', () => {
    const state = battle(['.@ee'], ['undying'], { hp: 1 })
    const saved = step(state, move('right'))
    expect(saved.player).toMatchObject({ hp: PLAYER_HP, hasEndured: true })
    expect(typesOf(saved)).toContain('endure')

    const again = step(withPlayer(saved, { hp: 1 }), move('right'))
    expect(isGameOver(again)).toBe(true)

    const nextArea = step(
      withPlayer(parseLevel(['@>']), { blessings: ['undying'], hasEndured: true }),
      move('right'),
    )
    expect(nextArea.player.hasEndured).toBe(false)
  })

  it('불사조의 깃털: 버틴 턴에는 다른 적에게도 다치지 않고, 부활의 지팡이보다 먼저 쓰인다', () => {
    const state = battle(['e@e', '.e.'], ['undying'], { hp: 1, revives: 1 })
    const saved = step(state, move('right'))
    expect(saved.player).toMatchObject({ hp: PLAYER_HP, revives: 1 })

    const second = step(withPlayer(saved, { hp: 1 }), move('right'))
    expect(second.player).toMatchObject({ hp: REVIVE_HP, revives: 0 })
  })
})

describe('step: 겹치는 축복', () => {
  it('유리 칼, 집중, 광전사의 2배는 모두 곱해진다', () => {
    const enraged = { job: 'berserker', attack: 2, hp: 4, strikes: FOCUS_STRIKES - 1 } as const
    const state = battle(['.@e'], ['glass', 'focus'], enraged)

    expect(hpOf(step(state, move('right')))).toEqual([20 - 2 * 2 * 2 * 2])
  })

  it('번개에 맞은 적에게도 서리와 사신이 통하고, 쓰러지면 터진다', () => {
    const blessings: Blessing[] = ['storm', 'reaper', 'explosion', 'frost']
    const base = battle(['e.@e', '....'], blessings, { attack: 10 })
    // 땅은 번개를 이기므로, 번개가 그대로 들어가는 불로 바꾼다.
    const enemies = base.enemies.map((enemy) => ({ ...enemy, element: 'fire' as const }))
    const next = step({ ...base, enemies }, move('right'))

    expect(next.enemies).toEqual([])
    expect(typesOf(next).filter((type) => type === 'reap')).toHaveLength(2)
    expect(typesOf(next).filter((type) => type === 'explode')).toHaveLength(2)
  })
})
