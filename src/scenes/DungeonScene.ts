import Phaser from 'phaser'
import { enemyStats } from '../game/balance'
import type { Enemy } from '../game/enemy'
import { isDoubled } from '../game/job'
import { DIRECTIONS, neighborAt, type Direction, type GameMap, type Position } from '../game/map'
import {
  isGameOver,
  promotionChoices,
  step,
  targetsToward,
  type Action,
  type GameState,
} from '../game/state'
import { isConfirmKey, isMuteKey, isRestartKey, keyToAction } from '../input/keyToAction'
import { loadBestArea, updateBestArea } from '../storage/bestArea'
import { loadFlag, saveFlag } from '../storage/flags'
import { closeEncounter, isEncounterOpen, showNewEnemy } from '../ui/encounter'
import { drawHud, drawMute } from '../ui/hud'
import { BEGINNER, JOB_INFO } from '../ui/jobInfo'
import { drawJobPicker } from '../ui/jobPicker'
import { drawMinimap } from '../ui/minimap'
import { drawResult } from '../ui/result'
import { Ambience } from './ambience'
import { EFFECT_COLORS, Effects, isCalm } from './effects'
import { WORLD_HEIGHT, WORLD_WIDTH } from './fitView'
import { findLamps } from './light'
import { paintMap } from './paintMap'
import { Particles } from './particles'
import { loadSounds, playSound, soundOf } from './sounds'
import {
  enemyTile,
  EXIT_TILE,
  ITEM_TILES,
  MARKER_TILE,
  TILE_SIZE,
  type TileImage,
} from './tiles'

const SLIDE_MS = 80
const LUNGE_MS = 60

type Container = Phaser.GameObjects.Container

/** 상태를 화면에 그리고 입력을 step에 넘긴다. 규칙은 여기에 두지 않는다. */
export class DungeonScene extends Phaser.Scene {
  private state!: GameState
  /** 이번 판을 시작하기 전의 최고 기록. 결과 화면에서 새 기록인지 알려 줄 때 쓴다. */
  private previousBest = 0
  private paintedMap: GameMap | null = null
  private mapLayer!: Container
  /** 턴마다 바뀌는 것(출구, 아이템, 적, 플레이어) */
  private thingLayer!: Container
  private effectLayer!: Container
  private particles!: Particles
  private effects!: Effects
  private ambience!: Ambience
  private playerSprite!: Container
  private readonly enemySprites = new Map<number, Container>()
  /**
   * 카메라가 따라가는 자리. 주인공이 있는 칸이다.
   * 주인공 그림을 바로 따라가면, 공격할 때 튀어나가는 동작까지 따라가서 맵이 흔들린다.
   */
  private readonly focus = { x: 0, y: 0 }

  constructor(private readonly startNewGame: () => GameState) {
    super('dungeon')
  }

  preload() {
    const size = { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE }
    this.load.spritesheet('dungeon', '/tiles/dungeon.png', size)
    this.load.spritesheet('town', '/tiles/town.png', size)
  }

  /** 처음 열 때와 다시 시작할 때(scene.restart) 불린다. */
  create() {
    this.paintedMap = null
    // 먼저 만든 것이 아래에 깔린다.
    this.mapLayer = this.add.container()
    const flames = this.add.graphics()
    const glowLayer = this.add.container()
    this.thingLayer = this.add.container()
    this.particles = new Particles(this.add.graphics())
    this.effectLayer = this.add.container()
    this.effects = new Effects(this, this.effectLayer)
    this.ambience = new Ambience(glowLayer, flames, this.particles, isCalm())
    // 맵이 화면에 다 들어가면 움직이지 않는다. 다 들어가지 않으면 맵 밖이 보이지 않는 데까지만 따라간다.
    this.cameras.main
      .setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
      .startFollow(this.focus, true, 1, 1, -TILE_SIZE / 2, -TILE_SIZE / 2)
    this.setMuted(loadFlag(() => localStorage, 'muted'))
    this.previousBest = loadBestArea(() => localStorage)
    this.showState(this.startNewGame())
    this.startArea()
    loadSounds(this)

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.handleKey(event))
  }

  /** 매 프레임 불린다. 상태와 상관없이 계속 움직이는 것만 다룬다. */
  update(now: number, delta: number) {
    this.ambience.update(now, delta)
    this.particles.update(delta)
  }

  restartIfOver() {
    if (isGameOver(this.state)) this.scene.restart()
  }

  move(direction: Direction) {
    this.play({ type: 'move', direction })
  }

  toggleMute() {
    const isMuted = !this.sound.mute
    saveFlag(() => localStorage, 'muted', isMuted)
    this.setMuted(isMuted)
  }

  private setMuted(isMuted: boolean) {
    this.sound.mute = isMuted
    drawMute(isMuted)
  }

  private handleKey(event: KeyboardEvent) {
    if (isMuteKey(event)) return this.toggleMute()
    if (isRestartKey(event)) return this.restartIfOver()
    if (isEncounterOpen()) {
      if (isConfirmKey(event)) this.dismissEncounter()
      return
    }

    const action = keyToAction(event, promotionChoices(this.state))
    if (action) this.play(action)
  }

  private play(action: Action) {
    if (isEncounterOpen()) return

    const before = this.state
    const next = step(before, action)
    if (next === before) return

    this.effects.unlocate()
    this.showState(next)
    this.showMovement(before)
    this.showEvents()
    if (next.areaNumber !== before.areaNumber) this.startArea()
  }

  /** 처음 만나는 적이 있으면 먼저 소개하고, 카드를 모두 닫으면 주인공이 어디 있는지 알려 준다. */
  private startArea() {
    if (showNewEnemy(this.state.enemies, () => this.dismissEncounter())) {
      playSound(this, 'card', 150)
      return
    }
    this.effects.locate(this.state.player)
    // 페이지를 연 직후에는 브라우저가 소리를 막는다. 그때 재생하면 첫 입력과 함께 뒤늦게 들린다.
    if (!this.sound.locked) playSound(this, 'locate', 250)
  }

  private dismissEncounter() {
    if (!isEncounterOpen()) return
    closeEncounter()
    playSound(this, 'confirm')
    this.startArea()
  }

  /** 상태를 보고 처음부터 다시 그린다. 그래서 죽은 적이나 주운 아이템을 따로 지우지 않아도 된다. */
  private showState(state: GameState) {
    this.state = state
    const { map, theme, player, enemies, items, exit, areaNumber } = state

    // 맵은 칸이 많고 지역이 바뀔 때만 달라지므로 따로 그린다.
    if (this.paintedMap !== map) {
      const lamps = findLamps(map, theme)
      paintMap(this.mapLayer, map, theme, lamps)
      this.effectLayer.removeAll(true)
      this.particles.clear()
      this.ambience.setArea(theme, lamps, map)
      this.paintedMap = map
    }

    this.tweens.killTweensOf([...this.thingLayer.list, this.focus])
    this.focus.x = player.x * TILE_SIZE
    this.focus.y = player.y * TILE_SIZE
    this.thingLayer.removeAll(true)
    this.addThing(exit, EXIT_TILE).add(this.tile(MARKER_TILE).setTint(EFFECT_COLORS.gold))
    items.forEach((item) => this.addThing(item, ITEM_TILES[item.kind]))

    // 지금 공격할 수 있는 적을 표시한다. 창병이나 전사는 멀거나 비스듬한 적도 때릴 수 있다.
    const reachable = new Set(DIRECTIONS.flatMap((direction) => targetsToward(state, direction)))
    this.enemySprites.clear()
    enemies.forEach((enemy) => {
      this.enemySprites.set(enemy.id, this.addEnemy(enemy, reachable.has(enemy)))
    })

    const job = player.job && JOB_INFO[player.job]
    const body = { sheet: 'dungeon', frame: (job ?? BEGINNER).bodyTile } as const
    this.playerSprite = this.addThing(player, body)
    if (job) {
      const weapon = this.tile({ sheet: 'dungeon', frame: job.weaponTile }).setX(9)
      // 다음 공격이 2배면 무기가 금색으로 빛난다.
      if (isDoubled(player)) weapon.setTint(EFFECT_COLORS.gold)
      this.playerSprite.add(weapon)
    }

    drawHud(state, updateBestArea(() => localStorage, areaNumber))
    drawMinimap(state)
    drawJobPicker(state, (job) => this.play({ type: 'promote', job }))
    drawResult(state, this.previousBest)
  }

  /** 자리가 바뀐 캐릭터를 원래 자리에서 새 자리로 미끄러지게 한다. 카메라도 주인공과 함께 움직인다. */
  private showMovement(before: GameState) {
    if (before.areaNumber !== this.state.areaNumber) return

    const slide = (target: Position | undefined, from: Position) => {
      const [x, y] = [from.x * TILE_SIZE, from.y * TILE_SIZE]
      if (!target || (target.x === x && target.y === y)) return
      this.tweens.add({
        targets: target,
        x: { from: x, to: target.x },
        y: { from: y, to: target.y },
        duration: SLIDE_MS,
      })
    }
    slide(this.playerSprite, before.player)
    slide(this.focus, before.player)
    before.enemies.forEach((enemy) => slide(this.enemySprites.get(enemy.id), enemy))
  }

  /** 이번 턴에 일어난 일을 순서대로 효과와 소리로 보여 준다. */
  private showEvents() {
    const { events, player, theme } = this.state
    const colors = EFFECT_COLORS

    for (const event of events) {
      // 적의 공격은 플레이어의 행동이 보인 다음에 나오게 조금 늦춘다.
      const delay = event.type === 'enemyAttack' ? SLIDE_MS : 0
      const sound = soundOf(event, player.job)
      if (sound) playSound(this, sound, delay)

      switch (event.type) {
        case 'playerAttack':
          this.lunge(this.playerSprite, player, neighborAt(player, event.direction))
          break
        case 'enemyHurt':
          this.effects.slash(event)
          this.effects.burst(event, colors.white, 5)
          this.effects.text(
            event,
            String(event.damage),
            event.damage > player.attack ? colors.gold : colors.white,
          )
          this.flashWhite(this.enemySprites.get(event.id))
          break
        case 'extraTurn':
          this.effects.text({ x: player.x, y: player.y - 0.8 }, '한 번 더', colors.gold)
          break
        case 'enemyDeath':
          this.effects.vanish(event, enemyTile(event.kind, theme))
          break
        case 'enemyAttack': {
          const attacker = this.state.enemies.find(({ id }) => id === event.id)
          if (attacker) this.lunge(this.enemySprites.get(event.id), attacker, player, delay)
          if (event.damage === 0) {
            // 같은 턴에 나온 피해 숫자와 겹치지 않게 더 위에 띄운다.
            this.effects.text({ x: player.x, y: player.y - 0.8 }, '막음', colors.blue, delay)
            break
          }
          this.effects.text(player, `-${event.damage}`, colors.red, delay)
          this.effects.burst(player, colors.red, 6)
          this.effects.shake(0.003 * event.damage)
          break
        }
        case 'heal':
          this.effects.text(player, `+${event.amount}`, colors.green, 150)
          this.effects.burst(player, colors.green, 8)
          break
        case 'takeItem':
          if (event.kind === 'whetstone') {
            this.effects.text(player, '공격력 +1', colors.gold)
            this.effects.burst(player, colors.gold, 12, 20)
          }
          break
        case 'clear':
          this.effects.text({ x: player.x, y: player.y - 1 }, '모두 물리침', colors.gold, 200)
          break
        case 'promote':
          this.effects.flash(colors.white)
          this.effects.burst(player, colors.gold, 24, 36)
          this.effects.text(player, JOB_INFO[event.job].name, colors.gold)
          break
        case 'enterArea':
          this.effects.fadeIn()
          break
        case 'gameOver':
          this.effects.flash(colors.red)
          this.playerSprite.setAlpha(0.4)
          break
      }
    }
  }

  /** 때리는 쪽으로 살짝 튀어나갔다가 돌아온다. */
  private lunge(sprite: Container | undefined, from: Position, to: Position, delay = 0) {
    this.tweens.add({
      targets: sprite ?? [],
      x: from.x * TILE_SIZE + Math.sign(to.x - from.x) * 5,
      y: from.y * TILE_SIZE + Math.sign(to.y - from.y) * 5,
      duration: LUNGE_MS,
      delay,
      yoyo: true,
    })
  }

  private flashWhite(sprite: Container | undefined) {
    const image = sprite?.first
    if (!(image instanceof Phaser.GameObjects.Image)) return
    image.setTintMode(Phaser.TintModes.FILL)
    this.time.delayedCall(LUNGE_MS, () => image.active && image.setTintMode(Phaser.TintModes.MULTIPLY))
  }

  private addEnemy(enemy: Enemy, isReachable: boolean): Container {
    const { kind, hp, isResting } = enemy
    const sprite = this.addThing(enemy, enemyTile(kind, this.state.theme))
    // 체력 막대를 가리지 않게 막대보다 먼저 넣는다.
    if (isReachable) sprite.add(this.tile(MARKER_TILE).setTint(EFFECT_COLORS.red))

    // 1이라도 남아 있으면 보이게 올림한다.
    const barWidth = Math.ceil((12 * hp) / enemyStats(this.state.areaNumber, kind).hp)
    const bar = this.add.graphics()
    bar.fillStyle(0x181425).fillRect(1, 13, 14, 4)
    bar.fillStyle(EFFECT_COLORS.red).fillRect(2, 14, barWidth, 2)
    if (isResting) drawRestMark(bar)
    sprite.add(bar)
    return sprite
  }

  /** 칸 하나에 놓이는 것. 그 위에 덧그리는 것까지 함께 움직이도록 묶어 둔다. */
  private addThing(cell: Position, tile: TileImage): Container {
    const thing = this.add.container(cell.x * TILE_SIZE, cell.y * TILE_SIZE, [this.tile(tile)])
    this.thingLayer.add(thing)
    return thing
  }

  private tile({ sheet, frame }: TileImage): Phaser.GameObjects.Image {
    return this.make.image({ key: sheet, frame, origin: 0 }, false)
  }
}

/** 쉬고 있다는 뜻으로 칸의 오른쪽 위에 z를 그린다. */
function drawRestMark(shapes: Phaser.GameObjects.Graphics) {
  shapes.fillStyle(0x181425).fillRect(9, 0, 7, 7)
  shapes.fillStyle(EFFECT_COLORS.blue)
  shapes.fillRect(10, 1, 5, 1).fillRect(13, 2, 1, 1).fillRect(12, 3, 1, 1)
  shapes.fillRect(11, 4, 1, 1).fillRect(10, 5, 5, 1)
}
