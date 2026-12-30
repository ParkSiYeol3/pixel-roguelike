import type { Item, Theme } from '../game/area'
import type { EnemyKind } from '../game/enemy'

export const TILE_SIZE = 16

/** 그림 파일과 그 안의 번호. 왼쪽 위가 0번이고, 오른쪽으로 갈수록 1씩 커진다. */
export type TileImage = { readonly sheet: 'dungeon' | 'town'; readonly frame: number }

const dungeon = (frame: number): TileImage => ({ sheet: 'dungeon', frame })
const town = (frame: number): TileImage => ({ sheet: 'town', frame })
/** 같은 그림을 여러 번 넣으면 그만큼 자주 나온다. */
const repeat = (tile: TileImage, count: number) => Array<TileImage>(count).fill(tile)

type StoneWall = {
  readonly kind: 'stone'
  /** 아래 칸이 바닥일 때 보이는 앞면 */
  readonly face: readonly TileImage[]
  readonly faceTint: number
  /** 윗면의 색과 테두리 색. 윗면은 페이지 배경색(style.css)과 같아야 이어져 보인다. */
  readonly top: number
  readonly edge: number
}

type TreeWall = {
  readonly kind: 'trees'
  readonly trees: readonly TileImage[]
  readonly ground: number
}

type ThemeLook = {
  readonly floors: readonly TileImage[]
  /** 벽 바로 아래 바닥. 그늘진 그림을 쓴다. */
  readonly shadedFloor?: TileImage
  readonly wall: StoneWall | TreeWall
  /** 벽이 부서진 자리. 아래에 깔리는 그림부터 들어 있다. */
  readonly rubble: readonly TileImage[]
  /** 벽이 부서질 때 튀는 조각의 색 */
  readonly debris: readonly number[]
  /** 기본 적은 규칙이 같고 생김새만 지역마다 다르다. */
  readonly grunt: TileImage
  /** 문을 지키는 보스 */
  readonly boss: TileImage
}

/** 새 컨셉을 만들면 여기에 생김새를 추가한다. */
export const THEME_LOOKS: Record<Theme, ThemeLook> = {
  cellar: {
    floors: [...repeat(dungeon(48), 12), dungeon(49)],
    shadedFloor: dungeon(50),
    wall: {
      kind: 'stone',
      face: [...repeat(dungeon(40), 8), dungeon(14), dungeon(28), dungeon(29)],
      faceTint: 0xffffff,
      top: 0x262b44,
      edge: 0x8b9bb4,
    },
    rubble: [dungeon(42)],
    debris: [0x8b9bb4, 0x5a6988, 0xc0cbdc],
    grunt: dungeon(121),
    boss: dungeon(84),
  },
  forest: {
    floors: [...repeat(town(0), 16), ...repeat(town(1), 6), town(2)],
    wall: {
      kind: 'trees',
      trees: [town(4), town(5), town(5), town(16), town(28)],
      ground: 0x3e8948,
    },
    rubble: [town(1), town(106)],
    debris: [0x63c74d, 0x3e8948, 0xb86f50],
    grunt: dungeon(122),
    boss: dungeon(122),
  },
  cave: {
    floors: [...repeat(dungeon(0), 40), dungeon(12), dungeon(24)],
    wall: {
      kind: 'stone',
      face: [dungeon(40), dungeon(14)],
      faceTint: 0xb08a9a,
      top: 0x2b1b2e,
      edge: 0x6b4a5e,
    },
    rubble: [dungeon(24)],
    debris: [0x6b4a5e, 0xb08a9a, 0x8b9bb4],
    grunt: dungeon(108),
    boss: dungeon(110),
  },
}

const BAT_TILE = dungeon(120)
const OGRE_TILE = dungeon(109)

export function enemyTile(kind: EnemyKind, theme: Theme): TileImage {
  const { grunt, boss } = THEME_LOOKS[theme]
  return { grunt, bat: BAT_TILE, ogre: OGRE_TILE, boss }[kind]
}

export const EXIT_TILE = dungeon(45)
/** 보스가 살아 있는 동안 문을 막는 쇠창살 */
export const EXIT_BARS_TILE = dungeon(77)
/** 횃불을 거는 벽. 무늬가 없어서 불꽃이 잘 보인다. */
export const TORCH_WALL_TILE = dungeon(40)
/** 빛나는 물이 흘러나오는 벽 */
export const SLIME_TILE = dungeon(20)
/** 그림자의 색. 그림의 테두리와 같은 색이다. */
export const SHADOW_COLOR = 0x181425
export const ITEM_TILES: Record<Item['kind'], TileImage> = {
  potion: dungeon(115),
  whetstone: dungeon(102),
  chest: dungeon(89),
}
/** 모서리만 있는 네모. 공격할 수 있는 적과 출구를 표시한다. */
export const MARKER_TILE = dungeon(60)
/** 빗금. 공격한 칸을 잠깐 보여 준다. */
export const HIT_TILE = dungeon(62)
