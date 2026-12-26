// What is left of a page when something on it goes wrong that nobody has thought of: a word about it and a way back, never an empty screen.
import { Component, type ReactNode } from 'react'
import type { Locale } from '../../../../shared/types'
import { say } from '../desk'
import { Glyph } from '../glyphs'
import { Head } from './parts'

export class Net extends Component<{ locale: Locale; /** A place in the hall has no front page of its own. */ framed?: boolean; children: ReactNode }, { torn: boolean }> {
  override state = { torn: false }
  static getDerivedStateFromError() { return { torn: true } }
  override render() {
    if (!this.state.torn) return this.props.children
    const s = say(this.props.locale), home = () => { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])level=\d+&?/, '$1')); location.reload() }
    return <main className="interstellar fl-page" data-testid="interstellar-torn"><Head title={s('这一页出错了', 'This page ran into an error')} />
      <section className="rp-empty" role="alert"><Glyph name="warning" size={32} /><h2>{s('进度都还在', 'Your progress is safe')}</h2><p>{s('星级、成就和存着的战局不受影响，只是这一页没能显示出来。', 'Stars, honours and saved battles are untouched. Only this page could not be shown.')}</p>
        <div className="df-ways">{this.props.framed ? <button type="button" className="df-go" onClick={() => location.reload()}>{s('重新载入', 'Load it again')}</button> : <button type="button" className="df-go" onClick={home}>{s('回到首页', 'Title page')}</button>}</div></section></main>
  }
}
