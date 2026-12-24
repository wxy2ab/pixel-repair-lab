import { useEffect, useRef, useState } from 'react'
import { canCast, costOf, nameOf, type Wish } from '../../src/web/minigames/firefly-glen/glen'
import { MIRACLE_WORDS } from '../../src/web/minigames/firefly-glen/words'
import { Icon } from '../../src/web/minigames/firefly-glen/icons'
import { missing } from '../../src/web/minigames/firefly-glen/view/marks'
import type { WindowTools } from '../../src/web/minigames/firefly-glen/notebook'
import { notebook } from './stamps'

/** Each shortcut still crosses the same minute boundaries and pays the same price. */
export function Guide({ tools: w }: { tools: WindowTools }) {
  const { desk, stage } = w, { g, locale: l } = desk, zh = l === 'zh'
  const [skipped, set] = useState(!!notebook(g).skip)
  const run = useRef<() => void>(()=>{}), first = useRef(0), touched = useRef<number | null>(null)
  const grants = g.tally.grant || 0, gathered = g.tally.gather || 0
  const wish = g.wishes.find(q=>q.open && missing(q).length), kind = wish && missing(wish)[0]
  const kite = wish?.def === 'kite'
  useEffect(() => {
    if (!stage || skipped || g.won || w.watch || w.tab || w.card || w.aiming) return
    if (kite && first.current !== wish.id) {
      first.current = wish.id
      stage.look({x:wish.x + .8,z:wish.z,y:stage.heightAt(wish.x,wish.z)+3.2},{d:stage.size.h<480 ? 30 : 23,tilt:23})
    }
  },[wish?.id,skipped,w.watch,w.tab,w.card,w.aiming,stage])
  useEffect(() => {
    const act = (e: KeyboardEvent) => { if (!e.repeat && !e.altKey && !e.ctrlKey && e.key.toLowerCase() === 'f' && !document.querySelector('dialog[open]')) run.current() }
    window.addEventListener('keydown',act)
    return ()=>window.removeEventListener('keydown',act)
  },[])
  run.current = ()=>{}
  if (skipped || !stage || g.won || w.watch || w.tab || w.card || w.aiming) return null
  const send = (q: Wish) => {
    if (!kind) return
    desk.cast(kind, { x:q.x, z:q.z, who:q.who, other:q.other || undefined })
    if (kite && !g.wishes.some(x => x.id === q.id)) {
      stage.look({ x:q.x+.8,z:q.z,y:stage.heightAt(q.x,q.z)+3.2 },{ d:22, tilt:23 })
    }
  }
  let text: string, button: string, action: () => void
  if (grants < 2 && wish && kind && canCast(g,kind)) {
    const who = g.folk.find(f=>f.id===wish.who)
    const name = who ? nameOf(who,l) : ''
    text = kite ? (zh ? name+'的风筝还差一阵风。向右划，或轻点。' : 'Swipe right or tap to lift the kite for '+name+'.')
      : zh ? name+'也有个心愿。' : name+' has a wish, too.'
    button = MIRACLE_WORDS[kind].name[l] + '  ·  ' + costOf(g,kind)
    action = ()=>send(wish)
  } else if (g.flies.length && (gathered < 10 || g.glow + g.fed < 20)) {
    text = zh ? '划过草地上的光点。已收集 '+gathered+' / 10' : 'Sweep the glowing dots. '+gathered+' / 10'
    button = zh ? '帮我采光' : 'Gather for me'; action = w.sweep
  } else if (grants < 2 && g.glow >= 3 && !wish) {
    text = grants ? (zh ? '还有谁在等你呢？' : 'Who else is waiting?') : (zh ? '风起的时候，大家都会抬头。' : 'Everyone looks up when the wind rises.')
    button = zh ? '去看心愿' : 'Find a wish'; action = ()=>w.jump('wish')
  } else if (gathered < 10 || g.level < 2 && g.glow + g.fed < 20 || grants < 2) {
    text = zh ? '入夜后，萤火虫就会从小屋飞出来。' : 'Fireflies leave the cottages after dusk.'
    button = zh ? '等到夜里' : 'Wait for night'; action = ()=>w.jump('night')
  } else if (g.level < 2) {
    text = zh ? '把光送给大树，看看谁家的窗亮了。' : 'Light the tree and watch the windows.'
    button = zh ? '献上光' : 'Give light'
    action = ()=>{ stage.admire(); desk.offer() }
  } else return null
  run.current = () => { action(); w.save() }
  return <div className="wind-guide" data-edge="bottom" onPointerDown={e=>{ if (kite && e.isPrimary && !(e.target as HTMLElement).closest('button')) { touched.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) } }}
    onPointerUp={e=>{ if (kite && touched.current !== null && e.clientX - touched.current > 38) run.current(); touched.current = null }}
    onPointerCancel={()=>{touched.current=null}}>
    <span>{kite && <Icon name="breeze"/>}{text}</span>
    <button className="wind-go" onClick={()=>run.current()}>{button} <kbd>F</kbd></button>
    <button className="wind-skip" onClick={()=>{notebook(g).skip=true;set(true);w.save();stage.home()}}>{zh?'跳过引导':'Skip guide'}</button>
  </div>
}
