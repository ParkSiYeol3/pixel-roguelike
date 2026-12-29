// 게임에서 쓰는 Phaser만 모은 진입점. vite.config.ts에서 'phaser'를 이 파일로 바꿔 준다.
// Phaser의 배포 파일은 하나로 묶여 있어서, 안 쓰는 물리 엔진이나 타일맵이 빌드에서 빠지지 않는다.
// 그래서 Phaser가 함께 배포하는 원본 소스 중 핵심만 모은 phaser-core.js에, 게임에서 더 쓰는 두 가지를 더한다.
import Phaser from './node_modules/phaser/src/phaser-core.js'
import './node_modules/phaser/src/gameobjects/container/ContainerFactory.js'
import './node_modules/phaser/src/gameobjects/shape/rectangle/RectangleFactory.js'

export default Phaser
