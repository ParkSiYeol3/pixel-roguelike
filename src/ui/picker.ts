import { firstJobOf, isFirstJob } from '../game/job'
import { choicesOf, type Action, type GameState } from '../game/state'
import { createCard, type CardContent } from './card'
import { JOB_INFO } from './jobInfo'
import { TREASURE_INFO } from './treasureInfo'

const picker = document.querySelector<HTMLElement>('#picker')!
const heading = document.querySelector<HTMLElement>('#picker-heading')!
const note = document.querySelector<HTMLElement>('#picker-note')!
const cards = document.querySelector<HTMLElement>('#picker-cards')!

/** 직업이나 보물을 고를 차례가 되면, 고를 수 있는 카드를 보여 준다. */
export function drawPicker(state: GameState, onPick: (choice: Action) => void) {
  const { job, isChoosingTreasure } = state.player
  const choices = choicesOf(state)

  picker.hidden = choices.length === 0
  if (isChoosingTreasure) {
    heading.textContent = '보물을 하나 고르세요'
    note.textContent = '보물의 힘은 이번 판이 끝날 때까지 이어집니다.'
  } else {
    heading.textContent = job
      ? `${JOB_INFO[job].name}의 다음 길을 고르세요`
      : '전직할 무기를 고르세요'
    note.textContent = '한 번 고르면 이번 판에서는 바꿀 수 없습니다.'
  }
  cards.replaceChildren(
    ...choices.map((choice, i) =>
      createCard({ ...contentOf(choice), keyLabel: String(i + 1) }, () => onPick(choice)),
    ),
  )
}

function contentOf(choice: Action): Omit<CardContent, 'keyLabel'> {
  switch (choice.type) {
    case 'takeTreasure': {
      const { name, summary, rule, tile, diagram } = TREASURE_INFO[choice.treasure]
      return {
        look: choice.treasure,
        isAdvanced: true,
        tiles: [tile],
        title: name,
        subtitle: summary,
        diagram,
        text: rule,
      }
    }
    case 'promote': {
      const { job } = choice
      const { name, weapon, rule, bodyTile, weaponTile, diagram } = JOB_INFO[job]
      return {
        // 2차 직업은 1차 직업의 색을 이어받는다.
        look: firstJobOf(job),
        isAdvanced: !isFirstJob(job),
        tiles: [bodyTile, weaponTile],
        title: name,
        subtitle: weapon,
        diagram,
        text: rule,
      }
    }
    case 'move':
      throw new Error('움직이는 것은 카드로 고르지 않습니다.')
  }
}
