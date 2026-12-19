// Same opening, two departure times. Check a common prefix on every
// assigned duel. Never silently drop a mismatch or use a future label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {player,plans} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as transfer} from './mistvale-evolution-inlet-lance-sortie-transfer.mjs'
import {root as forward} from './mistvale-evolution-inlet-lance-breakwater-forward.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {update} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {warm} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {signal,choose,depart} from './mistvale-evolution-inlet-lance-sortie-timing.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sortie-pace.mjs')].sort())
export const root=join(home,'lance-sortie-pace',revision)
export const boundary=378
const exists=(d,t)=>existsSync(join(d,t+'.json'))
const empty=n=>{
  const w=Array(n).fill(0)
  return {w,C:w.map((_,j)=>w.map((_,k)=>j===k?1/(j?5:2):0)),count:0}
}
export function predict(h){
  return {weights:h.w.slice(),margin:.025}
}
export function prelude(data,seat){
  const off=data.trace.findIndex(([k,r])=>k===seat&&r===3)
  assert.ok(off>0,'Missing departure observation')
  return {off,prefix:digest(data.trace.slice(0,off))}
}
function observe({M,mask},m,seat,data){
  const g=open(m.config)
  try{
    eq([m.config.races[seat],g.s.rng=g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],
      [5,data.combat,m.terrain,[]])
    const {off,prefix}=prelude(data,seat)
    for(let j=0;j<off;j++){
      const [k,r,a]=data.trace[j]
      eq([k,r],[g.side,g.s.round])
      assert.ok(g.act(a))
    }
    eq([g.side,g.s.round],[seat,3])
    const v=g.view()
    v.config.seed=0
    const x=mask.wrap(s=>({next:()=>signal(M,s)}))(v).next(v)
    assert.ok(x)
    return {off,prefix,x}
  }finally{g.dispose()}
}
export function label(early,wait){
  // Prefer victory, then fewer timeouts and cheaper wins.
  if(early.win!==wait.win)return +early.win- +wait.win
  if(!early.win)return .12*(+wait.timeout- +early.timeout)
  return .04*Math.sign(wait.rounds-early.rounds)+.04*Math.sign(wait.losses-early.losses)
}
export function result(items){
  const groups={}
  for(const {track,choice,ys} of items){
    const t=groups[track]??={n:0,base:0,arrow:0,column:0,timing:0,changed:0,gain:0,lost:0,any:0,timeout:0}
    const selected=ys[choice]
    for(const a of ['base','arrow','column'])t[a]+=+ys[a].win
    t.n++;t.timing+=+selected.win;t.changed+=+(choice==='column')
    t.gain+=+(!ys.arrow.win&&selected.win);t.lost+=+(ys.arrow.win&&!selected.win)
    t.any+=+(ys.arrow.win||ys.column.win);t.timeout+=+selected.timeout
  }
  return groups
}
export async function run(mode,n=1080){
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isInteger(n)&&n>=0&&n<=1080)
  const verify=mode==='verify'||mode==='replay',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const p=get(panel,'plan'),end=get(panel,'summary'),all=get(panel,'rows')
    const future=get(transfer,'plan'),src=get(series,'plan').provenance,raw=join(home,'variety',src.variety)
    const {model,stamp}=warm()
    eq([digest(p),digest(all),p.split,future.split,digest(model),future.stamp,future.source],
      [end.key,end.rows,'search','search',future.model,stamp,digest(get(raw,'plan'))])
    const plan={revision,boundary,split:'search',prior:digest(end),source:digest(future),
      protocol:'Only the locked R1 Arrow cohort. R3 decisions before the first own R3 order. Future starts at raw index 378. No filtering on matching prefixes.'}
    save(root,'plan',plan,verify)
    console.log(root)
    rt=runtime()
    let state,chain=digest(plan),prior=digest(future)
    const rows=[],seen=new Set()
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    function add(m,k,track,base,load){
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const a=load('arrow'),obs=observe(rt,m,k,a.data)
      state??=empty(obs.x.length)
      const next=predict(state),choice=choose(next,obs.x),i=rows.length
      const t={chain,track,i:m.i,k,terrain:m.terrain,obs,model:digest(next),choice}
      save(root,'commit-'+i,t,verify)
      const b=load('column')
      eq(prelude(b.data,k),{off:obs.off,prefix:obs.prefix})
      eq([b.data.terrain,b.data.combat,b.data.repairs],[m.terrain,a.data.combat,[]])
      const ys={base,arrow:terminal(a.data,k),column:terminal(b.data,k)}
      eq([ys.arrow,ys.column],[a.y,b.y])
      if(mode==='replay'&&track!=='warm'){
        const one=game(rt.M,rt.mask,m,k,depart(name=>player(plans[name]),next))
        eq(terminal(one.data,k),ys[choice])
        eq(one.data.repairs,[])
      }
      update(state,obs.x,label(ys.column,ys.arrow),1)
      const item={i:m.i,k,track,chain,commit:digest(t),choice,ys,links:[a.link,b.link],after:digest(state)}
      save(root,'closed-'+i,item,verify)
      chain=digest(item)
      rows.push(item)
    }
    for(const m of p.maps){
      if(stop())return
      const k=m.config.races.indexOf(5)
      if(k<0)continue
      const r=all.find(t=>t.i===m.i&&t.seat===k)
      add(m,k,'warm',r.b,a=>{
        const {one,link}=verified(join(panel,String(m.i)),end.key,m,k,a)
        eq(r.trials[a].seal,link)
        return {data:one.data,y:r.trials[a].y,link}
      })
    }
    eq(rows.length,26)
    function seal(j){
      const q={j,prior,chain,model:predict(state),summary:result(rows)}
      save(root,'through-'+j,q,verify)
      console.log(j,JSON.stringify(q.summary))
    }
    seal(0)
    for(let j=0;j<n;j++){
      if(stop())return
      const key='closed-'+j
      while(!exists(transfer,key)){
        if(stop())return
        assert.ok(mode==='follow'&&!verify)
        await wait(30000)
      }
      const s=get(transfer,key)
      eq([s.j,s.chain],[j,prior])
      prior=digest(s)
      if(s.receipt){
        const {i}=s.receipt,d=join(transfer,'map-'+i),ticket=get(d,'ticket'),ts=get(d,'rows')
        const input=get(join(raw,String(i)),'plan'),m=input.map
        eq([digest(ticket),digest(ts),input.split,ticket.terrain,ticket.i,ticket.j],
          [s.receipt.key,s.receipt.rows,'search',m.terrain,i,j])
        const k=m.config.races.indexOf(5)
        eq(ts.filter(t=>t.choice.routes.auto==='arrow').map(t=>t.seat),k<0?[]:[k])
        if(k>=0){
          const t=ts[k]
          const track=ticket.duels<future.excluded?'pilot':j<boundary?'historical':'future'
          add(m,k,track,t.results.base,a=>{
            const dir=t.trials[a].borrow?join(forward,'map-'+i):d
            const {one,link}=verified(dir,digest(get(dir,'ticket')),m,k,a)
            eq(link,t.trials[a].link)
            return {data:one.data,link,y:t.results[a]}
          })
        }
      }
      if((j+1)%36===0||j+1===boundary||j+1===n)seal(j+1)
    }
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),+(process.argv[3]??1080))
}
