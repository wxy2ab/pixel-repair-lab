import type { CSSProperties } from 'react'
import type { Locale } from '../shared/types'
import { enhancedRailPorts, type EnhancedState } from '../shared/enhancedWarehouse'
import './enhanced-warehouse.css'

const tracks: Record<string, string> = { '--': '═', '||': '║', 'v>': '╔', '<v': '╗', '<^': '╝', '^>': '╚', '-^': '╩', '-v': '╦', '<|': '╣', '|>': '╠' }
const ports: Record<string, string> = { '^': '↑', '>': '→', 'v': '↓', '<': '←' }
const suits: Record<string, string> = { H: '♥', C: '♣', D: '♦', S: '♠', A: '★', X: '?' }
const hues: Record<string, string> = { H: '#a92f42', C: '#197751', D: '#18599a', S: '#534578', A: '#926017', R: '#ba3655', G: '#19835c', B: '#3368bc', P: '#8052af', T: '#177a85' }
const suitNames: Record<string, [string, string]> = { H: ['红心', 'Heart'], C: ['梅花', 'Club'], D: ['方块', 'Diamond'], S: ['黑桃', 'Spade'], A: ['星形', 'Star'] }
const portalColors: Record<string, [string, string]> = { R: ['红色', 'Red'], G: ['绿色', 'Green'], B: ['蓝色', 'Blue'], P: ['紫色', 'Purple'], T: ['青色', 'Teal'] }
const directionNames: Record<string, [string, string]> = { '^': ['上', 'up'], '>': ['右', 'right'], v: ['下', 'down'], '<': ['左', 'left'] }
const railArrows: Record<string, string> = { U: '^', R: '>', D: 'v', L: '<' }
type Part = [kind: string, mark: string, zh: string, en: string, color?: string]

function suited(kind: string, suit: string, zh: string, en: string): Part {
  return [kind, suits[suit], suitNames[suit][0] + zh, suitNames[suit][1] + ' ' + en, hues[suit]]
}
function directed(kind: string, arrow: string, mark: string, zh: string, en: string): Part {
  const [ch, english] = directionNames[arrow]
  return [kind, mark, zh + '（向' + ch + '）', en + ' facing ' + english]
}

function terrainPart(tile: string, state?: boolean | string): Part {
  if (tracks[tile]) {
    const directions = [...enhancedRailPorts[tile]].map(d => directionNames[railArrows[d]])
    return ['rail', tracks[tile], '轨道（' + directions.map(d => d[0]).join('、') + '）', 'Rail (' + directions.map(d => d[1]).join(', ') + ')']
  }
  if (tile === '##') return ['wall', '', '墙', 'Wall']
  if (tile === '00') return ['fragile', state ? 'ϟ' : '×', state ? '裂开的地板' : '易碎地板', state ? 'Cracked floor' : 'Fragile floor']
  if (tile === 'OO') return [state ? 'filled' : 'pit', state ? '▧' : '▣', state ? '已填坑' : '坑', state ? 'Filled hole' : 'Hole']
  if (tile === '~~') return ['ice', '≋', '冰面', 'Ice']
  if (tile[0] === '.') return suited('goal', tile[1], '货位', 'bay')
  if (tile[0] === 'i') return suited('ice', tile[1], '冰面货位', 'ice bay')
  if (tile[0] === 'c') return directed('magnet', tile[1], '∪', '磁铁', 'Magnet')
  if (tile[0] === 'w') return directed('oneway', tile[1], ports[tile[1]], '单向地板', 'One-way floor')
  if (tile[0] === 't') {
    const [zh, en] = portalColors[tile[1]]
    return ['portal', '◎', zh + '传送门', en + ' portal', hues[tile[1]]]
  }
  if (tile[0] === 'b') return suited('plate', tile[1], state ? '压板（已压下）' : '压板', state ? 'pressure plate (pressed)' : 'pressure plate')
  if (tile[0] === 'd') return suited('gate', tile[1], '栅栏（关闭）', 'gate (closed)')
  if (tile[0] === 'e') return suited('open', tile[1], '栅栏（开启）', 'gate (open)')
  if (tile[0] === 'q') return ['valve', tile[1] === '0' ? '↻' : '↺', '转轨阀 ' + tile[1], 'Rail valve ' + tile[1]]
  if (tile[0] === 'x') return ['detonator', tile === 'x0' ? '✷' : '·', tile === 'x0' ? '引爆器' : '已触发的引爆器', tile === 'x0' ? 'Detonator' : 'Spent detonator']
  return ['floor', '', '地板', 'Floor']
}

function objectPart(object: string): Part {
  if (object[0] === '@') return ['actor', object[1], object[1] + '号角色', 'Player ' + object[1]]
  if (object === '$X') return ['crate', '?', '灰色障碍箱', 'Gray blocker', '#596575']
  if (object[0] === '$') return suited('crate', object[1], '货箱', 'crate')
  if (object[0] === 'p') return directed('lever', object[1], ports[object[1]], '磁铁开关', 'Magnet switch')
  return ['bomb', '●', '炸弹', 'Bomb']
}

export function enhancedTokenLabel(token: string, layer: 'terrain' | 'object', locale: Locale) {
  if (layer === 'object' && token === '__') return locale === 'zh' ? '清除物体' : 'Clear occupant'
  const part = layer === 'terrain' ? terrainPart(token) : objectPart(token)
  return part[locale === 'zh' ? 2 : 3]
}

export function EnhancedWarehouseTile({ terrain, object, state, active, locale }: {
  terrain: string; object?: string | null; state?: boolean | string; active?: boolean; locale: Locale
}) {
  const base = terrainPart(terrain, state), item = object && object !== '__' ? objectPart(object) : null
  const label = [base, ...(item ? [item] : [])].map(part => part[locale === 'zh' ? 2 : 3]).join(' · ')
  return <span className="enh-cell" data-terrain={base[0]} data-active={active || undefined}
    aria-label={label} role="img" title={label} style={{ '--enh-terrain': base[4], '--enh-item': item?.[4] } as CSSProperties}>
    <span className="enh-ground" data-direction={terrain[0] === 'c' ? terrain[1] : undefined} aria-hidden="true">{base[1]}</span>
    {item && <span className="enh-object" data-object={item[0]} data-player={item[0] === 'actor' ? object?.[1] : undefined}
      data-parked={item[0] === 'crate' && (terrain[0] === '.' || terrain[0] === 'i') && terrain[1] === object?.[1] || undefined}
      aria-hidden="true">{item[1]}</span>}
  </span>
}

export function EnhancedWarehouseBoard({ board, locale, peek = false, onTap }: {
  board: EnhancedState; locale: Locale; peek?: boolean; onTap?: (cell: number) => void
}) {
  const actor = board.objects.indexOf('@' + board.active)
  return <span className="enh-board" data-testid="enhanced-board" style={{ '--enh-width': board.width, '--enh-height': board.height } as CSSProperties}>
    {board.tiles.map((terrain, i) => {
      const tile = <EnhancedWarehouseTile terrain={terrain} state={board.states[i]} object={peek ? null : board.objects[i]}
        locale={locale} active={actor === i} />
      return onTap ? <button key={i} type="button" onClick={() => onTap(i)} tabIndex={i === actor ? 0 : -1}>{tile}</button>
        : <span key={i} className="enh-board__static">{tile}</span>
    })}
  </span>
}
