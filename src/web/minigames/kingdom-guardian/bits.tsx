// What all panels around the battlefield are made of: small pictures, prices, meters, and a formation drawn man by man.
import { useEffect, useMemo, useReducer, type CSSProperties, type ReactNode } from 'react'
import { ARMS, ARM_NAMES, matchups } from './arms'
import { BLADE, FORM_PLANS, SHADOW, SHIELD, draw, filesOf, partOf, type Form } from './formations'
import { Glyph, type GlyphName } from './icons'
import { faceAt, onShot, shotOf } from './portraits'
import { TEXT } from './text'
import type { Text, UnitDef, UnitKind } from './types'
import { UNITS } from './units'

export type Say = (t: Text) => string
export const tinted = (c: string) => ({ '--tint': c }) as CSSProperties

/** A small picture. That of a single level is taken when it is first needed; until then the plain one stands in. */
export function Face({ name, className = '' }: { name: string; className?: string }) {
  const [, again] = useReducer((n: number) => n + 1, 0), here = faceAt(name), shot = here ? undefined : shotOf(name), at = here ?? faceAt(name.split(':')[0]), wait = !here && !shot
  useEffect(() => (wait ? onShot(again) : undefined), [wait])
  return <i className={'kg-face ' + className} data-look={name} style={shot ? { backgroundImage: `url("${shot}")`, backgroundSize: '100% 100%' } : at ? { backgroundPosition: `${at.x}% ${at.y}%` } : undefined} aria-hidden="true" />
}
export const Emblem = ({ name, size = 30 }: { name: GlyphName; size?: number }) => <i className="kg-emblem"><Glyph name={name} size={size} /></i>
export const Cost = ({ gold, poor }: { gold: number; poor?: boolean }) => <b className="kg-cost" data-poor={poor || undefined}><Glyph name="coin" size={14} />{gold}</b>
export const Pips = ({ on, of, next = 0 }: { on: number; of: number; /** Ranks that are paid for but not learnt yet. */ next?: number }) => <i className="kg-pips" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < on || undefined} data-next={(i >= on && i < on + next) || undefined} />)}</i>
/** Milliseconds after which a press is no tap any more, and pixels a finger and a mouse may move before something is drawn over to the field. */
export const LONG = 420, SLIP = { finger: 14, mouse: 7 }
export interface Spot { clientX: number; clientY: number; pointerType: string }

export const Meter = ({ share, kind }: { share: number; kind?: string }) => <i className="kg-meter" data-kind={kind} aria-hidden="true"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, share))})` }} /></i>
export function Stars({ n, big = false }: { n: number; big?: boolean }) {
  return <span className={big ? 'kg-stars kg-stars-big' : 'kg-stars'} role="img" aria-label={`${n} / 3`}>{[1, 2, 3].map(i => <i key={i} data-on={i <= n || undefined}><Glyph name="star" size={big ? 46 : 17} fill={i <= n} /></i>)}</span>
}

export function Panel({ face, icon, kind, tint, title, sub, L, onClose, children }: { face?: string; icon?: GlyphName; kind?: string; tint: string; title: string; sub: ReactNode; L: Say; onClose(): void; children: ReactNode }) {
  return <aside className="kg-panel" data-kind={kind} role="dialog" aria-label={title} style={tinted(tint)}>
    <header>{icon ? <Emblem name={icon} size={34} /> : <Face name={face!} />}<div><strong>{title}</strong><small>{sub}</small></div>
      <button type="button" className="kg-round" onClick={onClose} aria-label={L(TEXT.close)}><Glyph name="close" size={16} /></button></header>
    {children}
  </aside>
}

/** Whose weapon somebody beats and whose beats his, as rows of faces. */
export function Match({ kind, others, L, most = 5 }: { kind: UnitKind; others: readonly UnitKind[]; L: Say; most?: number }) {
  const { good, bad } = useMemo(() => matchups(kind, others), [kind, others]), foe = !UNITS[kind].side
  const row = (list: UnitKind[], name: Text, tone: string) => list.length > 0 && <span data-tone={tone}><b>{L(name)}</b>{list.slice(0, most).map(k => <i key={k} title={L(UNITS[k].name)}><Face name={k} /></i>)}</span>
  // Of a foe the first question is who beats him.
  return <div className="kg-match"><span className="kg-arm"><Glyph name="arms" size={16} />{L(ARM_NAMES[ARMS[kind].arm])}</span>{foe ? <>{row(bad, TEXT.beaters, 'good')}{row(good, TEXT.beaten, 'bad')}</> : <>{row(good, TEXT.prey, 'good')}{row(bad, TEXT.dread, 'bad')}</>}</div>
}

const COATS: Record<number, string> = { [SHIELD]: '#6f9fe8', [BLADE]: '#f0c667', [SHADOW]: '#c4b2ef' }
/** A block drawn up in a formation, seen from above with its front at the top: where everybody stands, and in bands of three what each of them does. */
export function Sand({ def, form, n, trio }: { def: UnitDef; form: Form; n: number; trio: boolean }) {
  const { dots, box } = useMemo(() => {
    const plan = FORM_PLANS[form], gf = def.gapF * plan.gapF, gr = def.gapR * plan.gapR, files = form === 'block' ? Math.max(1, Math.round(Math.sqrt(n * 1.3))) : filesOf(form, n, def, 24, trio), start: number[] = [], want: number[] = [], depth = new Array<number>(files).fill(0), dots: { x: number; y: number; part: number }[] = []
    draw(form, files, n, gf, gr, 1, start, want, trio)
    for (let k = 0; k < n; k++) {
      let f = 0
      for (let i = 1; i < files; i++) if (depth[i] - want[i] < depth[f] - want[f] - 1e-6) f = i
      const back = start[f] + depth[f]++ * gr
      // A snake is only a file while it stands; it winds as soon as it moves.
      dots.push({ x: (f - (files - 1) / 2) * gf + (form === 'snake' ? Math.sin(back * .62) * 1.3 : 0), y: back, part: trio ? partOf(files, f) : 0 })
    }
    const xs = dots.map(d => d.x), ys = dots.map(d => d.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = Math.max(9, x1 - x0 + 2.4), h = Math.max(6.4, y1 - y0 + 2.4)
    return { dots, box: `${(x0 + x1) / 2 - w / 2} ${(y0 + y1) / 2 - h / 2} ${w} ${h}` }
  }, [def, form, n, trio])
  return <svg className="kg-sand" viewBox={box} aria-hidden="true">{dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={Math.max(.34, def.r * .92)} fill={COATS[d.part] ?? '#f3e6c4'} />)}</svg>
}
