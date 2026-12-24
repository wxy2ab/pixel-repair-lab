import { Badge, Person, Send, Sheet, words, type Desk } from './panels'
import { nameOf, costOf, opens } from './glen'
import { CHART, CORNERS, cornerById, cornerText } from './cornerStories'
import { proposer } from './corners'
import { dreamById } from './dreams'
import { Icon } from './icons'
import { dateOf, Names } from './Keepsakes'
import { storyById } from './tales'
import { LANDMARKS, LAND_NAMES, LANDS } from './world'
import { MIRACLE_WORDS, UI } from './words'
import { SkyMap } from './WishStroke'

export function CornerBook({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, zh = locale === 'zh', say = words(locale)
  const records = g.corners, c = cornerById.get(id), p = records?.places?.[id]
  if (!records) return null
  const index = zh ? '街角故事' : 'Corner stories', sky = say(dreamById.get('starmap')!.name)
  const go = (to: string) => desk.open({ kind: 'corner', id: to })
  const back = <button type="button" className="fg-soft" onClick={() => go('')}><Icon name="back" size={18} />{index}</button>
  const look = (at: { x: number; z: number }) => <button type="button" className="fg-soft" onClick={() => desk.focusCorner?.(at)}>
    <Icon name="watch" size={18} />{zh ? '凑近看' : 'Look closer'}</button>
  const chart = records.chart
  if (id === 'chart' && chart) return <Sheet key={id} kind="corner" title={sky} desk={desk} lead={<Badge name="star" />} sub={dateOf(chart, locale)}>
    <SkyMap />
    <p className="fg-say">{say(dreamById.get('starmap')!.steps[2].done, { a: nameOf(chart, locale) })}</p>
    <Names desk={desk} stamps={[chart]} />
    <div className="fg-row">{back}{look(CHART)}</div>
  </Sheet>
  if (!c || !opens(g, c.land)) return <Sheet key="index" kind="corner" title={index} desk={desk} lead={<Badge name="book" />}
    sub={zh ? '慢慢来。哪天想起了，就来看看。' : 'Drop by when you feel like it.'}>
    {(chart || records.bench || records.sunring) && <div className="fg-row">
      {chart && <button type="button" className="fg-soft" onClick={() => { go('chart'); desk.focusCorner?.(CHART) }}><Icon name="star" size={16} />{sky}</button>}
      {(['bench','sunring'] as const).map(mark => records[mark] && g.marks.includes(mark) &&
        <button key={mark} type="button" className="fg-soft" onClick={() => { desk.open({ kind: 'mark', id: mark }); desk.focusCorner?.(LANDMARKS[mark]) }}>
          <Icon name="heart" size={16} />{say(storyById.get(mark)!.name)}</button>)}
    </div>}
    {LANDS.map(land => <section key={land} className="fg-choices">
      <h4>{say(LAND_NAMES[land])}</h4>
      {!opens(g, land) ? <p className="fg-quiet">{zh ? '等路通了再去听听。' : 'Come and listen when the way opens.'}</p> :
        CORNERS.filter(s => s.land === land).map(s => {
          const t = records.places?.[s.id]
          const hint = t?.mended ? zh ? '后来有人接了手' : 'Passed down'
            : t?.echo ? zh ? '有了后来的故事' : 'A new memory'
            : t?.built ? nameOf(t.built, locale) + ' · ' + dateOf(t.built, locale)
            : t?.ready ? zh ? '居民正准备动手' : 'Waiting for a helping hand'
            : t ? say(MIRACLE_WORDS[s[t.side].need].name) : nameOf(proposer(g, s), locale)
          return <button type="button" className="fg-deal" key={s.id} onClick={() => { go(s.id); desk.focusCorner?.(s) }}>
            <Icon name={t?.built ? 'heart' : t?.ready ? 'crafts' : t ? s[t.side].need : 'promise'} size={22} />
            <span><b>{say(s.name)}</b><small>{hint}</small></span><Icon name="next" size={16} />
          </button>
        })}
    </section>)}
  </Sheet>
  const owner = p?.requested ?? proposer(g, c), selected = p && c[p.side]
  const maker = g.folk.find(f => f.corner === id || f.next?.corner === id)
  return <Sheet key={id} kind="corner" desk={desk} title={say(c.name)} sub={say(LAND_NAMES[c.land])} lead={<Badge name={selected?.need ?? 'promise'} />}>
    <p className="fg-say">{say(c.question, { a: nameOf(owner, locale) })}</p>
    {!p || !selected ? <>
      {(['a','b'] as const).map(side => {
        const option = c[side], need = option.need
        return <button type="button" className="fg-deal" key={side} onClick={() => desk.ask({ type: 'corner', id, side })}>
          <Icon name={need} size={22} /><span><b>{say(option.action)}</b><small>{say(MIRACLE_WORDS[need].name)}</small></span>
          <em className="fg-cost"><span><Icon name="glow" size={16} />{costOf(g, need)}</span></em>
        </button>
      })}
      <p className="fg-quiet">{zh ? '施下奇迹之前，随时能换主意。' : 'You can change your mind until you send the miracle.'}</p>
    </> : <>
      <h4>{say(selected.action)}</h4>
      {!p.ready ? <>
        <Send desk={desk} kind={selected.need} onSend={() => desk.cast(selected.need, { x: c.x, z: c.z })} />
        <button type="button" className="fg-soft" onClick={() => desk.ask({ type: 'corner', id, side: '' })}>{zh ? '换个主意' : 'Choose again'}</button>
      </> : !p.built ? <p role="status" className="fg-quiet">{zh ? '材料备齐了。等街坊得了空，就会来这里搭把手。' : 'Everything is ready. A neighbour will come by as soon as they are free.'}</p> :
        <><ol className="fg-notes">
          <li><small>{dateOf(p.built, locale)}</small>{say(selected.result, { a: nameOf(p.built, locale) })}</li>
          {p.echo && <li><small>{dateOf(p.echo, locale)}</small>{say(c.echo, { a: nameOf(p.echo, locale) })}</li>}
          {p.mended && <li><small>{dateOf(p.mended, locale)}</small>{say(cornerText(id, 'child')!, { a: nameOf(p.mended, locale), b: nameOf(p.built, locale) })}</li>}
        </ol>
        <Names desk={desk} stamps={[p.requested, p.built, ...p.echo ? [p.echo] : [], ...p.mended ? [p.mended] : []]} /></>}
      {maker && <Person desk={desk} f={maker} note={say(UI.follow)} onOpen={() => desk.follow(maker.id)} />}
    </>}
    <div className="fg-row">{back}{look(c)}</div>
  </Sheet>
}
