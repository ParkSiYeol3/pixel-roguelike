import { firstJobOf, isFirstJob, type Job } from '../game/job'
import { promotionChoices, type GameState } from '../game/state'
import { createCard } from './card'
import { JOB_INFO } from './jobInfo'

const picker = document.querySelector<HTMLElement>('#job-picker')!
const heading = document.querySelector<HTMLElement>('#job-heading')!
const cards = document.querySelector<HTMLElement>('#job-cards')!

/** 고를 차례가 되면 고를 수 있는 직업의 카드를 보여 준다. */
export function drawJobPicker(state: GameState, onPick: (job: Job) => void) {
  const { job } = state.player
  const choices = promotionChoices(state)

  picker.hidden = choices.length === 0
  heading.textContent = job
    ? `${JOB_INFO[job].name}의 다음 길을 고르세요`
    : '전직할 무기를 고르세요'
  cards.replaceChildren(...choices.map((choice, i) => createJobCard(choice, i + 1, onPick)))
}

function createJobCard(job: Job, order: number, onPick: (job: Job) => void): HTMLElement {
  const { name, weapon, rule, bodyTile, weaponTile, diagram } = JOB_INFO[job]
  return createCard(
    {
      // 2차 직업은 1차 직업의 색을 이어받는다.
      look: firstJobOf(job),
      isAdvanced: !isFirstJob(job),
      tiles: [bodyTile, weaponTile],
      title: name,
      subtitle: weapon,
      diagram,
      text: rule,
      keyLabel: String(order),
    },
    () => onPick(job),
  )
}
