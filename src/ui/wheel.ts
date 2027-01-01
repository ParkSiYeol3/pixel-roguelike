import { affinityOf, ELEMENTS, type Element } from '../game/element'
import { createBlock } from './card'
import { AFFINITY_NAMES, createElementIcon, ELEMENT_NAMES } from './monsterInfo'

/**
 * 여섯 속성을 이기는 순서대로 늘어놓는다. 마지막은 다시 처음을 이긴다.
 * 내 속성, 2배로 때리는 속성, 절반만 들어가는 속성을 표시한다.
 */
export function drawWheel(wheel: HTMLElement, mine: Element | null) {
  wheel.replaceChildren(
    ...ELEMENTS.map((element) => {
      const affinity = affinityOf(mine, element)
      const note = AFFINITY_NAMES[affinity]
      const item = document.createElement('li')
      item.dataset.affinity = affinity
      item.classList.toggle('mine', element === mine)
      item.title = `${ELEMENT_NAMES[element]}${element === mine ? ': 내 속성' : note && `: 피해 ${note}`}`
      item.append(createElementIcon(element))
      if (note) item.append(createBlock('note', note))
      return item
    }),
  )
}
