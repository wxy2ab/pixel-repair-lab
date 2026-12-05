import { useMemo, type CSSProperties } from 'react'
import { createEnhancedState, enhancedPinned, enhancedRailPorts, type EnhancedState } from '../shared/enhancedWarehouse'
import type { Locale } from '../shared/types'
import { ActionRobot } from './ActionRobot'
import { CargoGlyph, LoadingPadGlyph, MagnetLock } from './WarehouseTiles'
import { enhancedPortalTints, enhancedSuitPaths, enhancedSuitTint } from './enhancedWarehouseArt'
import type { StationActivity } from './station3d/types'
import './enhanced-warehouse.css'

const suitNames: Record<string, [string, string]> = { H: ['红心', 'Heart'], C: ['梅花', 'Club'], D: ['方块', 'Diamond'], S: ['黑桃', 'Spade'], A: ['星形', 'Star'] }
const portalNames: Record<string, [string, string]> = { R: ['红色', 'Red'], G: ['绿色', 'Green'], B: ['蓝色', 'Blue'], P: ['紫色', 'Purple'], T: ['青色', 'Teal'] }
const compass: Record<string, [string, string]> = { '^': ['上', 'up'], '>': ['右', 'right'], v: ['下', 'down'], '<': ['左', 'left'] }
const railArrows: Record<string, string> = { U: '^', R: '>', D: 'v', L: '<' }
const degrees: Record<string, number> = { '^': 0, '>': 90, v: 180, '<': 270 }
type Part = { kind: string; zh: string; en: string }
const describe = (kind: string, zh: string, en: string): Part => ({ kind, zh, en })
function suited(kind: string, suit: string, zh: string, en: string) {
  return describe(kind, suitNames[suit][0] + zh, suitNames[suit][1] + ' ' + en)
}
function directed(kind: string, arrow: string, zh: string, en: string) {
  const [ch, english] = compass[arrow]
  return describe(kind, zh + '（向' + ch + '）', en + ' facing ' + english)
}

function terrainPart(tile: string, state?: boolean | string): Part {
  if (enhancedRailPorts[tile]) {
    const directions = [...enhancedRailPorts[tile]].map(d => compass[railArrows[d]])
    return describe('rail', '轨道（' + directions.map(d => d[0]).join('、') + '）', 'Rail (' + directions.map(d => d[1]).join(', ') + ')')
  }
  switch (tile) {
    case '##': return describe('wall', '墙', 'Wall')
    case '00': return describe('fragile', state ? '裂开的地板' : '易碎地板', state ? 'Cracked floor' : 'Fragile floor')
    case 'OO': return state ? describe('filled', '已填坑', 'Filled hole') : describe('pit', '坑', 'Hole')
    case '~~': return describe('ice', '冰面', 'Ice')
    case 'q0': case 'q1': return describe('valve', '转轨阀 ' + tile[1], 'Rail valve ' + tile[1])
    case 'x0': return describe('detonator', '引爆器', 'Detonator')
    case 'x1': return describe('detonator', '已触发的引爆器', 'Spent detonator')
  }
  switch (tile[0]) {
    case '.': return suited('goal', tile[1], '货位', 'bay')
    case 'i': return suited('ice', tile[1], '冰面货位', 'ice bay')
    case 'c': return directed('magnet', tile[1], '磁铁', 'Magnet')
    case 'w': return directed('oneway', tile[1], '单向地板', 'One-way floor')
    case 't': return describe('portal', portalNames[tile[1]][0] + '传送门', portalNames[tile[1]][1] + ' portal')
    case 'b': return suited('plate', tile[1], state ? '压板（已压下）' : '压板', state ? 'pressure plate (pressed)' : 'pressure plate')
    case 'd': return suited('gate', tile[1], '栅栏（关闭）', 'gate (closed)')
    case 'e': return suited('open', tile[1], '栅栏（开启）', 'gate (open)')
    default: return describe('floor', '地板', 'Floor')
  }
}

function objectPart(object: string): Part {
  if (object[0] === '@') return describe('actor', object[1] + '号角色', 'Player ' + object[1])
  if (object === '$X') return describe('crate', '灰色障碍箱', 'Gray blocker')
  if (object[0] === '$') return suited('crate', object[1], '货箱', 'crate')
  if (object[0] === 'p') return directed('lever', object[1], '磁铁开关', 'Magnet switch')
  return describe('bomb', '炸弹', 'Bomb')
}
export function enhancedTokenLabel(token: string, layer: 'terrain' | 'object', locale: Locale) {
  if (layer === 'object' && token === '__') return locale === 'zh' ? '清除物体' : 'Clear occupant'
  return (layer === 'terrain' ? terrainPart(token) : objectPart(token))[locale]
}
export function enhancedCellLabel(terrain: string, object: string | null | undefined, state: boolean | string | undefined, locale: Locale, pinned = false) {
  const label = terrainPart(terrain, state)[locale]
  if (!object || object === '__') return label
  const detail = pinned && (object[0] === '$' || object === 'ob') ? (locale === 'zh' ? '（被磁铁吸住）' : ' (magnetically pinned)') : ''
  return label + ' · ' + objectPart(object)[locale] + detail
}

const railEnds: Record<string, string> = { U: '16 0', D: '16 32', L: '0 16', R: '32 16' }
function Rail({ ports }: { ports: string }) {
  const path = ports.length === 2 ? 'M' + railEnds[ports[0]] + ' Q16 16 ' + railEnds[ports[1]]
    : [...ports].map(side => 'M16 16 L' + railEnds[side]).join(' ')
  return <g fill="none" strokeLinejoin="round">
    <path d={path} stroke="#674d36" strokeWidth="13" strokeDasharray="3 6" />
    <path d={path} stroke="#a6b7bc" strokeWidth="8" /><path d={path} stroke="#34404b" strokeWidth="4" />
  </g>
}

function Mechanism({ tile, kind, state }: { tile: string; kind: string; state?: boolean | string }) {
  const suit = enhancedSuitPaths[tile[1]]
  switch (kind) {
    case 'rail': return <Rail ports={enhancedRailPorts[tile]} />
    case 'pit': return <><path d="M3 7 8 3h17l4 5-1 17-5 4H8l-5-5Z" fill="#060e19" stroke="#638194" strokeWidth="2" /><path d="m6 11 3-5h14" fill="none" stroke="#304459" strokeWidth="2" /></>
    case 'filled': return <g stroke="#647785" strokeWidth="1.3" fill="#44596a"><path d="m3 8 7-4h14l5 5-1 16-5 3H8l-5-5Z" /><path d="m6 18 6-4 5 4 5-3 5 4M10 9l6 3 7-3" fill="none" /></g>
    case 'fragile': return <g fill="none" strokeLinecap="round"><path d="m4 6 8 2-2 5 6 2-1 5 7 2 6 4" stroke="#d1b999" strokeWidth={state ? 2.5 : 1.7} /><path d={state ? 'm10 13-5 5m10 2-5 6m6-11 6-4 4 1' : 'm10 13-4 3m9 4-3 4'} stroke="#a28f79" strokeWidth="1.5" /></g>
    case 'ice': return <g fill="none" stroke="#a6e9ef" strokeWidth="1.5" strokeLinecap="round"><path d="m3 12 8-8m-3 11 9-9m4 21 7-7" /></g>
    case 'oneway': return <g transform={'rotate(' + degrees[tile[1]] + ' 16 16)'} stroke="#8ccaca" fill="none" strokeWidth="3"><path d="m7 16 9-8 9 8m-18 8 9-8 9 8" /></g>
    case 'magnet': return <g transform={'rotate(' + degrees[tile[1]] + ' 16 16)'}><path d="M8 6v11a8 8 0 0 0 16 0V6" fill="none" stroke="#14212d" strokeWidth="9" /><path d="M8 6v11a8 8 0 0 0 16 0V6" fill="none" stroke="#e87866" strokeWidth="6" /><path d="M8 5v6m16-6v6" stroke="#e8d5ba" strokeWidth="6" /></g>
    case 'portal': {
      const marks = 'RGBPT'.indexOf(tile[1]) + 1
      return <><circle cx="16" cy="16" r="12.8" fill="#122335" stroke="currentColor" strokeWidth="2.3" />
        <path d="M6.5 17c-1-6.5 6.7-12 13.5-8.5 6 3 6.7 10.6 1.7 14.2-4.7 3.4-10.5-.3-9.7-5.1.6-3.7 5.3-4.9 6.6-1.1" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        {Array.from({ length: marks }, (_, i) => <circle key={i} cx={16 + (i - (marks - 1) / 2) * 3.5} cy="29" r="1.2" fill="#f3f5e8" />)}</>
    }
    case 'plate': return <><rect x="2.5" y="4" width="27" height="25" rx="4" fill="#101f2b" stroke="currentColor" strokeWidth="1.7" />
      <rect x="5" y={state ? 8 : 5} width="22" height={state ? 16 : 18} rx="2" fill="currentColor" opacity={state ? .55 : .18} />
      <path d={suit} transform="translate(7 6) scale(.57)" fill="currentColor" /><path d="M7 25h18" stroke="currentColor" strokeWidth={state ? 3 : 1.5} /></>
    case 'gate': case 'open': return <g strokeLinejoin="round">
      <path d="M3 4v24m26-24v24" stroke="currentColor" strokeWidth="4" />
      {kind === 'gate' ? <><path d="M4 8h24M4 25h24" stroke="#9babb7" strokeWidth="2.1" /><path d="M10 5v23m6-23v23m6-23v23" stroke="currentColor" strokeWidth="3.2" /><rect x="10" y="10" width="12" height="12" rx="2" fill="#142231" /><path d={suit} transform="translate(10 10) scale(.37)" fill="currentColor" /></>
        : <><path d="M3 7h4m-4 18h4m18-18h4m-4 18h4" stroke="currentColor" strokeWidth="2.5" /><path d={suit} transform="translate(11 11) scale(.32)" fill="currentColor" opacity=".75" /></>}
    </g>
    case 'valve': return <><circle cx="16" cy="16" r="11" fill="#243641" stroke="#e3ae6a" strokeWidth="2.5" /><g transform={tile === 'q1' ? 'rotate(45 16 16)' : undefined} stroke="#e3ae6a" strokeWidth="3"><path d="M16 5v22M5 16h22" /></g><circle cx="16" cy="16" r="3.4" fill="#fbdfad" /></>
    case 'detonator': return <><path d="M4 18h24v9H4Z" fill="#794839" stroke="#d6a07d" strokeWidth="1.8" /><path d={tile === 'x0' ? 'M16 18V7m-7 0h14' : 'M16 18v-4m-7 0h14'} stroke={tile === 'x0' ? '#ff9b7e' : '#86929b'} strokeWidth="3" /><path d="m17 19-4 4h4l-2 3" stroke="#ffdc96" fill="none" strokeWidth="1.5" /></>
    default: return null
  }
}

export function EnhancedTerrainGlyph({ terrain, state }: { terrain: string; state?: boolean | string }) {
  const { kind } = terrainPart(terrain, state)
  if (kind === 'wall' || kind === 'floor') return null
  const goal = terrain[0] === '.' || terrain[0] === 'i'
  const color = kind === 'portal' ? enhancedPortalTints[terrain[1]] : enhancedSuitTint(terrain[1])
  return <span className="enh-ground" data-terrain={kind} data-pressed={kind === 'plate' && Boolean(state) || undefined}
    aria-hidden="true" style={color ? { color } : undefined}>
    {kind !== 'goal' && <svg viewBox="0 0 32 32" className="enh-mechanism" aria-hidden="true"><Mechanism tile={terrain} kind={kind} state={state} /></svg>}
    {goal && <LoadingPadGlyph suit={terrain[1]} />}
  </span>
}

type ObjectProps = {
  terrain: string; object?: string | null; active?: boolean; locale: Locale
  activity?: StationActivity; idle?: boolean; victoryAt?: number; showPlayerNumber?: boolean; pinned?: boolean
}
export function EnhancedObjectGlyph({ terrain, object, active, locale, activity, idle, victoryAt, showPlayerNumber, pinned }: ObjectProps) {
  if (!object || object === '__') return null
  const { kind } = objectPart(object)
  const parked = kind === 'crate' && (terrain[0] === '.' || terrain[0] === 'i') && terrain[1] === object[1]
  return <span className="enh-object" data-object={kind} data-player={kind === 'actor' ? object[1] : undefined}
    data-active={kind === 'actor' && active || undefined} data-parked={parked || undefined}
    data-pinned={(kind === 'crate' || kind === 'bomb') && pinned || undefined} aria-hidden="true">
    {kind === 'crate' ? <CargoGlyph suit={object === '$X' ? undefined : object[1]} blocker={object === '$X'} parked={parked} pinned={pinned} />
      : kind === 'actor' ? <><ActionRobot activity={activity} locale={locale} idle={idle} victoryAt={victoryAt} />
        {(showPlayerNumber || object === '@2') && <b className="enh-player-number">{object[1]}</b>}</>
      : <svg viewBox="0 0 32 32" className="enh-device" aria-hidden="true">{kind === 'lever'
        ? <g transform={'rotate(' + degrees[object[1]] + ' 16 16)'}><rect x="5" y="4" width="22" height="24" rx="4" fill="#2f424f" stroke="#a3b2b6" strokeWidth="1.6" /><circle cx="16" cy="20" r="4.4" fill="#101e29" stroke="#a4b5bb" /><path d="M16 20V8" stroke="#e2b179" strokeWidth="3.4" /><path d="m11 10 5-6 5 6Z" fill="#ff9a77" /></g>
        : <><path d="M17 10c2-4 3-7 8-6" fill="none" stroke="#d6c1a2" strokeWidth="2" /><path d="m25 2 1 2 3-1-2 3 1 2" fill="none" stroke="#ffbd71" strokeWidth="1.4" /><circle cx="15" cy="19" r="9.5" fill="#354657" stroke="#bfced4" strokeWidth="1.8" /><path d="M9 18q0-4 4-5" fill="none" stroke="#9bafbe" strokeWidth="2" />{pinned && <MagnetLock />}</>}</svg>}
  </span>
}

export function EnhancedWarehouseTile({ terrain, object, state, locale, pinned, ...actor }: ObjectProps & { state?: boolean | string }) {
  const label = enhancedCellLabel(terrain, object, state, locale, pinned)
  return <span className={'enh-cell tile ' + (terrain === '##' ? 'tile--wall' : 'tile--floor')} role="img" title={label} aria-label={label}>
    <EnhancedTerrainGlyph terrain={terrain} state={state} />
    <EnhancedObjectGlyph terrain={terrain} object={object} locale={locale} pinned={pinned} {...actor} />
  </span>
}

export function EnhancedWarehouseBoard({ board, locale, peek = false, onTap }: {
  board: EnhancedState; locale: Locale; peek?: boolean; onTap?: (cell: number) => void
}) {
  const twoPlayers = board.objects.includes('@2')
  return <span className="enh-board" data-testid="enhanced-board" style={{ '--enh-width': board.width, '--enh-height': board.height } as CSSProperties}>
    {board.tiles.map((terrain, i) => {
      const tile = <EnhancedWarehouseTile terrain={terrain} state={board.states[i]} object={peek ? null : board.objects[i]}
        locale={locale} active={board.objects[i] === '@' + board.active} showPlayerNumber={twoPlayers} pinned={enhancedPinned(board, i)} />
      return onTap ? <button key={i} type="button" onClick={() => onTap(i)} tabIndex={board.objects[i] === '@' + board.active ? 0 : -1}>{tile}</button>
        : <span key={i} className="enh-board__static">{tile}</span>
    })}
  </span>
}

export function EnhancedWarehousePreview({ design, locale, className }: { design: string; locale: Locale; className: string }) {
  const board = useMemo(() => createEnhancedState(design), [design])
  return <span className={'enh-preview ' + className} aria-hidden="true"><EnhancedWarehouseBoard board={board} locale={locale} /></span>
}
