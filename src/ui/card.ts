import { createSprite } from './sprite'

export type CardContent = {
  /** style.css의 .card[data-look]에서 색을 정한다. */
  readonly look: string
  /** 깃발 위에 크게 그릴 그림들. public/tiles/dungeon.png의 번호다. */
  readonly tiles: readonly number[]
  readonly title: string
  readonly subtitle: string
  /** 규칙을 보여 주는 칸 그림. @는 주인공, x는 닿는 칸, .은 빈칸이다. */
  readonly diagram: readonly string[]
  readonly text: string
  readonly keyLabel: string
}

/** 깃발 모양 카드. 직업 선택과 새 적 소개에 함께 쓴다. 카드 전체가 버튼이다. */
export function createCard(content: CardContent, onClick: () => void): HTMLButtonElement {
  const card = document.createElement('button')
  card.type = 'button'
  card.className = 'card'
  card.dataset.look = content.look
  card.addEventListener('click', onClick)

  const banner = createBlock('card-banner')
  banner.append(...content.tiles.map((tile) => createSprite(tile)))

  card.append(
    banner,
    createBlock('card-title', content.title),
    createBlock('card-subtitle', content.subtitle),
    createDiagram(content.diagram),
    createBlock('card-text', content.text),
    createBlock('key', content.keyLabel),
  )
  return card
}

/** 같은 내용이 설명에 있어서 화면 낭독기에는 읽히지 않게 한다. */
function createDiagram(rows: readonly string[]): HTMLElement {
  const grid = createBlock('card-diagram')
  grid.ariaHidden = 'true'
  grid.style.setProperty('--columns', String(rows[0]?.length ?? 1))
  grid.append(
    ...rows.flatMap((row) =>
      [...row].map((char) => createBlock(char === '@' ? 'me' : char === 'x' ? 'hit' : '')),
    ),
  )
  return grid
}

function createBlock(className: string, text = ''): HTMLElement {
  const element = document.createElement('span')
  element.className = className
  element.textContent = text
  return element
}
