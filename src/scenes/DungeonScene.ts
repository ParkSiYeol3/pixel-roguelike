import Phaser from 'phaser'
import type { Item, Theme } from '../game/area'
import { enemyStats } from '../game/balance'
import type { Position } from '../game/map'
import { isGameOver, step, type GameState } from '../game/state'
import { isRestartKey, keyToAction } from '../input/keyToAction'
import { updateBestArea } from '../storage/bestArea'
import { drawHud } from '../ui/hud'

export const TILE_SIZE = 16

// 임시 색과 도형. 7단계에서 픽셀 에셋으로 바꾼다.
const TILE_COLORS: Record<Theme, { wall: number; floor: number }> = {
  cellar: { wall: 0x6e6e6e, floor: 0x2a2a2a },
  forest: { wall: 0x2f6b3a, floor: 0x1d2b1c },
  cave: { wall: 0x7a5638, floor: 0x2b211a },
}
const COLORS = { player: 0xf0f0f0, enemy: 0xd05050, exit: 0xf0c040 }
/** 아이템은 색뿐 아니라 모양도 다르게 해서 구분한다. 위치는 칸 안에서 센 값이다. */
const ITEM_SHAPES: Record<Item['kind'], { color: number; x: number; y: number; w: number; h: number }> = {
  potion: { color: 0xe58ac0, x: 5, y: 5, w: 5, h: 5 },
  whetstone: { color: 0x7fb8ea, x: 3, y: 6, w: 9, h: 3 },
}
const ACTOR_SIZE = 9

/** 상태를 화면에 그리고 입력을 step에 넘긴다. 규칙은 여기에 두지 않는다. */
export class DungeonScene extends Phaser.Scene {
  private state!: GameState
  private graphics!: Phaser.GameObjects.Graphics

  constructor(private readonly startNewGame: () => GameState) {
    super('dungeon')
  }

  /** 처음 열 때와 다시 시작할 때(scene.restart) 불린다. */
  create() {
    this.graphics = this.add.graphics()
    this.showState(this.startNewGame())

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (isGameOver(this.state)) {
        if (isRestartKey(event)) this.scene.restart()
        return
      }

      const action = keyToAction(event)
      if (!action) return

      const next = step(this.state, action)
      // 맞은 것을 놓치지 않도록 화면을 짧게 흔든다.
      if (next.player.hp < this.state.player.hp) this.cameras.main.shake(80, 0.004)
      this.showState(next)
    })
  }

  /** 상태를 보고 처음부터 다시 그린다. 그래서 죽은 적이나 지나온 맵을 따로 지우지 않아도 된다. */
  private showState(state: GameState) {
    this.state = state
    const { map, theme, player, enemies, items, exit, areaNumber } = state

    this.graphics.clear()
    map.tiles.forEach((row, y) => {
      row.forEach((tile, x) => this.fillTile({ x, y }, TILE_COLORS[theme][tile]))
    })
    this.fillTile(exit, COLORS.exit)
    items.forEach((item) => {
      const { color, x, y, w, h } = ITEM_SHAPES[item.kind]
      this.fillInTile(item, color, x, y, w, h)
    })
    enemies.forEach((enemy) => {
      this.fillInTile(enemy, COLORS.enemy, 3, 2, ACTOR_SIZE, ACTOR_SIZE)
      // 적 아래에 남은 체력을 막대로 보여 준다. 1이라도 남아 있으면 보이게 올림한다.
      const barWidth = Math.ceil((ACTOR_SIZE * enemy.hp) / enemyStats(areaNumber).hp)
      this.fillInTile(enemy, COLORS.player, 3, 12, barWidth, 2)
    })
    this.fillInTile(player, COLORS.player, 3, 2, ACTOR_SIZE, ACTOR_SIZE)

    drawHud(state, updateBestArea(() => localStorage, areaNumber))
  }

  /** 1px 작게 칠해서 칸 사이에 격자선이 보이게 한다. */
  private fillTile(cell: Position, color: number) {
    this.fillInTile(cell, color, 0, 0, TILE_SIZE - 1, TILE_SIZE - 1)
  }

  private fillInTile(cell: Position, color: number, x: number, y: number, w: number, h: number) {
    this.graphics.fillStyle(color)
    this.graphics.fillRect(cell.x * TILE_SIZE + x, cell.y * TILE_SIZE + y, w, h)
  }
}
