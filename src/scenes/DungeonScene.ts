import Phaser from 'phaser'
import type { Position } from '../game/map'
import { isGameOver, step, type Action, type GameState } from '../game/state'
import { isRestartKey, keyToAction } from '../input/keyToAction'
import { drawHud } from '../ui/hud'

export const TILE_SIZE = 16

// 임시 색과 도형. 6단계에서 픽셀 에셋으로 바꾼다.
const COLORS = { wall: 0x6e6e6e, floor: 0x2a2a2a, player: 0xf0f0f0, enemy: 0xd05050 }
const ACTOR_SIZE = 9
const ACTOR_OFFSET = { x: 3, y: 2 }

/** 상태를 화면에 그리고 입력을 step에 넘긴다. 규칙은 여기에 두지 않는다. */
export class DungeonScene extends Phaser.Scene {
  private state!: GameState
  private actors!: Phaser.GameObjects.Graphics

  constructor(private readonly startNewGame: () => GameState) {
    super('dungeon')
  }

  /** 처음 열 때와 다시 시작할 때(scene.restart) 불린다. */
  create() {
    this.state = this.startNewGame()
    this.drawMap()
    this.actors = this.add.graphics()
    this.drawState()

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (isGameOver(this.state)) {
        if (isRestartKey(event)) this.scene.restart()
        return
      }

      const action = keyToAction(event)
      if (action) this.takeTurn(action)
    })
  }

  private takeTurn(action: Action) {
    const next = step(this.state, action)
    // 맞은 것을 놓치지 않도록 화면을 짧게 흔든다.
    if (next.player.hp < this.state.player.hp) this.cameras.main.shake(80, 0.004)

    this.state = next
    this.drawState()
  }

  private drawMap() {
    const graphics = this.add.graphics()

    this.state.map.tiles.forEach((row, y) => {
      row.forEach((tile, x) => {
        graphics.fillStyle(COLORS[tile])
        // 1px 작게 칠해서 칸 사이에 격자선이 보이게 한다.
        graphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE - 1, TILE_SIZE - 1)
      })
    })
  }

  /** 지금 상태를 보고 처음부터 다시 그린다. 그래서 죽은 적의 그림을 따로 지우지 않아도 된다. */
  private drawState() {
    const { player, enemies } = this.state

    this.actors.clear()
    this.drawActor(player, COLORS.player)
    enemies.forEach((enemy) => {
      this.drawActor(enemy, COLORS.enemy)
      this.drawHpDots(enemy, enemy.hp)
    })
    drawHud(this.state)
  }

  private drawActor({ x, y }: Position, color: number) {
    this.actors.fillStyle(color)
    this.actors.fillRect(
      x * TILE_SIZE + ACTOR_OFFSET.x,
      y * TILE_SIZE + ACTOR_OFFSET.y,
      ACTOR_SIZE,
      ACTOR_SIZE,
    )
  }

  /** 적 아래에 남은 체력만큼 점을 찍는다. */
  private drawHpDots({ x, y }: Position, hp: number) {
    this.actors.fillStyle(COLORS.player)
    for (let i = 0; i < hp; i++) {
      this.actors.fillRect(x * TILE_SIZE + ACTOR_OFFSET.x + i * 3, y * TILE_SIZE + 12, 2, 2)
    }
  }
}
