import type { Element } from '../game/element'
import { createElementIcon } from './monsterInfo'
import { createSprite, type Sheet } from './sprite'

export type CardContent = {
  /** style.css의 .card[data-look]에서 색을 정한다. */
  readonly look: string
  /** 깃발 위에 크게 그릴 그림들. sheet 그림의 번호다. */
  readonly tiles: readonly number[]
  /** 적지 않으면 dungeon이다. */
  readonly sheet?: Sheet
  readonly title: string
  /** 몬스터의 속성. 이름 앞에 그린다. */
  readonly element?: Element
  readonly subtitle: string
  /** 규칙을 보여 주는 칸 그림. 글자의 뜻은 CELLS에 있다. */
  readonly diagram?: readonly string[]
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
  i: 'ice',
  '*': 'star',
}

/** 깃발 모양 카드. 직업, 보물, 축복을 고를 때, 새 적을 소개할 때 함께 쓴다. 카드 전체가 버튼이다. */
export function createCard(content: CardContent, onClick: () => void): HTMLButtonElement {
  const card = document.createElement('button')
  card.type = 'button'
  card.className = 'card'
  card.dataset.look = content.look
  card.classList.toggle('advanced', content.isAdvanced ?? false)
  card.addEventListener('click', onClick)

  const title = createBlock('card-title', content.title)
  if (content.element) title.prepend(createElementIcon(content.element))

  card.append(
    createBanner(content.tiles, content.sheet),
    title,
    createBlock('card-subtitle', content.subtitle),
    ...(content.diagram ? [createDiagram(content.diagram)] : []),
    createBlock('card-text', content.text),
    createBlock('key', content.keyLabel),
  )
  return card
}

/** 깃발 모양 배경 위에 그림을 크게 그린다. */
export function createBanner(tiles: readonly number[], sheet?: Sheet): HTMLElement {
  const banner = createBlock('card-banner')
  banner.append(...tiles.map((tile) => createSprite(tile, sheet)))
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
