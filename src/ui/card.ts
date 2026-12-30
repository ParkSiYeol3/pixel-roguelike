import { createSprite } from './sprite'

export type CardContent = {
  /** style.css의 .card[data-look]에서 색을 정한다. */
  readonly look: string
  /** 깃발 위에 크게 그릴 그림들. public/tiles/dungeon.png의 번호다. */
  readonly tiles: readonly number[]
  readonly title: string
  readonly subtitle: string
  /** 규칙을 보여 주는 칸 그림. 글자의 뜻은 CELLS에 있다. */
  readonly diagram: readonly string[]
  readonly text: string
  readonly keyLabel: string
  /** 2차 직업, 보스, 보물처럼 한 단계 높은 카드는 테두리를 금색으로 한다. */
  readonly isAdvanced?: boolean
}

/** 칸 그림의 글자마다 붙이는 CSS 클래스 */
const CELLS: Partial<Record<string, string>> = {
  '@': 'me',
  x: 'hit',
  '!': 'hit strong',
  '~': 'hit weak',
  '>': 'path',
  '#': 'shield',
  h: 'heart',
  '-': 'heart lost',
  '+': 'heart gained',
}

/** 깃발 모양 카드. 직업과 보물을 고를 때, 새 적을 소개할 때 함께 쓴다. 카드 전체가 버튼이다. */
export function createCard(content: CardContent, onClick: () => void): HTMLButtonElement {
  const card = document.createElement('button')
  card.type = 'button'
  card.className = 'card'
  card.dataset.look = content.look
  card.classList.toggle('advanced', content.isAdvanced ?? false)
  card.addEventListener('click', onClick)

  card.append(
    createBanner(content.tiles),
    createBlock('card-title', content.title),
    createBlock('card-subtitle', content.subtitle),
    createDiagram(content.diagram),
    createBlock('card-text', content.text),
    createBlock('key', content.keyLabel),
  )
  return card
}

/** 깃발 모양 배경 위에 그림을 크게 그린다. */
export function createBanner(tiles: readonly number[]): HTMLElement {
  const banner = createBlock('card-banner')
  banner.append(...tiles.map((tile) => createSprite(tile)))
  return banner
}

/** 같은 내용이 설명에 있어서 화면 낭독기에는 읽히지 않게 한다. */
function createDiagram(rows: readonly string[]): HTMLElement {
  const grid = createBlock('card-diagram')
  grid.ariaHidden = 'true'
  grid.style.setProperty('--columns', String(rows[0]?.length ?? 1))
  grid.append(
    ...rows.flatMap((row) => [...row].map((char) => createBlock(CELLS[char] ?? ''))),
  )
  return grid
}

export function createBlock(className: string, text = ''): HTMLElement {
  const element = document.createElement('span')
  element.className = className
  element.textContent = text
  return element
}
