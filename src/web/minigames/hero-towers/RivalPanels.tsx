// What the player is told about the troops trained against towers: whom they blunt, who makes short work of them, and what
// the enemy's strategist has just ordered. The start card, the build menu, the next-wave panel and the intel book share it.
import type { CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import { ENEMIES } from './enemies'
import type { Enemy } from './engine'
import { standing, type HostKind } from './hosts'
import { GameIcon } from './icons'
import { TEMPER, type RivalEvent, type RivalShow } from './rivalArts'
import { matchup, RIVAL_FILES, RIVAL_ORDER, RIVAL_UNLOCK, type RivalKind } from './rivals'
import { lean, RIVAL_START, SCOUTING } from './rivalWaves'
import { TOWERS } from './towers'
import { tx, type Text, type TowerKind } from './types'

export const RIVAL_TEXT = {
  here: tx('本关克星', 'Troops trained against you'),
  fresh: tx('新', 'New'),
  blunts: tx('被它克制', 'Blunts'),
  answers: tx('能克它', 'Beaten by'),
  /** No tower alone deals with these. */
  nobody: tx('哪一种塔都别想单独拿下它', 'No single sort of tower brings it down'),
  orders: tx('军师点将', 'By order'),
  /** What the crews make of it, told where the first companies march and in the intel book. */
  crews: tx('塔手会先打自己伤得了的敌人，射程里只剩克星时才硬打。多备几种塔，各打各的对手。', 'Crews aim at those they can hurt, and shoot at their nemesis only when nobody else is in range. Build several sorts of towers, so there is always one for the job.'),
}
/** One word over its head for what a rival has just done to the player's work, or for the chance it has just given away. */
const WORDS: Partial<Record<RivalShow, Text>> = {
  vault: tx('跃过！', 'Over!'), unearth: tx('震出来了！', 'Shaken out!'), discharge: tx('放电！', 'Discharge!'), reflect: tx('弹回！', 'Reflected!'),
  crack: tx('破壳！', 'Cracked!'), sheathe: tx('破绽！', 'Open!'), snatch: tx('按灭！', 'Snuffed out!'), defuse: tx('拆雷！', 'Defused!'),
  harpoon: tx('拽下来！', 'Hooked!'), throw: tx('甩开！', 'Thrown off!'), toll: tx('送走！', 'Sent home!'), yield: tx('卸力！', 'Turned aside!'), plink: tx('打不动！', 'No bite!'),
  glance: tx('打滑！', 'Glanced off!'), devour: tx('吞掉了！', 'Swallowed!'),
}
const PROOF: Record<string, Text> = { physical: tx('不怕箭炮了！', 'Proof against weapons!'), magic: tx('不怕魔法了！', 'Proof against spells!'), true: tx('不怕硬打了！', 'Proof against force!') }
export function rivalWord(ev: RivalEvent, by: Enemy | undefined, locale: Locale): string {
  if (ev.show === 'temper') return PROOF[TEMPER[by?.rival?.n ?? 0] ?? '']?.[locale] ?? ''
  return WORDS[ev.show]?.[locale] ?? ''
}

/** Any company at all: a list of names in the reader's language. */
export const names = (kinds: readonly RivalKind[], locale: Locale) => kinds.map(kind => ENEMIES[kind].name[locale]).join(locale === 'zh' ? '、' : ', ')

/** A face from the sheet drawn by scripts/build-hero-towers-portraits.mjs, in the order of RIVAL_ORDER. */
export function RivalFace({ kind, size = 44 }: { kind: RivalKind; size?: number }) {
  return <i className="ht-rival-face" aria-hidden="true" style={{ '--face': RIVAL_ORDER.indexOf(kind) / (RIVAL_ORDER.length - 1), '--size': size + 'px' } as CSSProperties} />
}

/** Which of the player's towers a rival blunts, and which deal with it. Towers this battle does not offer are left out. */
export function RivalMatch({ kind, offered, kept, locale }: { kind: RivalKind; offered: readonly TowerKind[]; kept?: readonly TowerKind[]; locale: Locale }) {
  const file = RIVAL_FILES[kind]
  const rows = ([['down', RIVAL_TEXT.blunts, file.blunts], ['up', RIVAL_TEXT.answers, file.answers]] as const)
    .map(([tone, label, kinds]) => ({ tone, label, kinds: kinds.filter(k => offered.includes(k)) })).filter(row => row.kinds.length)
  return <span className="ht-match">
    {rows.map(row => <span key={row.tone} data-tone={row.tone}><small>{row.label[locale]}</small>
      {row.kinds.map(k => <span key={k} role="img" aria-label={TOWERS[k].name[locale]} title={TOWERS[k].name[locale]}
        data-off={(kept && !kept.includes(k)) || undefined} style={{ color: TOWERS[k].color }}><GameIcon name={k} size={16} /></span>)}</span>)}
    {!file.answers.length && <small>{RIVAL_TEXT.nobody[locale]}</small>}
  </span>
}

/** The start card's list of this level's companies, each with its trick and the towers it is about. */
export function RivalRoster({ level, armies, offered, kept, locale }: {
  level?: number; armies: readonly RivalKind[]; offered: readonly TowerKind[]; kept: readonly TowerKind[]; locale: Locale
}) {
  const L = (t: Text) => t[locale]
  return <div className="ht-roster ht-rivals"><span>{L(RIVAL_TEXT.here)}</span>
    {armies.map(kind => <article key={kind} className="ht-rival">
      <RivalFace kind={kind} />
      <div>
        <h3>{L(RIVAL_FILES[kind].army)}<small>{L(ENEMIES[kind].name)} · {L(RIVAL_FILES[kind].art)}</small>
          {RIVAL_UNLOCK[kind] === level && <em>{L(RIVAL_TEXT.fresh)}</em>}</h3>
        <p>{L(ENEMIES[kind].blurb!)}</p>
        <RivalMatch kind={kind} offered={offered} kept={kept} locale={locale} />
      </div>
    </article>)}
    {level !== undefined && level < RIVAL_START + 3 && <p className="ht-rival-crews">{L(RIVAL_TEXT.crews)}</p>}
  </div>
}

/** Small arrows on a tower's button: down for a tower somebody here blunts, up for one that somebody here fears. */
export function MatchMark({ tower, armies }: { tower: TowerKind; armies: readonly RivalKind[] }) {
  const { up, down } = matchup(tower, armies)
  if (!up.length && !down.length) return null
  return <span className="ht-match-mark" aria-hidden="true">{up.length > 0 && <i data-tone="up" />}{down.length > 0 && <i data-tone="down" />}</span>
}
/** The same in words, for the title of the button and for the tower's own panel. */
export function matchText(tower: TowerKind, armies: readonly RivalKind[], locale: Locale): string[] {
  const { up, down } = matchup(tower, armies), zh = locale === 'zh'
  return [
    ...(down.length ? [(zh ? '本关克星：' : 'Blunted here by ') + names(down, locale)] : []),
    ...(up.length ? [(zh ? '克制：' : 'Good against ') + names(up, locale)] : []),
  ]
}
export function MatchLines({ tower, armies, locale }: { tower: TowerKind; armies: readonly RivalKind[]; locale: Locale }) {
  const { up, down } = matchup(tower, armies), zh = locale === 'zh'
  if (!up.length && !down.length) return null
  return <p className="ht-match-lines">
    {down.length > 0 && <span data-tone="down"><b>{zh ? '本关克星' : 'Blunted by'}</b>{names(down, locale)}</span>}
    {up.length > 0 && <span data-tone="up"><b>{zh ? '正好克制' : 'Good against'}</b>{names(up, locale)}</span>}
  </p>
}

/** Towers that hurt a company under the banner of its host. Both have a trick, so what helps against one may be lost on the other. */
export function goodAgainst(kind: RivalKind, host: HostKind, offered: readonly TowerKind[]): TowerKind[] {
  const { blunts, answers } = RIVAL_FILES[kind], out = (t: TowerKind) => !!ENEMIES[kind].flying && TOWERS[t].targets === 'ground'
  return offered.filter(t => standing(host, t) !== 'blunt' && !blunts.includes(t) && !out(t)).sort((a, b) => Number(answers.includes(b)) - Number(answers.includes(a)))
}
/** One company in the next-wave panel: who comes and what to do about them, or that the strategist sent them. */
export function RivalNotice({ kind, target, host, offered = [], locale }: { kind: RivalKind; target?: TowerKind; host?: HostKind; offered?: readonly TowerKind[]; locale: Locale }) {
  const file = RIVAL_FILES[kind], zh = locale === 'zh', good = host ? goodAgainst(kind, host, offered).slice(0, 4).map(t => TOWERS[t].name[locale]) : []
  return <p className="ht-next-rival" data-orders={!!target || undefined}><RivalFace kind={kind} size={30} />
    <span><b>{file.army[locale]}</b> · {target ? <em>{zh ? `军师点将，冲着${TOWERS[target].name.zh}来` : `sent against your ${TOWERS[target].name.en}`}</em> : file.art[locale]}
      <small>{good.length ? (zh ? '用得上：' : 'Of use: ') + good.join(zh ? '、' : ', ') : file.counter[locale]}</small></span></p>
}

/** The whole file on one rival, for the intel book. */
export function RivalEntry({ kind, offered, locale }: { kind: RivalKind; offered: readonly TowerKind[]; locale: Locale }) {
  const file = RIVAL_FILES[kind]
  return <section className="ht-rival-file">
    <h4><RivalFace kind={kind} size={30} />{file.army[locale]} · {file.art[locale]}</h4>
    <p>{file.detail[locale]}</p>
    <p className="ht-guide-counter"><GameIcon name="sword" size={16} />{file.counter[locale]}</p>
    <RivalMatch kind={kind} offered={offered} locale={locale} />
    {RIVAL_FILES[kind].blunts.length > 0 && <p className="ht-rival-crews">{RIVAL_TEXT.crews[locale]}</p>}
  </section>
}

/** How Chinese counts those that are not men. */
const ONE: Partial<Record<RivalKind, string>> = { ironhide: '头', ironwing: '只', spellmoth: '只', badger: '只', salamander: '只', kite: '只', copperman: '尊', puppet: '具', testudo: '辆' }
export interface Dispatch { id: number; wave: number; rival?: RivalKind; tower?: TowerKind; count?: number; share: number; gold: number }
/** A card at the edge of the field: the first time a company shows up, and whenever the strategist has looked the towers over. */
export function DispatchCard({ news, locale, onOpen }: { news: Dispatch; locale: Locale; onOpen: () => void }) {
  const zh = locale === 'zh', { rival, tower } = news, file = rival && RIVAL_FILES[rival], percent = Math.round(news.share * 100) + '%'
  // Against a defence of one kind he comes back every wave, so the card also says what makes him stop.
  const calls = lean(news.share) > .5 ? Math.round(SCOUTING.heavy * 100) + '%' : ''
  return <button type="button" className="ht-dispatch" data-tone={news.gold ? 'gold' : tower ? 'orders' : undefined} onClick={onOpen}
    title={zh ? '打开敌情手册 (I)' : 'Open enemy intel (I)'}>
    {rival ? <RivalFace kind={rival} size={56} /> : <GameIcon name="coin" size={34} />}
    <span>
      <small>{news.gold ? (zh ? '敌方军师的探子' : 'The strategist’s scout')
        : tower ? (zh ? '军师点将 · 下一波' : 'Strategist’s orders · next wave') : (zh ? '克星登场' : 'New trouble')}</small>
      <strong>{file ? file.army[locale] + ' · ' + file.art[locale] : zh ? '没找到破绽，丢下 ' + news.gold + ' 金币' : 'Found no weak spot and dropped ' + news.gold + ' gold'}</strong>
      <span>{news.gold ? (zh ? `你的金币分得匀，最多的一种塔只占 ${percent}。继续混着建。` : `Your gold is spread well: no sort of tower holds more than ${percent}. Keep mixing.`)
        : tower ? (zh ? `${TOWERS[tower].name.zh}占了造塔金币的 ${percent}，敌军专门派来 ${news.count} ${ONE[rival!] ?? '名'}${ENEMIES[rival!].name.zh}。${file!.counter.zh}${calls ? `它降到 ${calls} 以下，军师就会收手。` : ''}`
          : `${TOWERS[tower].name.en} holds ${percent} of your tower gold, so ${news.count} of these are coming for it. ${file!.counter.en}${calls ? ` Below ${calls} he calls them off.` : ''}`)
          : file!.detail[locale] + (zh ? '' : ' ') + file!.counter[locale]}</span>
    </span>
  </button>
}
