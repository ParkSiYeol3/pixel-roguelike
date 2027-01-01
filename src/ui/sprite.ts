import type { TileImage } from '../scenes/tiles'

/** public/tiles에 있는 그림. blessings는 축복 아이콘이다. 그림 한 칸의 크기와 칸 수는 style.css에 있다. */
export type Sheet = Exclude<TileImage['sheet'], 'town'> | 'blessings'

/** dungeon은 한 줄에 12칸씩 여러 줄이고, 나머지는 모두 한 줄이다. */
const DUNGEON_COLUMNS = 12

/** 게임에 쓰는 타일 그림을 HTML에서도 쓴다. 크기는 CSS의 --scale로 정한다. */
export function setSprite(element: HTMLElement, tile: number, sheet: Sheet = 'dungeon') {
  const isDungeon = sheet === 'dungeon'
  element.classList.add('sprite')
  element.dataset.sheet = sheet
  element.style.setProperty('--column', String(isDungeon ? tile % DUNGEON_COLUMNS : tile))
  element.style.setProperty('--row', String(isDungeon ? Math.floor(tile / DUNGEON_COLUMNS) : 0))
}

export function createSprite(tile: number, sheet: Sheet = 'dungeon'): HTMLElement {
  const element = document.createElement('i')
  setSprite(element, tile, sheet)
  return element
}
