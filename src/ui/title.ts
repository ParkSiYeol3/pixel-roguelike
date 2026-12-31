import { knightName } from './names'

const panel = document.querySelector<HTMLElement>('#title')!
const knight = document.querySelector<HTMLElement>('#title-knight')!
const best = document.querySelector<HTMLElement>('#title-best')!

export function showTitle(knightNumber: number, bestArea: number) {
  knight.textContent = knightName(knightNumber)
  best.textContent = bestArea > 0 ? `최고 기록 ${bestArea}번째 지역` : ''
  panel.hidden = false
}

export function isTitleOpen(): boolean {
  return !panel.hidden
}

export function closeTitle() {
  panel.hidden = true
}
