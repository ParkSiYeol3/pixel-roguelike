import { LUCKY_TIER_CHANCES, TIER_CHANCES } from './balance'
import { createRng, randomInt } from './rng'
import type { Player } from './state'

/** 축복의 등급. 뒤로 갈수록 드물고 강하다. */
export const TIERS = ['common', 'rare', 'legendary'] as const
export type Tier = (typeof TIERS)[number]

/**
 * 레벨이 오를 때 셋 중 하나를 고르는 힘. 직업이나 다른 축복과 겹쳐서 커진다.
 *
 * 일반: 숫자가 오른다. 여러 번 고르면 겹친다.
 * strength(힘): 공격력이 오른다.
 * vitality(생명): 최대 체력이 늘고 그만큼 회복한다.
 * herbs(약초): 물약이 더 많이 회복한다.
 * rest(휴식): 지역의 적을 모두 잡으면 더 많이 회복한다.
 * ambush(기습): 아직 다치지 않은 적에게 더 세게 때린다.
 *
 * 희귀: 싸우는 방법이 달라진다. barrier만 겹친다.
 * leech(흡혈): 적을 몇 마리 쓰러뜨릴 때마다 회복한다.
 * focus(집중): 세 번째 공격마다 피해가 2배다.
 * barrier(방패): 지역마다 처음 맞는 공격을 막는다.
 * forge(대장장이): 숫돌로 공격력이 더 많이 오른다.
 * luck(행운): 전설이 더 자주 나온다.
 *
 * 전설: 한 판의 흐름을 바꾼다.
 * frost(서리): 처음 맞은 적은 얼어서 다음 턴을 쉰다.
 * explosion(폭발): 쓰러진 적이 터져서, 그 적의 최대 체력만큼 주변의 적도 다친다. 이어서 터진다.
 * reaper(사신): 체력이 절반 이하로 남은 적은 바로 쓰러진다.
 * storm(폭풍): 공격할 때마다 가까운 다른 적에게 번개가 떨어진다.
 * glass(유리 칼): 공격력이 2배가 되고 최대 체력이 절반이 된다.
 * undying(불사): 지역마다 한 번, 쓰러질 공격을 버티고 체력을 모두 회복한다.
 */
const BLESSINGS = {
  strength: { tier: 'common', isRepeatable: true },
  vitality: { tier: 'common', isRepeatable: true },
  herbs: { tier: 'common', isRepeatable: true },
  rest: { tier: 'common', isRepeatable: true },
  ambush: { tier: 'common', isRepeatable: true },
  leech: { tier: 'rare', isRepeatable: false },
  focus: { tier: 'rare', isRepeatable: false },
  barrier: { tier: 'rare', isRepeatable: true },
  forge: { tier: 'rare', isRepeatable: false },
  luck: { tier: 'rare', isRepeatable: false },
  frost: { tier: 'legendary', isRepeatable: false },
  explosion: { tier: 'legendary', isRepeatable: false },
  reaper: { tier: 'legendary', isRepeatable: false },
  storm: { tier: 'legendary', isRepeatable: false },
  glass: { tier: 'legendary', isRepeatable: false },
  undying: { tier: 'legendary', isRepeatable: false },
} as const satisfies Record<string, { readonly tier: Tier; readonly isRepeatable: boolean }>

export type Blessing = keyof typeof BLESSINGS
export const ALL_BLESSINGS = Object.keys(BLESSINGS) as readonly Blessing[]

/** 한 번에 보여 주는 축복의 수 */
export const OFFER_SIZE = 3

type Owner = Pick<Player, 'blessings'>

export function tierOf(blessing: Blessing): Tier {
  return BLESSINGS[blessing].tier
}

export function countOf({ blessings }: Owner, blessing: Blessing): number {
  return blessings.filter((owned) => owned === blessing).length
}

export function hasBlessing(owner: Owner, blessing: Blessing): boolean {
  return owner.blessings.includes(blessing)
}

/**
 * 이번에 고를 수 있는 축복 세 가지. 셋은 항상 등급이 같다.
 * 시드와 지금까지 고른 것으로만 정해져서, 언제 불러도 같은 것이 나온다. 다시 뽑으면 등급도 다시 정한다.
 */
export function offerBlessings(
  seed: number,
  owner: Pick<Player, 'blessings' | 'hasRerolled'>,
): readonly Blessing[] {
  const draw = owner.blessings.length * 2 + (owner.hasRerolled ? 1 : 0)
  // 시드가 이웃한 판끼리 비슷한 것이 나오지 않게 멀리 떨어뜨린다.
  const rng = createRng(Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(draw + 1, 0x85ebca6b))
  const chances = hasBlessing(owner, 'luck') ? LUCKY_TIER_CHANCES : TIER_CHANCES
  const roll = rng()
  const tier =
    roll < chances.legendary
      ? 'legendary'
      : roll < chances.legendary + chances.rare
        ? 'rare'
        : 'common'

  const isOpen = (blessing: Blessing) =>
    BLESSINGS[blessing].isRepeatable || !hasBlessing(owner, blessing)
  const open = ALL_BLESSINGS.filter((blessing) => tierOf(blessing) === tier && isOpen(blessing))
  // 높은 등급을 거의 다 모아서 셋이 안 되면 일반으로 채운다. 일반은 몇 번이든 고를 수 있어서 모자라지 않는다.
  const rest = ALL_BLESSINGS.filter((blessing) => tierOf(blessing) === 'common')
  return [...pickSome(rng, open), ...pickSome(rng, rest)].slice(0, OFFER_SIZE)
}

function pickSome(rng: () => number, options: readonly Blessing[]): readonly Blessing[] {
  const left = [...options]
  const picked: Blessing[] = []
  while (left.length > 0 && picked.length < OFFER_SIZE) {
    picked.push(...left.splice(randomInt(rng, 0, left.length - 1), 1))
  }
  return picked
}
