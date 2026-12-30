import { tierOf } from '../game/blessing'
import { firstJobOf, isFirstJob } from '../game/job'
import { blessingChoices, choicesOf, type Action, type GameState } from '../game/state'
import { BLESSING_INFO, TIER_NAMES } from './blessingInfo'
import { createBlock, createCard, type CardContent } from './card'
import { JOB_INFO } from './jobInfo'
import { TREASURE_INFO } from './treasureInfo'

const picker = document.querySelector<HTMLElement>('#picker')!
const heading = document.querySelector<HTMLElement>('#picker-heading')!
const note = document.querySelector<HTMLElement>('#picker-note')!
const cards = document.querySelector<HTMLElement>('#picker-cards')!
const extra = document.querySelector<HTMLElement>('#picker-extra')!

/** 직업, 보물, 축복을 고를 차례가 되면, 고를 수 있는 카드를 보여 준다. */
export function drawPicker(state: GameState, onPick: (choice: Action) => void) {
  const choices = choicesOf(state)
  const first = choices[0]
  picker.hidden = first === undefined
  if (!first) return

  const [title, description] = headingOf(state, first)
  heading.textContent = title
  note.textContent = description
  picker.dataset.tier = first.type === 'takeBlessing' ? tierOf(first.blessing) : ''

  const buttons = choices.map((choice, i) => {
    const keyLabel = String(i + 1)
    const pick = () => onPick(choice)
    return choice.type === 'reroll'
      ? createRerollButton(keyLabel, pick)
      : createCard({ ...contentOf(choice), keyLabel }, pick)
  })
  cards.replaceChildren(...buttons.filter((button) => button.matches('.card')))
  extra.replaceChildren(...buttons.filter((button) => !button.matches('.card')))
}

function headingOf(state: GameState, first: Action): readonly [string, string] {
  switch (first.type) {
    case 'takeTreasure':
      return ['보물을 하나 고르세요', '보물의 힘은 이번 판이 끝날 때까지 이어집니다.']
    case 'takeBlessing': {
      const tier = TIER_NAMES[tierOf(blessingChoices(state)[0]!)]
      return [`${tier} 축복을 하나 고르세요`, '직업이나 다른 축복과 겹쳐서 강해집니다.']
    }
    default: {
      const { job } = state.player
      const title = job ? `${JOB_INFO[job].name}의 다음 길을 고르세요` : '전직할 무기를 고르세요'
      return [title, '한 번 고르면 이번 판에서는 바꿀 수 없습니다.']
    }
  }
}

function createRerollButton(keyLabel: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'reroll'
  button.append('한 번 다시 뽑기', createBlock('key', keyLabel))
  button.addEventListener('click', onClick)
  return button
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
    case 'takeBlessing': {
      const { name, summary, rule, icon, diagram } = BLESSING_INFO[choice.blessing]
      return {
        look: tierOf(choice.blessing),
        sheet: 'blessings',
        tiles: [icon],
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
    case 'reroll':
      throw new Error(`카드로 고르지 않는 행동입니다: ${choice.type}`)
  }
}
