import Phaser from 'phaser'
import { enemyStats } from '../game/balance'
import type { Job } from '../game/job'
import { DIRECTIONS, type GameMap, type Position } from '../game/map'
import { isGameOver, step, targetsToward, type Action, type GameState } from '../game/state'
import { isRestartKey, keyToAction } from '../input/keyToAction'
import { updateBestArea } from '../storage/bestArea'
import { drawHud } from '../ui/hud'
import { BEGINNER_TILE, JOB_INFO } from '../ui/jobInfo'
import { drawJobPicker } from '../ui/jobPicker'
import { paintMap } from './paintMap'
import {
  EXIT_TILE,
  HIT_TILE,
  ITEM_TILES,
  MARKER_TILE,
  THEME_LOOKS,
  TILE_SIZE,
  type TileImage,
} from './tiles'

const COLORS = { gold: 0xfee761, danger: 0xe43b44, dark: 0x181425 }

/** 상태를 화면에 그리고 입력을 step에 넘긴다. 규칙은 여기에 두지 않는다. */
export class DungeonScene extends Phaser.Scene {
  private state!: GameState
  private paintedMap: GameMap | null = null
  private mapLayer!: Phaser.GameObjects.Container
  /** 턴마다 바뀌는 것(출구, 아이템, 적, 플레이어) */
  private thingLayer!: Phaser.GameObjects.Container
  /** 떠올랐다가 사라지는 숫자 */
  private popupLayer!: Phaser.GameObjects.Container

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
    this.mapLayer = this.add.container()
    this.thingLayer = this.add.container()
    this.popupLayer = this.add.container()
    this.showState(this.startNewGame())

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (isRestartKey(event)) return this.restartIfOver()

      const action = keyToAction(event)
      if (action) this.play(action)
    })
  }

  pickJob(job: Job) {
    this.play({ type: 'promote', job })
  }

  restartIfOver() {
    if (isGameOver(this.state)) this.scene.restart()
  }

  private play(action: Action) {
    const before = this.state
    const next = step(before, action)
    if (next === before) return

    this.showState(next)
    this.showEffects(before, action, next)
  }

  /** 상태를 보고 처음부터 다시 그린다. 그래서 죽은 적이나 주운 아이템을 따로 지우지 않아도 된다. */
  private showState(state: GameState) {
    this.state = state
    const { map, theme, player, enemies, items, exit, areaNumber } = state

    // 맵은 칸이 많고 지역이 바뀔 때만 달라지므로 따로 그린다.
    if (this.paintedMap !== map) {
      paintMap(this.mapLayer, map, theme)
      this.popupLayer.removeAll(true)
      this.paintedMap = map
    }

    this.thingLayer.removeAll(true)
    this.addTile(exit, EXIT_TILE)
    this.addTile(exit, MARKER_TILE).setTint(COLORS.gold)
    items.forEach((item) => this.addTile(item, ITEM_TILES[item.kind]))

    const maxHp = enemyStats(areaNumber).hp
    enemies.forEach((enemy) => {
      this.addTile(enemy, THEME_LOOKS[theme].enemy)
      this.addHpBar(enemy, enemy.hp / maxHp)
    })
    // 지금 공격할 수 있는 적을 표시한다. 창병이나 전사는 멀거나 비스듬한 적도 때릴 수 있다.
    const reachable = new Set(DIRECTIONS.flatMap((direction) => targetsToward(state, direction)))
    reachable.forEach((enemy) => this.addTile(enemy, MARKER_TILE).setTint(COLORS.danger))

    const job = player.job && JOB_INFO[player.job]
    this.addTile(player, { sheet: 'dungeon', frame: job?.bodyTile ?? BEGINNER_TILE })
    if (job) this.addTile(player, { sheet: 'dungeon', frame: job.weaponTile }).x += 9

    drawHud(state, updateBestArea(() => localStorage, areaNumber))
    drawJobPicker(state)
  }

  /** 이번 행동으로 달라진 것을 잠깐 보여 준다. */
  private showEffects(before: GameState, action: Action, { player, areaNumber }: GameState) {
    if (action.type !== 'move') return

    for (const target of targetsToward(before, action.direction)) {
      const hit = this.addTile(target, HIT_TILE)
      this.tweens.add({ targets: hit, alpha: 0, duration: 160 })
    }

    const hpChange = player.hp - before.player.hp
    const attackChange = player.attack - before.player.attack
    if (hpChange < 0) this.cameras.main.shake(80, 0.004)
    if (hpChange < 0) this.popText(player, `${hpChange}`, '#f6757a')
    if (hpChange > 0) this.popText(player, `+${hpChange}`, '#63c74d')
    if (attackChange > 0) this.popText(player, `공격력 +${attackChange}`, '#fee761')
    if (areaNumber !== before.areaNumber) this.cameras.main.fadeIn(250)
  }

  private addTile(cell: Position, { sheet, frame }: TileImage): Phaser.GameObjects.Image {
    const image = this.add.image(cell.x * TILE_SIZE, cell.y * TILE_SIZE, sheet, frame).setOrigin(0)
    this.thingLayer.add(image)
    return image
  }

  /** 1이라도 남아 있으면 보이게 올림한다. */
  private addHpBar({ x, y }: Position, ratio: number) {
    const bar = this.add.graphics({ x: x * TILE_SIZE + 2, y: y * TILE_SIZE + 14 })
    bar.fillStyle(COLORS.dark).fillRect(-1, -1, 14, 4)
    bar.fillStyle(COLORS.danger).fillRect(0, 0, Math.ceil(12 * ratio), 2)
    this.thingLayer.add(bar)
  }

  private popText({ x, y }: Position, text: string, color: string) {
    const label = this.add
      .text(x * TILE_SIZE + TILE_SIZE / 2, y * TILE_SIZE, text, {
        fontFamily: 'Galmuri11',
        fontSize: 12,
        color,
        stroke: '#181425',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
    this.popupLayer.add(label)
    this.tweens.add({
      targets: label,
      y: label.y - 12,
      alpha: 0,
      duration: 700,
      onComplete: () => label.destroy(),
    })
  }
}
