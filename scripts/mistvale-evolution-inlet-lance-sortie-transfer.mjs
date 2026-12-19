// Evaluate a locked player on the disjoint Variety stream. The first four
// duels were already under observation. Report them outside the new slice.
// Run both attack variants for factions 1 and 5 regardless of the choice.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as forward} from './mistvale-evolution-inlet-lance-breakwater-forward.mjs'
import {runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {player,plans} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {warm} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {decide,old} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {openings} from './mistvale-evolution-inlet-lance-sortie-open.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sortie-transfer.mjs')].sort())
export const root=join(home,'lance-sortie-transfer',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const limit=1080,excluded=4
export function proposal(model,x){
  const choice=decide(model,x,old)
  const arms=[1,5].includes(x.race)?old:old.filter(a=>Object.values(choice.routes).includes(a))
  return {choice,arms}
}
export function summary(rows){
  const play={},races={}
  let games=0,reused=0,actions=0
  function count(group,a,b,y){
    const s=group[a]??={n:0,wins:0,gain:0,lost:0,timeout:0}
    s.n++;s.wins+=+y.win;s.gain+=+(!b.win&&y.win);s.lost+=+(b.win&&!y.win);s.timeout+=+y.timeout
  }
  for(const {x,choice,arms,results,trials} of rows){
    const b=results.base
    for(const [key,a] of Object.entries(choice.routes))count(play,key,b,results[a])
    for(const a of arms){games++;reused+=+trials[a].borrow;actions+=results[a].actions}
    if([1,5].includes(x.race)){
      const q=races[x.race]??={}
      for(const a of ['base',...old])count(q,a,b,results[a])
    }
  }
  return {maps:rows.length/2,games,reused,actions,play,races}
}
function trial(rt,ref,m,seat,view,arm,d,key,mode,j){
  const verify=mode==='--verify'||mode==='--replay',again=mode==='--replay'
  const src=join(forward,'map-'+m.i)
  // Only borrow from a known immutable prefix. Later progress in either
  // producer cannot change branch ownership on resume.
  const other=j<excluded-1?get(src,'rows')[seat].trials[arm]:null
  const driver=player(plans[arm])
  let item
  if(other){
    const k=digest(get(src,'ticket'))
    item=runOne(rt.M,rt.mask,m,seat,arm,src,k,driver,true,again)
    eq(item.link,other.seal)
  }else item=runOne(rt.M,rt.mask,m,seat,arm,d,key,driver,verify,again)
  const {data}=item.one,off=divergence(ref,data,seat)
  eq(digest(data.trace.slice(0,view.off)),view.prefix)
  assert.ok(off===null||off>=view.off)
  const y=terminal(data,seat)
  if(other)eq(y,other.y)
  return {y,off,link:item.link,borrow:!!other}
}
export async function run(mode,n=limit){
  assert.ok(['--run','--follow','--verify','--replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=limit)
  const verify=mode==='--verify'||mode==='--replay',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const {model,seen,stamp}=warm()
    const p=get(series,'plan').provenance,raw=join(home,'variety',p.variety)
    eq([p.split,get(raw,'plan').split,digest(get(raw,'plan'))],['search','search',p.upstream])
    const plan={revision,limit,excluded,engine:environment(),opponent,stamp,model:digest(model),split:'search',source:p.upstream,
      protocol:'Frozen before any new label. Every eligible duel, both seats. Factions 1 and 5 both sprint variants. No online selection.'}
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan),prior=p.upstream,duels=0
    const stop=()=>!verify&&existsSync(join(root,'STOP')),main=[],early=[]
    for(let j=0;j<n;j++){
      const tag='closed-'+j,index='map-'+(j+1),checkOnly=verify||exists(root,tag)
      while(!exists(raw,index)){
        if(stop())return
        assert.ok(mode==='--follow'&&!checkOnly)
        await wait(25000)
      }
      if(stop())return
      const s=get(raw,index),dir=join(raw,String(s.i)),input=get(dir,'plan'),m=input.map
      eq([input.split,digest(input),s.i,s.j,s.chain,input.chain],['search',s.key,m.i,j,prior,prior])
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      prior=digest(s)
      let receipt=null
      if(m.players===2&&m.config.victory==='leaders'&&m.config.townLimits?.actions){
        validate([m],'search')
        const ref=verified(dir,s.key,m,null,'base'),base=ref.one.data
        rt??=runtime()
        eq(check(rt.M,m,ref.one,null),ref.receipt)
        const views=openings(rt,m,base)
        const tasks=views.map(({x},seat)=>({seat,x,...proposal(model,x)}))
        const ticket={j,duels,chain,prior,i:m.i,terrain:m.terrain,base:ref.link,views,tasks}
        const d=join(root,'map-'+m.i),key=digest(ticket)
        save(d,'ticket',ticket,checkOnly)
        const fs=statfsSync(d)
        assert.ok(checkOnly||fs.bavail*fs.bsize>5*1024**3)
        const rows=[]
        for(const t of tasks){
          const {seat,arms}=t,trials={},results={base:terminal(base,seat)}
          for(const a of arms){
            if(stop())return
            trials[a]=trial(rt,base,m,seat,views[seat],a,d,key,checkOnly&&!verify?'--verify':mode,duels)
            results[a]=trials[a].y
          }
          rows.push({...t,trials,results})
        }
        save(d,'rows',rows,checkOnly)
        receipt={i:m.i,key,rows:digest(rows)}
        ;(duels<excluded?early:main).push(...rows)
        duels++
      }
      const sealed={j,prior,chain,receipt,early:summary(early),main:summary(main)}
      save(root,tag,sealed,checkOnly)
      chain=digest(sealed)
      if(!checkOnly&&receipt)console.log(j,m.i,duels,JSON.stringify(sealed.main))
    }
    if(n===limit)eq(duels,120)
    const end={chain,main:summary(main),early:summary(early)}
    if(n===limit)save(root,'summary',end,verify)
    console.log(JSON.stringify(end))
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2],+(process.argv[3]??limit))
}
