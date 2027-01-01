/**
 * 공격의 속성. 앞의 속성이 바로 뒤의 속성을 이기고, 마지막은 다시 처음을 이긴다.
 * 물은 불을 끄고, 불은 풀을 태우고, 풀은 땅을 가르고, 땅은 번개를 삼키고, 번개는 공기를 찢고, 공기는 물을 말린다.
 */
export const ELEMENTS = ['water', 'fire', 'grass', 'earth', 'lightning', 'air'] as const
export type Element = (typeof ELEMENTS)[number]

/** 때리는 쪽에서 본 상성. strong: 이기는 속성이라 피해가 2배, weak: 지는 속성이라 피해가 절반, even: 그대로 */
export type Affinity = 'strong' | 'weak' | 'even'

/** 이 속성이 이기는 속성 */
export function preyOf(element: Element): Element {
  return ELEMENTS[(ELEMENTS.indexOf(element) + 1) % ELEMENTS.length]!
}

/** 이 속성을 이기는 속성 */
export function hunterOf(element: Element): Element {
  return ELEMENTS.find((other) => preyOf(other) === element)!
}

/** 아직 속성이 없으면(null) 누구에게나 그대로다. */
export function affinityOf(attacker: Element | null, defender: Element | null): Affinity {
  if (!attacker || !defender) return 'even'
  if (preyOf(attacker) === defender) return 'strong'
  return preyOf(defender) === attacker ? 'weak' : 'even'
}

/** 절반은 올림해서, 아무리 불리해도 1은 들어간다. */
export function applyAffinity(damage: number, affinity: Affinity): number {
  if (affinity === 'strong') return damage * 2
  return affinity === 'weak' ? Math.ceil(damage / 2) : damage
}
