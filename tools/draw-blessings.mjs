// 축복 아이콘을 글자로 그려서 public/tiles/blessings.png로 만든다.
// 그림을 고치면 `node tools/draw-blessings.mjs`를 다시 실행한다.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

/** 글자마다의 색. 타일 그림에 쓰인 색에서 골랐다. 점은 빈칸이다. */
const COLORS = {
  w: 0xffffff,
  l: 0xc0cbdc,
  g: 0x8b9bb4,
  d: 0x5a6988,
  r: 0xe43b44,
  R: 0xa22633,
  o: 0xf77622,
  y: 0xfee761,
  Y: 0xfeae34,
  b: 0x0099db,
  B: 0x124e89,
  c: 0x2ce8f5,
  G: 0x63c74d,
  E: 0x3e8948,
  s: 0xead4aa,
  S: 0xe4a672,
  n: 0xb86f50,
}
/** 그림 둘레에 자동으로 두르는 테두리 색. 타일 그림의 테두리와 같다. */
const OUTLINE = 0x3f2631

const SIZE = 16
/** src/ui/blessingInfo.ts의 icon 번호와 순서가 같다. */
const ICONS = [
  // 0 힘
  `
...sss.sss....
..sssssssssss.
..ssSssSssSss.
..ssSssSssSss.
..ssSssSssSss.
.sssssssssSss.
sssssssssssss.
ssSSSSSSsssss.
.sssssssssss..
..sssssssss...
...sssssss....
...rrrrrrr....
...rrrrrrr....
...RRRRRRR....`,
  // 1 생명
  `
..............
..rrr....rrr..
.rrrrr..rrrrr.
rrwwrrrrrrrrrr
rwwrrrrrrrrrrr
rwrrrrrrrrrrrR
rrrrrrrrrrrrrR
.rrrrrrrrrrrR.
..rrrrrrrrrR..
...rrrrrrrR...
....rrrrrR....
.....rrrR.....
......rR......
..............`,
  // 2 약초
  `
..........GGG.
.......GGGGGG.
.....GGGGGGEG.
....GGGGGGEGG.
...GGGGGGEGGG.
..GGGGGGEGGGG.
..GGGEGEGGGG..
.GGGGEEGGGGE..
.GGGGEEEEEG...
.GGGEGGGGE....
.GGEGGGGE.....
..EGGGEE......
.EE...........
EE............`,
  // 3 휴식
  `
.....yyyy.....
...yyyyy......
..yyyyy.......
..yyyy.....w..
.yyyy.....www.
.yyyy......w..
.yyyy.........
.yyyyy........
.yyyyyy.....y.
..yyyyyyyyyyY.
..YyyyyyyyyY..
...YyyyyyyY...
.....YYYYY....
..............`,
  // 4 기습
  `
............ww
...........wwl
..........wwlg
.........wwlg.
........wwlg..
.......wwlg...
......wwlg....
.Y...wwlg.....
.YY.wwlg......
..YYwlg.......
...YYg........
..nnYYY.......
.nn...YY......
nn............`,
  // 5 흡혈
  `
......rr......
......rr......
.....rrrr.....
.....rrrr.....
....rrrrrr....
...rrrrrrrr...
...rwrrrrrr...
..rwwrrrrrrr..
..rwrrrrrrrR..
..rwrrrrrrrR..
..rrrrrrrrrR..
...rrrrrrrR...
....RrrrrR....
......RR......`,
  // 6 집중
  `
....rrrrrr....
..rrrrrrrrrr..
.rrrwwwwwwrrr.
.rrwwwwwwwwrr.
rrwwwrrrrwwwrr
rrwwrrrrrrwwrr
rrwwrrYYrrwwrr
rrwwrrYYrrwwrr
rrwwrrrrrrwwrr
rrwwwrrrrwwwrr
.rrwwwwwwwwrr.
.rrrwwwwwwrrr.
..rrrrrrrrrr..
....rrrrrr....`,
  // 7 대장장이
  `
..........y...
...y...y......
.....y...y....
..............
llllllllllllg.
.lllllllllllgg
..lllllllllg..
....lllllg....
.....lllg.....
.....gggd.....
....gggggd....
...ggggggdd...
..gggggggggd..
..dddddddddd..`,
  // 8 방패
  `
..............
.bbbbbllbbbbb.
.bbbbbllbbbbb.
.bbbbbllbbbbB.
.bbbbbllbbbbB.
.llllllllllll.
.llllllllllll.
.bbbbbllbbbbB.
.bbbbbllbbbBB.
..bbbbllbbbB..
..bbbbllbbBB..
...bbbllbBB...
....bbllBB....
......ll......`,
  // 9 행운
  `
..GGG....GGG..
.GGGGG..GGGGG.
.GGGGGGGGGGGG.
.GGGGGEEGGGGG.
..GGGGEEGGGG..
...GEEEEEEG...
...GEEEEEEG...
..GGGGEEGGGG..
.GGGGGEEGGGGG.
.GGGGGGEGGGGG.
.GGGGG.EGGGGG.
..GGG..E.GGG..
.......EE.....
........EE....`,
  // 10 서리
  `
......ww......
...c..ww..c...
....c.ww.c....
.w...cwwc...w.
..w...ww...w..
...cc.ww.cc...
wwwwwwwwwwwwww
wwwwwwwwwwwwww
...cc.ww.cc...
..w...ww...w..
.w...cwwc...w.
....c.ww.c....
...c..ww..c...
......ww......`,
  // 11 폭발
  `
......o.......
......oo......
..o...ooo.....
..oo.oooo..o..
..oooooooo.o..
.ooooYooooooo.
.oooYYYoooooo.
oooYYYYYoYooo.
oooYYyYYYYYoo.
ooYYyyyYYyYoo.
ooYYyywyyyYoo.
.ooYyywwyYYo..
..ooYywwyYo...
....oYyyYo....`,
  // 12 사신
  `
...wwwwwwww...
..wwwwwwwwww..
.wwwwwwwwwwwl.
.wwwwwwwwwwwl.
.ww...ww...wl.
.w.rr.ww.rr.l.
.w.rr.ww.rr.l.
.ww...ww...wl.
.wwwww..wwwwl.
..wwww..wwwl..
...wwwwwwwl...
...w.ww.w.l...
...w.ww.w.l...
...l.ll.l.l...`,
  // 13 폭풍
  `
......yyyyyy..
.....yyyyyy...
.....yyyyy....
....yyyyy.....
...yyyyy......
...yyyyyyyyy..
..yyyyyyyyY...
.....yyyyY....
....yyyyY.....
....yyyY......
...yyyY.......
...yyY........
..yyY.........
..yY..........`,
  // 14 유리 칼
  `
...........www
..........wccw
.........wccbw
........wccbw.
.......wccbw..
......wccbw...
.....wccbw....
.Y..wccbw.....
.YYwccbw......
..YYcbw.......
...YYw........
..nnYYY.......
.nn...YY......
nn............`,
  // 15 불사
  `
..........yyy.
........yyYYy.
......yyYYoYy.
.....yYYooYY..
....yYYooYYo..
...yYooooYo...
...YYoooYoo...
..YYooYooo....
..YoooYoor....
..YooYoor.....
..ooYrrr......
..oYrr........
.nY...........
nn............`,
]

/** 글자 그림을 색의 표로 바꾸고, 빈칸 가운데 그림과 맞닿은 칸에 테두리를 두른다. */
function paint(text) {
  const rows = text.trim().split('\n')
  if (rows.length !== 14 || rows.some((row) => row.length !== 14)) {
    throw new Error(`그림은 14 x 14칸이어야 합니다.\n${text}`)
  }
  const at = (x, y) => COLORS[rows[y - 1]?.[x - 1]]
  return Array.from({ length: SIZE * SIZE }, (_, i) => {
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)]
    const isEdge = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(
      (color) => color !== undefined,
    )
    return at(x, y) ?? (isEdge ? OUTLINE : undefined)
  })
}

const pictures = ICONS.map(paint)
const width = SIZE * ICONS.length
// PNG는 줄마다 맨 앞에 압축 방법(0: 그대로)을 한 바이트 적는다.
const pixels = Buffer.alloc((width * 4 + 1) * SIZE)
pictures.forEach((picture, n) =>
  picture.forEach((color, i) => {
    if (color === undefined) return
    const [x, y] = [n * SIZE + (i % SIZE), Math.floor(i / SIZE)]
    pixels.writeUInt32BE(color * 256 + 255, y * (width * 4 + 1) + 1 + x * 4)
  }),
)

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(data.length)
  check.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, check])
}

const header = Buffer.alloc(13)
header.writeUInt32BE(width, 0)
header.writeUInt32BE(SIZE, 4)
header.set([8, 6], 8) // 색마다 8비트, 투명도까지 네 가지

writeFileSync(
  new URL('../public/tiles/blessings.png', import.meta.url),
  Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]),
)
