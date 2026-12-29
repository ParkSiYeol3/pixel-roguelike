import Phaser from 'phaser'
import type { Position } from '../game/map'
import { step, type GameState } from '../game/state'
import { keyToAction } from '../input/keyToAction'

export const TILE_SIZE = 16

// 임시 색과 도형. 6단계에서 픽셀 에셋으로 바꾼다.
const COLORS = { wall: 0x6e6e6e, floor: 0x2a2a2a, player: 0xf0f0f0, enemy: 0xd05050 }
const ACTOR_SIZE = 9
const ACTOR_OFFSET = 3

/** 상태를 화면에 그리고 입력을 step에 넘긴다. 규칙은 여기에 두지 않는다. */
export class DungeonScene extends Phaser.Scene {
  private state: GameState
  private playerView!: Phaser.GameObjects.Rectangle
  private enemyViews: Phaser.GameObjects.Rectangle[] = []

  constructor(initialState: GameState) {
    super('dungeon')
    this.state = initialState
  }

  create() {
    this.drawMap()
    this.playerView = this.addActor(COLORS.player)
    this.enemyViews = this.state.enemies.map(() => this.addActor(COLORS.enemy))
    this.drawActors()

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const action = keyToAction(event)
      if (!action) return

      this.state = step(this.state, action)
      this.drawActors()
    })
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

  private addActor(color: number) {
    return this.add.rectangle(0, 0, ACTOR_SIZE, ACTOR_SIZE, color).setOrigin(0)
  }

  private drawActors() {
    const place = (view: Phaser.GameObjects.Rectangle, { x, y }: Position) =>
      view.setPosition(x * TILE_SIZE + ACTOR_OFFSET, y * TILE_SIZE + ACTOR_OFFSET)

    place(this.playerView, this.state.player)
    this.state.enemies.forEach((enemy, i) => place(this.enemyViews[i]!, enemy))
  }
}
