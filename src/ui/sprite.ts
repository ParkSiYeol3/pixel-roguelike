/** public/tiles에 있는 그림. blessings는 축복 아이콘이다. */
export type Sheet = 'dungeon' | 'blessings'

/** 그림 한 장이 가로로 몇 칸인지 */
const COLUMNS: Record<Sheet, number> = { dungeon: 12, blessings: 16 }

/** 게임에 쓰는 타일 그림을 HTML에서도 쓴다. 크기는 CSS의 --scale로 정한다. */
export function setSprite(element: HTMLElement, tile: number, sheet: Sheet = 'dungeon') {
  const columns = COLUMNS[sheet]
  element.classList.add('sprite')
  element.dataset.sheet = sheet
  element.style.setProperty('--column', String(tile % columns))
  element.style.setProperty('--row', String(Math.floor(tile / columns)))
}

export function createSprite(tile: number, sheet: Sheet = 'dungeon'): HTMLElement {
  const element = document.createElement('i')
  setSprite(element, tile, sheet)
  return element
}
