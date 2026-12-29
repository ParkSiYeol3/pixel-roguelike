import { describe, expect, it } from 'vitest'
import { FIRST_JOBS, type Job } from '../game/job'
import { isConfirmKey, isMuteKey, isRestartKey, keyToAction } from './keyToAction'

const keyInput = (code: string, options = {}) => ({
  code,
  repeat: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  ...options,
})
const press = (code: string, options = {}, choices: readonly Job[] = []) =>
  keyToAction(keyInput(code, options), choices)

describe('keyToAction', () => {
  it.each([
    ['ArrowUp', 'up'],
    ['ArrowDown', 'down'],
    ['ArrowLeft', 'left'],
    ['ArrowRight', 'right'],
    ['KeyW', 'up'],
    ['KeyS', 'down'],
    ['KeyA', 'left'],
    ['KeyD', 'right'],
  ])('%s 키는 %s 이동이 된다', (code, direction) => {
    expect(press(code)).toEqual({ type: 'move', direction })
  })

  it('숫자 키는 지금 고를 수 있는 직업을 순서대로 고른다', () => {
    const pick = (code: string, choices: readonly Job[]) => press(code, {}, choices)

    expect(['Digit1', 'Digit2', 'Digit3'].map((code) => pick(code, FIRST_JOBS))).toEqual([
      { type: 'promote', job: 'knight' },
      { type: 'promote', job: 'lancer' },
      { type: 'promote', job: 'warrior' },
    ])
    expect(pick('Digit2', ['paladin', 'guardian'])).toEqual({ type: 'promote', job: 'guardian' })
    expect(pick('Digit3', ['paladin', 'guardian'])).toBeNull()
    expect(pick('Digit1', [])).toBeNull()
  })

  it('쓰지 않는 키, 누르고 있는 반복 입력, 단축키는 무시한다', () => {
    expect(press('KeyQ')).toBeNull()
    expect(press('KeyW', { repeat: true })).toBeNull()
    expect(press('KeyS', { metaKey: true })).toBeNull()
    expect(press('KeyD', { ctrlKey: true })).toBeNull()
  })
})

describe('isRestartKey', () => {
  it('R 키만 다시 시작으로 보고, 새로고침 단축키(Cmd+R)는 무시한다', () => {
    expect(isRestartKey(keyInput('KeyR'))).toBe(true)
    expect(isRestartKey(keyInput('KeyW'))).toBe(false)
    expect(isRestartKey(keyInput('KeyR', { metaKey: true }))).toBe(false)
  })
})

describe('isConfirmKey, isMuteKey', () => {
  it('Enter와 Space로 카드를 닫고, 방향키로는 닫지 않는다', () => {
    expect(['Enter', 'Space'].every((code) => isConfirmKey(keyInput(code)))).toBe(true)
    expect(['ArrowRight', 'KeyD', 'Digit1'].some((code) => isConfirmKey(keyInput(code)))).toBe(false)
    expect(isConfirmKey(keyInput('Enter', { repeat: true }))).toBe(false)
  })

  it('M 키로 소리를 끄고, 창 최소화 단축키(Cmd+M)는 무시한다', () => {
    expect(isMuteKey(keyInput('KeyM'))).toBe(true)
    expect(isMuteKey(keyInput('KeyM', { metaKey: true }))).toBe(false)
  })
})
