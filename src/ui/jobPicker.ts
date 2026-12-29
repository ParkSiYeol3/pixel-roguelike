import { JOBS, type Job } from '../game/job'
import { canPromote, type GameState } from '../game/state'
import { createCard } from './card'
import { JOB_INFO } from './jobInfo'

const picker = document.querySelector<HTMLElement>('#job-picker')!
const cards = document.querySelector<HTMLElement>('#job-cards')!

/** 직업 카드를 한 번만 만들어 두고, 고를 차례가 되면 보여 준다. */
export function setupJobPicker(onPick: (job: Job) => void) {
  cards.replaceChildren(
    ...JOBS.map((job, i) => {
      const { name, weapon, rule, bodyTile, weaponTile, range } = JOB_INFO[job]
      return createCard(
        {
          look: job,
          tiles: [bodyTile, weaponTile],
          title: name,
          subtitle: weapon,
          diagram: range,
          text: rule,
          keyLabel: String(i + 1),
        },
        () => onPick(job),
      )
    }),
  )
}

export function drawJobPicker(state: GameState) {
  picker.hidden = !canPromote(state)
}
