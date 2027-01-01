// 글자로 그린 그림을 PNG 파일로 만든다. 그림마다 같은 도구를 쓴다.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

/** 그림들을 가로로 한 줄로 이어서 저장한다. 그림은 색이 size x size개 늘어선 배열이고, undefined는 빈칸이다. */
export function writeSheet(name, size, pictures) {
  const width = size * pictures.length
  // PNG는 줄마다 맨 앞에 압축 방법(0: 그대로)을 한 바이트 적는다.
  const pixels = Buffer.alloc((width * 4 + 1) * size)
  pictures.forEach((picture, n) =>
    picture.forEach((color, i) => {
      if (color === undefined) return
      const [x, y] = [n * size + (i % size), Math.floor(i / size)]
      pixels.writeUInt32BE(color * 256 + 255, y * (width * 4 + 1) + 1 + x * 4)
    }),
  )

  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 6], 8) // 색마다 8비트, 투명도까지 네 가지

  writeFileSync(
    new URL(`../public/tiles/${name}.png`, import.meta.url),
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(pixels, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  )
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(data.length)
  check.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, check])
}
