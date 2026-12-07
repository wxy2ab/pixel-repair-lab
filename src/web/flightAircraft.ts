import { ARCADE_WING_X, ARCADE_WING_Y, type FlightEnemy } from '../shared/flight'

export type Aircraft = FlightEnemy['kind'] | 'sprout' | 'arcade-sprout' | 'mothership' | 'wingman'
export const allyHull = (kind: Aircraft) => kind === 'sprout' || kind === 'arcade-sprout' || kind === 'wingman'
type Vertex = readonly [number, number]
export type AircraftPart = { loop: Vertex[]; color: string; base: number; height: number }

// The hulls are assembled in the same units and with the same panels in both projections.
// All noses face up in model space; enemy craft face down when drawn.
function airframe(kind: Aircraft) {
  const parts: AircraftPart[] = []
  const plate = (loop: Vertex[], color: string, base: number, height = 1) => parts.push({ loop, color, base, height })
  const box = (x: number, y: number, w: number, h: number, color: string, base: number, height = 1) =>
    plate(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      color,
      base,
      height,
    )
  const pair = (loop: Vertex[], color: string, base: number, height = 1) => {
    plate(loop, color, base, height)
    plate(
      loop.map(([x, y]) => [-x, y]),
      color,
      base,
      height,
    )
  }
  const metal = '#263d49'
  if (kind === 'wingman') {
    pair([[1,-3],[6,-7],[11,-5],[10,4],[7,7],[5,1],[2,2]], '#91b9c7', 0, 3)
    pair([[6,-5],[9,-4],[8,1],[6,0]], '#adf3d1', 3)
    plate([[0,-13],[3,-9],[4,2],[3,8],[0,10],[-3,8],[-4,2],[-3,-9]], '#b9d9d0', 2, 4)
    box(-2, -7, 4, 5, '#284d62', 6)
    box(-1, -6, 2, 3, '#b1ffe5', 7)
    box(-2, 6, 4, 3, '#389c97', 5)
  } else if (allyHull(kind)) {
    pair([[3, -12], [8, -7], [19, 2], [24, 3], [22, 12], [12, 10], [4, 7]], '#9ad5bc', 0, 3)
    pair([[8, -4], [20, 4], [19, 7], [9, 3]], '#4d9a85', 3)
    pair([[16, 2], [22, 5], [21, 8], [16, 6]], '#ffc364', 4)
    pair([[9, 7], [14, 11], [14, 17], [10, 16], [7, 12]], '#355968', 1, 3)
    pair([[2, 9], [5, 9], [7, 13], [13, 14], [12, 18], [3, 16]], '#81beaa', 0, 2)
    plate([[0, -23], [4, -17], [6, -6], [7, 9], [4, 17], [-4, 17], [-7, 9], [-6, -6], [-4, -17]], '#c2e2d3', 2, 5)
    plate([[0, -21], [2, -16], [3, -9], [-3, -9], [-2, -16]], '#6fbaad', 7)
    box(-5, 10, 10, 5, metal, 6, 2)
    box(-3, 14, 6, 3, '#70f3db', 8)
    // Sprout's helmet, glass visor, eyes and two leaves are visible above the cockpit rim.
    plate([[-6, -6], [-3, -9], [4, -9], [7, -5], [7, 3], [3, 6], [-4, 6], [-7, 2]], '#68bb80', 7, 4)
    box(-5, -4, 10, 6, '#193944', 11)
    box(-3.5, -2.5, 2, 2, '#beffce', 12)
    box(1.5, -2.5, 2, 2, '#beffce', 12)
    plate([[0, -7], [-5, -9], [-7, -14], [-2, -12], [1, -9]], '#5bba76', 12)
    plate([[0, -7], [1, -12], [6, -15], [6, -11], [2, -8]], '#b1ec86', 12)
    if (kind === 'arcade-sprout') {
      // These permanent gun pods belong to the main ship. Purchased escorts fly separately.
      const x = ARCADE_WING_X, y = ARCADE_WING_Y
      pair([[x,y], [x+3,y+3], [x+4,y+7], [x+9,y+13], [x+6,y+16], [x+1,y+13], [x-3,y+15], [x-3,y+6]], '#8e98cf', 5, 3)
      pair([[x,y+1], [x+2,y+5], [x+2,y+8], [x-2,y+8], [x-2,y+5]], '#fff0ba', 8)
      pair([[x+2,y+10], [x+5,y+13], [x+2,y+13]], '#6ddcf4', 8)
    }
  } else if (kind === 'scout') {
    pair([[2, -4], [7, -6], [14, -4], [17, 0], [13, 4], [7, 4], [3, 1]], '#dd9863', 0, 3)
    pair([[8, -4], [14, -3], [15, 0], [9, 1], [7, -1]], '#434957', 3)
    pair([[6, 0], [9, 3], [7, 8], [4, 9]], metal, 1, 2)
    plate([[0, -11], [6, -7], [7, 1], [3, 8], [-3, 8], [-7, 1], [-6, -7]], '#e9bb7c', 2, 3)
    box(-4, -5, 8, 4, '#403c4a', 5)
    box(-2, -4, 4, 1.6, '#ff7063', 6)
  } else if (kind === 'striker') {
    pair([[1, -8], [6, -5], [18, 8], [13, 7], [14, 12], [6, 7]], '#a8a2c7', 0, 2.5)
    pair([[6, 0], [13, 6], [12, 8], [6, 4]], '#db626e', 3)
    plate([[0, -18], [4, -11], [6, 2], [3, 11], [-3, 11], [-6, 2], [-4, -11]], '#78859c', 2, 4)
    plate([[0, -10], [3, -5], [3, -1], [-3, -1], [-3, -5]], '#f0989f', 6)
    box(-2.5, 6, 5, 5, '#3a374a', 6)
  } else if (kind === 'interceptor') {
    // Long nose and swept split tails make the fast crossing silhouette recognizable.
    pair([[2,-7],[5,-3],[16,5],[16,12],[12,8],[10,11],[4,4]], '#73a4b6', 0, 3)
    pair([[3,3],[6,7],[6,14],[3,11]], '#d99b8a', 2, 2)
    plate([[0,-18],[4,-8],[4,4],[0,10],[-4,4],[-4,-8]], '#8dbfc6', 2, 4)
    plate([[0,-11],[3,-6],[1,-3],[-2,-3]], '#723f59', 6)
    pair([[7,-6],[10,-5],[10,-2],[8,-2]], '#ff9ca0', 3)
  } else if (kind === 'bomber') {
    // The recessed six-sided magazine echoes the mine released from its bow.
    pair([[4,-9],[12,-13],[22,-7],[24,4],[20,12],[11,10],[8,4]], '#92818f', 0, 5)
    pair([[12,-7],[19,-5],[20,4],[17,7],[12,4]], '#b7a28d', 5, 3)
    pair([[13,-2],[18,-1],[18,2],[13,2]], '#5c516a', 8)
    plate([[-8,-13],[0,-17],[8,-13],[10,-3],[8,9],[3,13],[-5,13],[-10,6],[-10,-5]], '#60586c', 3, 4)
    plate([[-6,-9],[0,-12],[6,-9],[6,-3],[0,1],[-6,-3]], '#eba674', 7, 3)
    box(-4, 4, 8, 3, '#b5a8a1', 7)
  } else if (kind === 'gunship') {
    pair([[2, -5], [10, -11], [16, -10], [22, -5], [21, 4], [15, 10], [7, 10], [4, 6]], '#aa9fa1', 0, 4)
    pair([[8, -9], [14, -9], [15, -5], [13, 4], [7, 5]], '#6b7186', 4, 3)
    pair([[15, -6], [19, -4], [18, 0], [15, -1]], '#ffae68', 4)
    pair([[8, -12], [11, -12], [11, -7], [8, -6]], metal, 3, 3)
    plate([[-5, -12], [5, -12], [7, -6], [7, 7], [3, 12], [-4, 12], [-7, 7], [-7, -6]], '#c4b4a7', 3, 5)
    box(-5, -6, 10, 4, '#494251', 8)
    box(-3, -5, 6, 2, '#ffc076', 9)
    for (let y = 2; y < 9; y += 3) box(-3, y, 6, 1, '#606778', 8)
  } else if (kind === 'warden') {
    // Eight separate cannon housings leave visible gaps around the shield rotor.
    const disc = (radius: number, count: number): Vertex[] => Array.from({ length: count }, (_, i) => {
      const a = Math.PI * 2 * i / count
      return [Math.cos(a) * radius, Math.sin(a) * radius]
    })
    plate(disc(38, 16), '#525671', 0, 6)
    plate(disc(31, 12), '#888599', 6, 4)
    plate(disc(21, 12), '#524563', 10, 3)
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, co = Math.cos(angle), si = Math.sin(angle)
      const radial = (points: Vertex[]): Vertex[] => points.map(([x,y]) => [x*co-y*si, x*si+y*co])
      plate(radial([[25,-7],[37,-8],[44,-3],[44,3],[37,8],[25,7],[22,0]]), '#aaa2b3', 5, 5)
      plate(radial([[34,-3],[41,-3],[43,0],[41,3],[34,3]]), '#e7ac81', 10, 2)
    }
    plate(disc(14, 8), '#ad7197', 13, 4)
    plate(disc(7, 6), '#f8b7a3', 17, 2)
  } else if (kind === 'dreadnought') {
    // Wide gun shoulders and a raised armored spine distinguish the heavy crossfire boss.
    pair([[5,-15],[20,-24],[35,-26],[47,-22],[52,-8],[50,8],[39,20],[20,20],[10,8]], '#657282', 0, 7)
    pair([[20,-18],[34,-23],[44,-17],[46,-2],[38,7],[26,9],[18,1]], '#a3aaa8', 7, 4)
    pair([[35,-24],[43,-28],[46,-24],[46,-11],[39,-6],[35,-12]], '#526272', 10, 6)
    pair([[37,-28],[43,-30],[45,-28],[44,-23],[38,-23]], '#f4ad75', 15)
    pair([[17,9],[30,9],[26,21],[18,24],[14,19]], '#8596a2', 6, 5)
    plate([[-9,-30],[0,-36],[9,-30],[15,-12],[12,13],[7,32],[-7,32],[-12,13],[-15,-12]], '#99949c', 4, 8)
    plate([[0,-27],[7,-18],[8,-7],[0,-2],[-8,-7],[-7,-18]], '#5b5269', 12, 4)
    box(-5, -16, 10, 3, '#ffac88', 16)
    for (const y of [4,11,18]) box(-5, y, 10, 3, '#636979', 12)
  } else if (kind === 'mothership') {
    // A crescent carrier: two armored launch bays flank the suspended central reactor.
    pair([[3,-20], [13,-27], [29,-28], [40,-18], [45,-2], [39,16], [25,28], [15,29], [21,14], [8,6]], '#655d91', 0, 6)
    pair([[11,-23], [27,-25], [37,-17], [37,-7], [25,-11], [14,-13]], '#adaaC4', 6, 4)
    pair([[29,-22], [37,-16], [39,-7], [33,-8], [27,-13]], '#d97686', 10)
    pair([[25,4], [42,-3], [37,12], [24,24], [19,24]], '#9296b0', 5, 4)
    pair([[28,9], [35,5], [31,11], [22,20]], '#f2a768', 9)
    pair([[15,-27], [26,-29], [27,-25], [15,-23]], '#faab72', 5)
    plate([[0,-32], [7,-22], [13,-11], [12,3], [5,15], [0,22], [-10,9], [-13,-8], [-7,-22]], '#9493af', 3, 8)
    plate([[-8,-13], [0,-20], [8,-13], [6,-1], [0,5], [-6,-1]], '#494966', 11, 3)
    plate([[0,-15],[5,-10],[4,-5],[0,-2],[-4,-5],[-5,-10]], '#ff9795', 14)
    box(-3, 8, 6, 7, '#6a7292', 11)
  } else {
    // A bridge flanked by paired engine nacelles and a wide, forked flight deck.
    pair([[3, -9], [16, -20], [34, -17], [45, -10], [46, 4], [39, 12], [26, 14], [13, 9], [6, 4]], '#626e89', 0, 6)
    pair([[14, -15], [25, -18], [38, -13], [40, -8], [25, -6], [14, -7]], '#a5a5b2', 6, 3)
    pair([[29, -9], [37, -9], [40, -5], [39, 5], [34, 9], [29, 6]], '#465368', 6, 4)
    pair([[30, -4], [38, -4], [37, -1], [30, 0]], '#e99268', 10)
    pair([[18, 1], [23, -2], [27, 2], [26, 13], [21, 17], [17, 12]], '#a38f97', 4, 4)
    pair([[12, -17], [17, -20], [18, -12], [13, -10]], '#ee9e77', 8)
    plate(
      [[0, -25], [8, -22], [12, -12], [12, 7], [8, 17], [3, 23], [-4, 23], [-9, 16], [-12, 7], [-12, -12], [-8, -22]],
      '#b8a6a0', 5, 8,
    )
    plate([[-8, -13], [-3, -17], [4, -17], [8, -12], [7, -4], [-7, -4]], '#505368', 13, 3)
    box(-5, -12, 10, 3, '#ff9b84', 16)
    for (let y = 0; y <= 12; y += 4) box(-5, y, 10, 2, '#69697c', 13)
  }
  return parts
}

export const flightHulls: Record<Aircraft, AircraftPart[]> = {
  sprout: airframe('sprout'),
  'arcade-sprout': airframe('arcade-sprout'),
  mothership: airframe('mothership'),
  wingman: airframe('wingman'),
  interceptor: airframe('interceptor'),
  bomber: airframe('bomber'),
  warden: airframe('warden'),
  dreadnought: airframe('dreadnought'),
  scout: airframe('scout'),
  striker: airframe('striker'),
  gunship: airframe('gunship'),
  commander: airframe('commander'),
}
