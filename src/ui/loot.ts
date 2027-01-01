import { tierOf } from '../game/blessing'
import type { Player } from '../game/state'
import { BLESSING_INFO, TIER_NAMES } from './blessingInfo'
import { createBlock } from './card'
import { createSprite } from './sprite'
import { TREASURE_INFO } from './treasureInfo'

type Loot = {
  readonly name: string
  readonly summary: string
  readonly rule: string
  /** 이름 옆에 적는 종류. 축복은 등급을 적는다. */
  readonly kind: string
  /** style.css의 [data-tier]에서 색을 정한다. */
  readonly tier: string
  readonly icon: HTMLElement
  readonly count: number
}

/** 이번 판에 얻은 보물과 축복. 그림을 누르면 아래에 설명이 나온다. */
export function createLoot({ treasures, blessings }: Player): HTMLElement {
  const loots: Loot[] = [
    ...countEach(treasures).map(([treasure, count]) => {
      const info = TREASURE_INFO[treasure]
      return { ...info, kind: '보물', tier: 'none', icon: createSprite(info.tile), count }
    }),
    ...countEach(blessings).map(([blessing, count]) => {
      const info = BLESSING_INFO[blessing]
      const tier = tierOf(blessing)
      const icon = createSprite(info.icon, 'blessings')
      return { ...info, kind: TIER_NAMES[tier], tier, icon, count }
    }),
  ]
  const buttons = loots.map(createButton)
  const details = loots.map(createDetail)

  const select = (chosen: number) => {
    buttons.forEach((button, i) => (button.ariaPressed = String(i === chosen)))
    details.forEach((detail, i) => detail.classList.toggle('chosen', i === chosen))
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i)))
  // 눌러 볼 수 있다는 것을 알 수 있게, 처음부터 하나를 골라 둔다.
  select(0)

  const icons = createBlock('loot-icons')
  icons.append(...buttons)
  const panel = createBlock('loot-details')
  panel.ariaLive = 'polite'
  panel.append(...details)

  const holder = createBlock('loot')
  holder.append(icons, panel)
  return holder
}

function createButton({ name, tier, icon, count }: Loot): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'owned'
  button.dataset.tier = tier
  button.ariaLabel = count > 1 ? `${name} ${count}개` : name
  button.append(icon)
  if (count > 1) button.append(createBlock('count', String(count)))
  return button
}

function createDetail({ name, summary, rule, kind, tier, count }: Loot): HTMLElement {
  const badge = createBlock('loot-kind', kind)
  badge.dataset.tier = tier
  const heading = createBlock('loot-heading', count > 1 ? `${name} x${count}` : name)
  heading.append(badge)

  const detail = createBlock('loot-detail')
  detail.append(heading, createBlock('loot-summary', summary), createBlock('loot-rule', rule))
  return detail
}

/** 같은 것끼리 모아서 몇 개인지 센다. 처음 얻은 순서를 지킨다. */
function countEach<T>(list: readonly T[]): [T, number][] {
  return [...new Set(list)].map((item) => [item, list.filter((other) => other === item).length])
}
