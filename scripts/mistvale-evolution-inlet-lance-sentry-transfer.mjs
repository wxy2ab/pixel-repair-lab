// Frozen R6 player, all eligible Variety duels. Older boards are not
// confused with the future stream, even on a restart.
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
import {runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as study} from './mistvale-evolution-inlet-lance-sentry-study.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {player,step} from './mistvale-evolution-inlet-lance-sentry-policy.mjs'
import {observe} from './mistvale-evolution-inlet-lance-sentry-panel.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sentry-transfer.mjs')].sort())
export const root=join(home,'lance-sentry-transfer',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const limit=1080,boundary=383
export function summary(rows){
  const count=f=>rows.filter(f).length
  return {maps:rows.length/2,base:count(t=>t.b.win),wins:count(t=>t.y.win),saved:count(t=>!t.b.win&&t.y.win),
    lost:count(t=>t.b.win&&!t.y.win),timeout:count(t=>t.y.timeout),wasTimeout:count(t=>t.b.timeout),
    games:count(t=>!!t.link),changed:count(t=>t.off!==null),second:count(t=>t.seat===1&&t.y.win),
    wasSecond:count(t=>t.seat===1&&t.b.win)}
}
export async function run(mode,n=limit){
  assert.ok(['--run','--follow','--verify','--replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=limit)
  const verify=mode==='--verify'||mode==='--replay',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const model=get(study,'player'),report=get(study,'summary'),stamp=digest(report)
    eq([digest(model),model.maps,model.route,get(study,'plan').split],[report.policy,84,'wait','search'])
    const seen=new Set(get(panel,'plan').maps.map(m=>m.terrain))
    eq(seen.size,84)
    const p=get(series,'plan').provenance,raw=join(home,'variety',p.variety)
    eq([p.split,get(raw,'plan').split,digest(get(raw,'plan'))],['search','search',p.upstream])
    const plan={revision,limit,boundary,engine:environment(),opponent,stamp,model:digest(model),split:'search',source:p.upstream,
      protocol:'Already sealed 0..382 reported separately. Frozen R6 both seats, unchanged positions reuse complete base, native game for every selected intervention.'}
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
        const views=observe(rt,m,base,6).map(v=>v[6]??null)
        const tasks=views.map((v,seat)=>({seat,arm:step(model,v?.f)}))
        const ticket={j,duels,chain,prior,i:m.i,terrain:m.terrain,base:ref.link,views,tasks}
        const d=join(root,'map-'+m.i),key=digest(ticket)
        save(d,'ticket',ticket,checkOnly)
        const fs=statfsSync(d)
        assert.ok(checkOnly||fs.bavail*fs.bsize>5*1024**3)
        const rows=[]
        for(const {seat,arm} of tasks){
          if(stop())return
          const b=terminal(base,seat)
          let y=b,link=null,off=null
          if(arm!=='base'){
            const view=views[seat],driver=player(model)
            const item=runOne(rt.M,rt.mask,m,seat,arm,d,key,driver,checkOnly,mode==='--replay')
            const {data}=item.one
            link=item.link
            off=divergence(base,data,seat)
            eq(digest(data.trace.slice(0,view.off)),view.prefix)
            assert.ok(off===null||off>=view.off)
            y=terminal(data,seat)
          }
          rows.push({seat,arm,b,y,link,off})
        }
        save(d,'rows',rows,checkOnly)
        receipt={i:m.i,key,rows:digest(rows)}
        ;(j<boundary?early:main).push(...rows)
        duels++
      }
      const sealed={j,prior,chain,receipt,early:summary(early),main:summary(main)}
      save(root,tag,sealed,checkOnly)
      chain=digest(sealed)
      if(!checkOnly&&receipt)console.log(j,m.i,duels,JSON.stringify(j<boundary?sealed.early:sealed.main))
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
