/** The places pets live in, painted with boxes on a small canvas. `tick` moves the water, the weeds and the bubbles. */
export const SCENE = { width: 168, height: 96 } as const
type Ctx = CanvasRenderingContext2D
type Box = (x: number, y: number, w: number, h: number, color: string) => void
const boxes = (g: Ctx): Box => (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h) }

export function paintRoom(g: Ctx) {
  const r = boxes(g)
  r(0, 0, 168, 96, '#fbdfe6')
  for (let i = 0; i < 168; i += 12) r(i, 0, 6, 64, '#fce8ec')
  // Floor
  r(0, 62, 168, 3, '#fff7f3'); r(0, 65, 168, 31, '#e3b48c'); r(0, 80, 168, 1, '#d3a078')
  for (let i = 0; i < 168; i += 28) { r(i, 65, 1, 15, '#d3a078'); r(i + 14, 81, 1, 15, '#d3a078') }
  // Window
  r(14, 10, 34, 30, '#fffaf3'); r(17, 13, 28, 24, '#a9dbf3'); r(36, 16, 5, 5, '#ffe08a'); r(30, 13, 2, 24, '#fffaf3'); r(17, 24, 28, 2, '#fffaf3')
  // Shelf
  r(122, 34, 34, 3, '#b98058'); r(126, 24, 4, 10, '#e8788f'); r(131, 22, 4, 12, '#8fb8e8'); r(136, 25, 5, 9, '#f3c75c')
  r(146, 28, 7, 6, '#d98b63'); r(147, 21, 2, 7, '#74b783'); r(150, 19, 2, 9, '#74b783')
  // Picture
  r(78, 12, 22, 18, '#c98f66'); r(80, 14, 18, 14, '#fff7ea')
  r(84, 17, 4, 3, '#ee7f98'); r(90, 17, 4, 3, '#ee7f98'); r(84, 19, 10, 3, '#ee7f98'); r(86, 22, 6, 2, '#ee7f98'); r(88, 24, 2, 1, '#ee7f98')
  // Rug
  r(24, 76, 120, 14, '#fff1ec'); r(28, 78, 112, 10, '#f4a9be'); r(32, 80, 104, 6, '#f8c1d0')
}

export function paintTank(g: Ctx, tick: number) {
  const r = boxes(g)
  r(0, 0, 168, 96, '#e9dcf8'); r(0, 86, 168, 10, '#b98058'); r(0, 86, 168, 2, '#d39d75'); r(6, 6, 156, 81, '#fffaf3')
  ;['#a6e3f2', '#92d8ee', '#7ecbe8', '#6cbde0', '#5cadd6'].forEach((c, i) => r(9, 12 + i * 13, 150, 13, c))
  for (let i = 0; i < 150; i += 10) r(9 + ((i + tick) % 145), 12, 5, 1, '#e6fafe')
  r(9, 75, 150, 9, '#f3dca4')
  for (let i = 0; i < 145; i += 9) r(12 + i, 78 + (i % 4), 2, 1, '#dcbd7c')
  ;([[18, 30], [25, 22], [143, 34], [136, 20]] as const).forEach(([x, h], n) => {
    for (let y = 0; y < h; y += 3) r(x + (((y / 3 + (tick >> 1) + n) % 4) < 2 ? 0 : 1), 75 - y, 3, 3, n % 2 ? '#4fa883' : '#3f9474')
  })
  // Castle
  r(112, 62, 18, 14, '#e79a86'); r(110, 58, 4, 18, '#d98472'); r(128, 58, 4, 18, '#d98472'); r(118, 67, 6, 9, '#8a4b52')
  for (let i = 0; i < 5; i++) r(36 + i * 24, 70 - ((tick * 2 + i * 17) % 56), 2, 2, '#dff6fd')
}
