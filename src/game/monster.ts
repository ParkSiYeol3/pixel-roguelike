import type { Theme } from './area'
import type { Element } from './element'
import type { EnemyKind } from './enemy'

/** 몬스터마다 속성과 움직이는 방법이 정해져 있다. 이름은 src/ui/monsterInfo.ts에 있다. */
export const MONSTERS = {
  ghost: { kind: 'grunt', element: 'air' },
  slime: { kind: 'grunt', element: 'water' },
  imp: { kind: 'grunt', element: 'fire' },
  flower: { kind: 'grunt', element: 'grass' },
  spider: { kind: 'grunt', element: 'earth' },
  eye: { kind: 'grunt', element: 'lightning' },

  bat: { kind: 'bat', element: 'fire' },
  bee: { kind: 'bat', element: 'fire' },
  squirrel: { kind: 'bat', element: 'air' },

  armor: { kind: 'ogre', element: 'water' },
  tree: { kind: 'ogre', element: 'grass' },
  cyclops: { kind: 'ogre', element: 'earth' },

  crab: { kind: 'boss', element: 'water' },
  dragon: { kind: 'boss', element: 'fire' },
  vineQueen: { kind: 'boss', element: 'grass' },
  spiderQueen: { kind: 'boss', element: 'earth' },
  wizard: { kind: 'boss', element: 'lightning' },
  owl: { kind: 'boss', element: 'air' },
} as const satisfies Record<string, { readonly kind: EnemyKind; readonly element: Element }>

export type MonsterId = keyof typeof MONSTERS

/**
 * 지역마다 나오는 몬스터. 기본 적 셋은 앞의 속성이 뒤의 속성을 이긴다.
 * 그래서 순서대로 잡으면 옮겨 온 속성으로 계속 2배를 때릴 수 있다.
 * 보스의 속성은 그 셋 안에 있어서, 바로 앞에 누구를 잡느냐로 유리하게 만들 수 있다.
 */
const THEME_MONSTERS: Record<Theme, Record<EnemyKind, readonly MonsterId[]>> = {
  cellar: {
    grunt: ['ghost', 'slime', 'imp'],
    bat: ['bat'],
    ogre: ['armor'],
    boss: ['crab', 'dragon'],
  },
  forest: {
    grunt: ['imp', 'flower', 'spider'],
    bat: ['bee'],
    ogre: ['tree'],
    boss: ['vineQueen', 'spiderQueen'],
  },
  cave: {
    grunt: ['spider', 'eye', 'ghost'],
    bat: ['squirrel'],
    ogre: ['cyclops'],
    boss: ['wizard', 'owl'],
  },
}

/** 그 지역에서 n번째로 나오는 몬스터. 같은 종류가 여럿이면 돌아가며 나와서 고르게 섞인다. */
export function monsterAt(theme: Theme, kind: EnemyKind, n: number): MonsterId {
  const options = THEME_MONSTERS[theme][kind]
  return options[n % options.length]!
}
