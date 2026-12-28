import Phaser from 'phaser'
import { parseLevel, TEST_LEVEL } from '../game/level'
import { step, type GameState } from '../game/state'
import { keyToAction } from '../input/keyToAction'

export const TILE_SIZE = 16

// 임시 색과 도형. 6단계에서 픽셀 에셋으로 바꾼다.
const COLORS = { wall: 0x6e6e6e, floor: 0x2a2a2a, player: 0xf0f0f0 }
const PLAYER_SIZE = 9
const PLAYER_OFFSET = 3

/** 상태를 화면에 그리고 입력을 step에 넘긴다. 규칙은 여기에 두지 않는다. */
export class DungeonScene extends Phaser.Scene {
  private state: GameState = parseLevel(TEST_LEVEL)
  private playerView!: Phaser.GameObjects.Rectangle

  constructor() {
    super('dungeon')
  }

  create() {
    this.drawMap()
    this.playerView = this.add
      .rectangle(0, 0, PLAYER_SIZE, PLAYER_SIZE, COLORS.player)
      .setOrigin(0)
    this.drawPlayer()

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const action = keyToAction(event)
      if (!action) return

      this.state = step(this.state, action)
      this.drawPlayer()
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

  private drawPlayer() {
    const { x, y } = this.state.player
    this.playerView.setPosition(x * TILE_SIZE + PLAYER_OFFSET, y * TILE_SIZE + PLAYER_OFFSET)
  }
}
