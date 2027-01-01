import type Phaser from 'phaser'
import type { GameEvent } from '../game/events'
import { firstJobOf, type FirstJob, type Job } from '../game/job'

type Sound = { readonly file: string; readonly volume: number }

/** public/sounds에 있는 파일과 크기. 자주 나는 소리일수록 작게 한다. */
const SOUNDS = {
  step: { file: 'sfx_movement_footsteps5', volume: 0.15 },
  punch: { file: 'sfx_wpn_punch3', volume: 0.5 },
  sword: { file: 'sfx_wpn_sword1', volume: 0.25 },
  spear: { file: 'sfx_wpn_sword2', volume: 0.25 },
  axe: { file: 'sfx_wpn_sword3', volume: 0.4 },
  enemyHurt: { file: 'sfx_damage_hit1', volume: 0.35 },
  enemyDeath: { file: 'sfx_exp_shortest_soft1', volume: 0.5 },
  playerHurt: { file: 'sfx_sounds_damage3', volume: 0.5 },
  block: { file: 'sfx_sounds_impact7', volume: 0.35 },
  potion: { file: 'sfx_sounds_powerup15', volume: 0.3 },
  whetstone: { file: 'sfx_sounds_powerup5', volume: 0.3 },
  clear: { file: 'sfx_sounds_fanfare1', volume: 0.4 },
  door: { file: 'sfx_movement_dooropen2', volume: 0.35 },
  promote: { file: 'sfx_sounds_powerup2', volume: 0.3 },
  gameOver: { file: 'sfx_sounds_negative2', volume: 0.4 },
  card: { file: 'sfx_sounds_interaction25', volume: 0.35 },
  locate: { file: 'sfx_sounds_fanfare2', volume: 0.4 },
  extraTurn: { file: 'sfx_coin_double1', volume: 0.35 },
  confirm: { file: 'sfx_menu_select1', volume: 0.25 },
  bossArea: { file: 'sfx_alarm_loop7', volume: 0.4 },
  bossAim: { file: 'sfx_sounds_error10', volume: 0.35 },
  bossStrike: { file: 'sfx_exp_short_hard1', volume: 0.45 },
  bossSummon: { file: 'sfx_sounds_powerup16', volume: 0.3 },
  bossDeath: { file: 'sfx_exp_medium7', volume: 0.5 },
  breakWalls: { file: 'sfx_sounds_impact12', volume: 0.3 },
  absorb: { file: 'sfx_sounds_button6', volume: 0.25 },
  locked: { file: 'sfx_sounds_impact5', volume: 0.3 },
  chest: { file: 'sfx_coin_cluster3', volume: 0.35 },
  takeTreasure: { file: 'sfx_sounds_fanfare3', volume: 0.4 },
  revive: { file: 'sfx_sounds_powerup9', volume: 0.3 },
  levelUp: { file: 'sfx_sounds_powerup3', volume: 0.3 },
  legendary: { file: 'sfx_sounds_powerup12', volume: 0.3 },
  takeBlessing: { file: 'sfx_sounds_powerup8', volume: 0.3 },
  reroll: { file: 'sfx_sounds_pause4_in', volume: 0.3 },
  freeze: { file: 'sfx_exp_shortest_soft6', volume: 0.3 },
  reap: { file: 'sfx_exp_shortest_hard9', volume: 0.35 },
  storm: { file: 'sfx_exp_short_hard4', volume: 0.3 },
  explode: { file: 'sfx_exp_short_hard6', volume: 0.35 },
  endure: { file: 'sfx_sounds_powerup13', volume: 0.3 },
} satisfies Record<string, Sound>

export type SoundName = keyof typeof SOUNDS

/** 소리를 다 받을 때까지 기다리면 게임이 늦게 시작되므로, 맵을 먼저 보여 준 다음에 부른다. */
export function loadSounds(scene: Phaser.Scene) {
  for (const [name, { file }] of Object.entries(SOUNDS)) {
    // 다시 시작할 때는 이미 받아 두었다.
    if (!scene.cache.audio.exists(name)) scene.load.audio(name, `/sounds/${file}.wav`)
  }
  scene.load.start()
}

export function playSound(scene: Phaser.Scene, name: SoundName, delayMs = 0) {
  // 아직 받지 못한 소리는 건너뛴다.
  if (!scene.cache.audio.exists(name)) return
  scene.sound.play(name, {
    volume: SOUNDS[name].volume,
    delay: delayMs / 1000,
    // 같은 소리가 되풀이돼도 덜 지루하게 음높이를 조금씩 바꾼다. 단위는 100이 반음이다.
    detune: Math.random() * 200 - 100,
  })
}

const WEAPON_SOUNDS: Record<FirstJob, SoundName> = {
  knight: 'sword',
  lancer: 'spear',
  warrior: 'axe',
}

/** 일어난 일에 맞는 소리. 소리가 없는 일이면 null이다. */
export function soundOf(event: GameEvent, job: Job | null): SoundName | null {
  switch (event.type) {
    case 'playerAttack':
      return job ? WEAPON_SOUNDS[firstJobOf(job)] : 'punch'
    case 'enemyAttack':
      return event.damage > 0 ? 'playerHurt' : 'block'
    case 'enemyDeath':
      return event.kind === 'boss' ? 'bossDeath' : 'enemyDeath'
    case 'takeItem':
      return event.kind
    case 'enterArea':
      return 'door'
    case 'heal':
      return null
    default:
      return event.type
  }
}
