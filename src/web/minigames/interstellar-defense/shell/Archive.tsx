// The archive of the legions: who is who, what has been earned, what has happened, how battles went, and a place to try things out.
import type { ReactNode } from 'react'
import { say } from '../desk'
import { Glyph, type GlyphName } from '../glyphs'
import type { Desk } from './App'
import { Codex } from './Codex'
import { Honours } from './Honours'
import { Lab } from './Lab'
import { Head } from './parts'
import { Reports } from './Reports'
import { SHELVES, type Shelf } from './router'
import { Stories } from './Stories'

const NAMES: Record<Shelf, [zh: string, en: string, glyph: GlyphName]> = { codex: ['图鉴', 'Codex', 'book'], honours: ['成就', 'Honours', 'star'], story: ['故事', 'Stories', 'flag'], reports: ['战报', 'Reports', 'map'], lab: ['实验室', 'Lab', 'flask'] }
const INSIDE: Record<Shelf, (props: { desk: Desk; id?: string }) => ReactNode> = { codex: Codex, honours: Honours, story: Stories, reports: Reports, lab: Lab }
export function Archive({ desk, shelf, id }: { desk: Desk; shelf: Shelf; id?: string }) {
  const { locale, go } = desk, s = say(locale), Inside = INSIDE[shelf]
  return <main className="interstellar fl-page fl-archive" data-testid="interstellar-archive" data-shelf={shelf}><Head title={s('军团档案', 'Legion archive')} back={{ label: s('首页', 'Title page'), go: () => go({ at: 'home' }) }}>
    <div className="fl-tabs" role="tablist">{SHELVES.map(one => <button type="button" key={one} data-sign="page" role="tab" aria-selected={one === shelf} aria-pressed={one === shelf} onClick={() => go({ at: 'archive', shelf: one })}><Glyph name={NAMES[one][2]} size={18} />{NAMES[one][locale === 'zh' ? 0 : 1]}</button>)}</div></Head>
    <div className="fl-shelf"><Inside desk={desk} id={id} /></div>
  </main>
}
