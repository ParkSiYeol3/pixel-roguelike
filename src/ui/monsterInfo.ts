import type { Affinity, Element } from '../game/element'
import type { MonsterId } from '../game/monster'
import { elementTile, monsterTile } from '../scenes/tiles'
import { createSprite } from './sprite'

export const MONSTER_NAMES: Record<MonsterId, string> = {
  ghost: '한숨귀',
  slime: '첨벙이',
  imp: '화톳깨비',
  flower: '덥석꽃',
  spider: '땅거미',
  eye: '번뜩눈',

  bat: '그을날개',
  bee: '불똥벌',
  squirrel: '바람쥐',

  armor: '녹물기사',
  tree: '꾸벅나무',
  cyclops: '외눈돌쇠',

  crab: '게르마르',
  dragon: '엠브라스',
  vineQueen: '비네라',
  spiderQueen: '실케나',
  wizard: '모르볼트',
  owl: '아울로스',
}

export const ELEMENT_NAMES: Record<Element, string> = {
  water: '물',
  fire: '불',
  grass: '풀',
  earth: '땅',
  lightning: '번개',
  air: '공기',
}

/** 내가 때릴 때의 상성을 짧게 적은 말 */
export const AFFINITY_NAMES: Record<Affinity, string> = { strong: '2배', weak: '절반', even: '' }

export function createElementIcon(element: Element): HTMLElement {
  return createSprite(elementTile(element).frame, 'elements')
}

export function createMonsterIcon(monster: MonsterId): HTMLElement {
  return createSprite(monsterTile(monster).frame, 'monsters')
}
