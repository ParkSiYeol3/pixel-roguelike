import {
  AMBUSH_DAMAGE,
  BARRIER_BLOCKS,
  CLEAR_HEAL,
  EXPLOSION_RANGE,
  FOCUS_STRIKES,
  FORGE_ATTACK,
  HERBS_HEAL,
  LEECH_KILLS,
  POTION_HEAL,
  REST_HEAL,
  STORM_RANGE,
  STRENGTH_ATTACK,
  VITALITY_HP,
  WHETSTONE_ATTACK,
} from '../game/balance'
import type { Blessing, Tier } from '../game/blessing'

type BlessingInfo = {
  readonly name: string
  readonly summary: string
  readonly rule: string
  /** public/tiles/blessings.png에서 몇 번째 그림인지 */
  readonly icon: number
  /** 글자의 뜻은 card.ts에 있다. */
  readonly diagram: readonly string[]
}

export const TIER_NAMES: Record<Tier, string> = {
  common: '일반',
  rare: '희귀',
  legendary: '전설',
}

export const BLESSING_INFO: Record<Blessing, BlessingInfo> = {
  strength: {
    name: '힘의 축복',
    summary: `공격력 +${STRENGTH_ATTACK}`,
    rule: `공격력이 ${STRENGTH_ATTACK} 오른다. 여러 번 고르면 겹친다.`,
    icon: 0,
    diagram: ['xx' + '!'.repeat(STRENGTH_ATTACK)],
  },
  vitality: {
    name: '생명의 축복',
    summary: `최대 체력 +${VITALITY_HP}`,
    rule: `최대 체력이 ${VITALITY_HP} 늘고, 그만큼 회복한다. 여러 번 고르면 겹친다.`,
    icon: 1,
    diagram: ['hh' + '+'.repeat(VITALITY_HP)],
  },
  herbs: {
    name: '약초의 축복',
    summary: `물약 회복 +${HERBS_HEAL}`,
    rule: `물약을 마시면 체력을 ${HERBS_HEAL} 더 회복한다. 여러 번 고르면 겹친다.`,
    icon: 2,
    diagram: ['h'.repeat(POTION_HEAL) + '+'.repeat(HERBS_HEAL)],
  },
  rest: {
    name: '휴식의 축복',
    summary: `모두 잡으면 체력 +${REST_HEAL}`,
    rule: `지역의 적을 모두 잡으면 체력을 ${REST_HEAL} 더 회복한다. 여러 번 고르면 겹친다.`,
    icon: 3,
    diagram: ['h'.repeat(CLEAR_HEAL) + '+'.repeat(REST_HEAL)],
  },
  ambush: {
    name: '기습의 축복',
    summary: `첫 공격 피해 +${AMBUSH_DAMAGE}`,
    rule: `아직 다치지 않은 적을 때리면 피해가 ${AMBUSH_DAMAGE} 더 들어간다. 여러 번 고르면 겹친다.`,
    icon: 4,
    diagram: ['@x' + '!'.repeat(AMBUSH_DAMAGE)],
  },
  leech: {
    name: '피의 축복',
    summary: `${LEECH_KILLS}마리마다 체력 +1`,
    rule: `적을 ${LEECH_KILLS}마리 쓰러뜨릴 때마다 체력을 1 회복한다.`,
    icon: 5,
    diagram: ['x'.repeat(LEECH_KILLS) + '.+'],
  },
  focus: {
    name: '집중의 축복',
    summary: `${FOCUS_STRIKES}번째 공격마다 피해 2배`,
    rule: `공격을 셀 때 ${FOCUS_STRIKES}번째마다 피해가 2배다. 준비되면 무기가 빛난다.`,
    icon: 6,
    diagram: ['x.'.repeat(FOCUS_STRIKES - 1) + '!'],
  },
  forge: {
    name: '대장장이의 축복',
    summary: `숫돌 공격력 +${FORGE_ATTACK}`,
    rule: `숫돌을 주우면 공격력이 ${WHETSTONE_ATTACK + FORGE_ATTACK} 오른다. 일찍 고를수록 크게 자란다.`,
    icon: 7,
    diagram: ['x'.repeat(WHETSTONE_ATTACK) + '!'.repeat(FORGE_ATTACK)],
  },
  barrier: {
    name: '방패의 축복',
    summary: `지역마다 공격 ${BARRIER_BLOCKS}번 막기`,
    rule: `지역마다 처음 맞는 공격 ${BARRIER_BLOCKS}번을 막는다. 여러 번 고르면 겹친다.`,
    icon: 8,
    diagram: ['@.' + '#'.repeat(BARRIER_BLOCKS)],
  },
  luck: {
    name: '행운의 축복',
    summary: '전설이 자주 나온다',
    rule: '다음 레벨부터 전설 축복이 훨씬 자주 나온다. 일찍 고를수록 좋다.',
    icon: 9,
    diagram: ['*.*.*'],
  },
  frost: {
    name: '서리의 손길',
    summary: '처음 맞은 적이 얼어붙는다',
    rule: '처음 맞고 살아남은 적은 얼어서 다음 턴을 쉰다. 보스도 언다.',
    icon: 10,
    diagram: ['@~.i'],
  },
  explosion: {
    name: '불꽃 장례',
    summary: '쓰러진 적이 폭발한다',
    rule: `쓰러진 적이 터져서 ${EXPLOSION_RANGE}칸 안의 적에게 그 적의 최대 체력만큼 피해를 준다. 이어서 터진다.`,
    icon: 11,
    diagram: ['xxxxxxx', 'xxx!xxx', 'xxxxxxx'],
  },
  reaper: {
    name: '사신의 낫',
    summary: '절반 남은 적은 바로 쓰러진다',
    rule: '맞고 나서 체력이 절반 이하로 남은 적은 바로 쓰러진다. 보스에게는 통하지 않는다.',
    icon: 12,
    diagram: ['hhhhh-----'],
  },
  storm: {
    name: '폭풍의 부름',
    summary: '공격마다 번개가 떨어진다',
    rule: `공격할 때마다 ${STORM_RANGE}칸 안의 가장 가까운 다른 적에게 공격력만큼 번개가 떨어진다.`,
    icon: 13,
    diagram: ['@x..!'],
  },
  glass: {
    name: '유리 칼',
    summary: '공격력 2배, 체력 절반',
    rule: '공격력이 2배가 되는 대신 최대 체력이 절반이 된다. 앞으로 오르는 공격력도 2배다.',
    icon: 14,
    diagram: ['x!.hhh---'],
  },
  undying: {
    name: '불사조의 깃털',
    summary: '지역마다 한 번 되살아난다',
    rule: '쓰러질 공격을 맞으면 버티고 체력을 모두 회복한다. 지역마다 한 번이다.',
    icon: 15,
    diagram: ['-----', '+++++'],
  },
}
