// Signs an army can carry: filled shapes on a 24 by 24 grid, drawn as SVG on pages and onto cloth and ground in battle.
import { t, type Text } from '../../../src/web/minigames/star-claw/types'

/** Points of a regular figure as a path. `r2` makes it a star. */
const round = (n: number, r: number, r2 = r, turn = 0, cx = 12, cy = 12) => 'M' + Array.from({ length: r2 === r ? n : n * 2 }, (_, k) => { const d = k % 2 && r2 !== r ? r2 : r, a = (k / (r2 === r ? n : n * 2) + turn) * Math.PI * 2 - Math.PI / 2; return `${(cx + Math.cos(a) * d).toFixed(2)} ${(cy + Math.sin(a) * d).toFixed(2)}` }).join('L') + 'Z'
/** A claw: a curved blade from its root to its tip. */
const blade = (x: number, y: number, bx: number, by: number, tx: number, ty: number, wide: number) => `M${x - wide} ${y}Q${bx - wide} ${by} ${tx} ${ty}Q${bx + wide} ${by} ${x + wide} ${y}Z`
export const EMBLEM_IDS = ['claw', 'ship', 'nest', 'lamp', 'edge', 'comet', 'crown', 'tower', 'hex'] as const
export type EmblemId = typeof EMBLEM_IDS[number]
export const EMBLEMS: Record<EmblemId, { name: Text; path: string }> = {
  claw: { name: t('星爪', 'Star claw'), path: blade(6.3, 19, 1.8, 10, 7.4, 3.4, 1.7) + blade(12, 21, 9.8, 11, 13.2, 2, 1.9) + blade(17.7, 19, 18.4, 11, 19.4, 4.4, 1.7) },
  ship: { name: t('归航', 'Homebound'), path: 'M12 2 15 10 21.5 15.5 15 15 13.6 20.5 12 18.5 10.4 20.5 9 15 2.5 15.500 9 10Z' },
  nest: { name: t('新巢', 'New nest'), path: 'M12 2.500C16.500 6 18.500 10 18 14.500 17.500 19 14.500 21.500 12 21.500 9.500 21.500 6.500 19 6 14.500 5.500 10 7.500 6 12 2.500ZM12 8C9.800 10.200 9 12.500 9.300 15 9.600 17.300 10.800 18.500 12 18.500 13.200 18.500 14.400 17.300 14.700 15 15 12.500 14.200 10.200 12 8Z' },
  lamp: { name: t('长明灯', 'Everlight'), path: round(8, 10, 4.700) + round(12, 2.300) },
  edge: { name: t('黑棱', 'Black edge'), path: 'M2.500 4.500H21.500L12 21.500ZM7.800 7.800 12 15.300 16.200 7.800Z' },
  comet: { name: t('彗尾', 'Comet tail'), path: round(18, 5, 5, 0, 16, 16) + 'M12.700 11.500 2.500 2.500 9.800 13.800ZM16.500 9.500 11.500 2.500 13.600 10.200ZM9.500 16.500 2.500 11.500 10.200 13.600Z' },
  crown: { name: t('星冠', 'Crown of stars'), path: 'M3 18.500 2 7.500 7.500 12 12 3.500 16.500 12 22 7.500 21 18.500ZM4 20H20V22H4Z' },
  tower: { name: t('壁垒', 'Bulwark'), path: 'M5 3H8.500V6H10.300V3H13.700V6H15.500V3H19V10L17 12V18L19.500 21.500H4.500L7 18V12L5 10ZM10.500 13V18H13.500V13Z' },
  hex: { name: t('六芒阵', 'Six-point star'), path: round(6, 10.500, 6) + round(6, 3.600, 3.600, .5 / 6) },
}
