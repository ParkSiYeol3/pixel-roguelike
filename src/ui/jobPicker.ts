import { JOBS, type Job } from '../game/job'
import { canPromote, type GameState } from '../game/state'
import { JOB_INFO } from './jobInfo'
import { createSprite } from './sprite'

const picker = document.querySelector<HTMLElement>('#job-picker')!
const cards = document.querySelector<HTMLElement>('#job-cards')!

/** 직업 카드를 한 번만 만들어 두고, 고를 차례가 되면 보여 준다. */
export function setupJobPicker(onPick: (job: Job) => void) {
  cards.replaceChildren(...JOBS.map((job, i) => createCard(job, i + 1, () => onPick(job))))
}

export function drawJobPicker(state: GameState) {
  picker.hidden = !canPromote(state)
}

function createCard(job: Job, number: number, onClick: () => void): HTMLElement {
  const { name, weapon, rule, bodyTile, weaponTile, range } = JOB_INFO[job]

  const card = document.createElement('button')
  card.type = 'button'
  card.className = 'job-card'
  card.dataset.job = job
  card.addEventListener('click', onClick)

  const banner = createBlock('job-banner')
  banner.append(createSprite(bodyTile), createSprite(weaponTile))

  card.append(
    banner,
    createBlock('job-name', name),
    createBlock('job-weapon', weapon),
    createRange(range),
    createBlock('job-rule', rule),
    createBlock('key', String(number)),
  )
  return card
}

/** 공격 범위를 작은 칸으로 그린다. 같은 내용이 설명에 있어서 화면 낭독기에는 읽히지 않게 한다. */
function createRange(rows: readonly string[]): HTMLElement {
  const grid = createBlock('job-range')
  grid.ariaHidden = 'true'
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
