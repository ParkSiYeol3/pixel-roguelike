/** 타일 그림 한 장이 가로로 12칸이다. */
const SHEET_COLUMNS = 12

/** 게임에 쓰는 타일 그림을 HTML에서도 쓴다. 크기는 CSS의 --scale로 정한다. */
export function setSprite(element: HTMLElement, tile: number) {
  element.classList.add('sprite')
  element.style.setProperty('--column', String(tile % SHEET_COLUMNS))
  element.style.setProperty('--row', String(Math.floor(tile / SHEET_COLUMNS)))
}

export function createSprite(tile: number, className = ''): HTMLElement {
  const element = document.createElement('i')
  element.className = className
  setSprite(element, tile)
  return element
}
