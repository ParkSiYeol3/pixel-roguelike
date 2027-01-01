# 출처

이 게임에 쓴 그림, 글꼴, 효과음, 코드의 출처다.

| 파일 | 이름 | 만든 사람 | 라이선스 | 받은 곳 |
|---|---|---|---|---|
| `public/tiles/dungeon.png` | Tiny Dungeon 1.0 | Kenney (www.kenney.nl) | CC0 1.0 | https://opengameart.org/content/tiny-dungeon |
| `public/tiles/town.png` | Tiny Town 1.1 | Kenney (www.kenney.nl) | CC0 1.0 | https://opengameart.org/content/tiny-town |
| `public/sounds/*.wav` | The Essential Retro Video Game Sound Effects Collection | Juhani Junkala | CC0 1.0 | https://opengameart.org/content/512-sound-effects-8-bit-style |
| `public/fonts/Galmuri11-Bold.woff2` | 갈무리(Galmuri) 2.40.3 | Lee Minseo (quiple) | SIL OFL 1.1 | https://github.com/quiple/galmuri |

- 두 타일 그림은 각 팩의 `Tilemap/tilemap_packed.png`를 고치지 않고 이름만 바꿔 넣었다.
- `public/icon.png`와 `public/apple-touch-icon.png`는 Tiny Dungeon의 기사 그림을 잘라 키운 것이다. 뒤의 것에는 파란 배경을 넣었다.
- 글꼴은 npm `galmuri` 패키지의 파일을 고치지 않고 넣었다. 라이선스 전문은 `public/fonts/Galmuri-LICENSE.txt`에 있다.
- `public/tiles/blessings.png`는 다른 곳에서 가져오지 않았다. `tools/draw-blessings.mjs`에 글자로 적은 16×16 그림 16개를 그 스크립트가 PNG로 바꾼 것이다.
- `public/tiles/monsters.png`와 `public/tiles/elements.png`는 `tools/draw-monsters.mjs`에 글자로 적은 그림을 PNG로 바꾼 것이다. 몬스터 18종 가운데 한숨귀, 첨벙이, 땅거미, 그을날개, 바람쥐, 녹물기사, 외눈돌쇠, 게르마르, 실케나, 모르볼트는 Tiny Dungeon의 그림에서 색과 일부를 바꿨고, 나머지 8종과 속성 그림 6개는 새로 그렸다.
- 효과음은 512개 중 39개를 고치지 않고 이름도 그대로 넣었다.

## 코드

배포 파일에는 게임 코드와 함께 Phaser(MIT)와 그 안의 EventEmitter3(MIT), Earcut(ISC), psrdnoise(MIT)가 묶여 있다. 라이선스 전문은 `public/licenses.txt`에 있고, 배포한 주소의 `/licenses.txt`에서도 볼 수 있다.
