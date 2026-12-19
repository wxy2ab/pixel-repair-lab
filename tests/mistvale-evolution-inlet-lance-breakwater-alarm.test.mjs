import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {join} from 'node:path'
import {build} from 'esbuild'
import {Script} from 'node:vm'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root} from '../scripts/mistvale-evolution-inlet-lance-breakwater-diagnose.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {grid,get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {propose,plans,guard,alarm,player} from '../scripts/mistvale-evolution-inlet-lance-breakwater-alarm.mjs'
const eq=assert.deepEqual
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
test('quiet openings retain their exact native turn',()=>{
  eq(guard,player)
  const M={v4Visible:x=>x},base=()=>({next(){}}),driver=base()
  const t=guard(null)(M,{notify:()=>assert.fail()},()=>driver)
  for(const round of [1,5,6,60,61])assert.equal(t({side:0,round,phase:'playing',units:[]}),driver)
  assert.throws(()=>guard(null,{...plans.escape,steps:7}))
})
async function browser(){
  const out=await build({entryPoints:['scripts/mistvale-evolution-inlet-lance-breakwater-alarm.mjs'],
    platform:'browser',format:'iife',globalName:'alarm',bundle:true,minify:true,write:false,metafile:true})
  eq(Object.values(out.metafile.outputs)[0].imports,[])
  const code=out.outputFiles[0].text
  assert.doesNotMatch(code,/node:|\b(?:require|process|document|traceHash|fetch|replay|winner)\b|Math\.random/)
  return new Script(code+'\n;alarm').runInNewContext({})
}
test('sealed SEARCH observations: indirect alarm, live retreat, interception and blocking',async()=>{
  const web=await browser(),rt=runtime(),{M,mask}=rt
  try{
    const key=get(grid,'batch-205').grid,dir=join(grid,'205',key),plan=get(dir,'plan')
    eq([plan.config.split,digest(plan)],['search',key])
    const rows=get(root,'rows-grid-205')
    eq(digest(rows),get(root,'grid-205').rows)
    for(const [n,name,why] of [[0,'escape','escape'],[2,'escape','early'],[5,'intercept','intercept'],[9,'intercept','wall']]){
      const q=rows[n],{seat:k,i,arm}=q,r=q.turns.at(-1).begin.round
      const j=plan.tasks.findIndex(t=>t.i===i&&t.seat===k)
      const m=plan.maps.find(t=>t.i===i),ref=artifact({dir,plan,grid:key},j,arm).one
      const g=open(m.config)
      try{
        g.s.rng=g.s.rng>>>0
        eq(g.s.rng,ref.data.combat)
        const view=()=>{const v=g.view();v.config.seed=0;return v}
        const active=mask.wrap(v=>({next(){
          const before=digest(v),estimate=alarm(M,v),t=propose(M,v,plans[name])
          eq(digest(v),before)
          if(why==='early'){
            eq(estimate.direct,0)
            eq(propose(M,v,plans.intercept),null)
          }
          eq(t.why,why==='early'?'escape':why)
          eq(t.before,estimate)
          if(!n){
            eq([estimate.direct,estimate.critical,t.after.count],[0,true,0])
            eq(JSON.parse(JSON.stringify(web.propose(M,v,plans[name]))),t)
          }
          if(t.after)assert.ok(t.before.risk>t.after.risk)
          if(why==='intercept')assert.ok(t.kill>.9)
          return t
        }}))
        const off=ref.data.trace.findIndex(([s,round])=>s===k&&r===round)
        assert.ok(off>0)
        for(const [seat,turn,a] of ref.data.trace.slice(0,off)){
          eq([g.side,g.s.round],[seat,turn]);assert.ok(g.act(a))
        }
        const before=digest(g.s),intent=active(view()).next(view())
        eq(digest(g.s),before)
        const events=[],end={kind:'end'}
        const driver=mask.wrap(guard(null,plans[name])(M,{notify:e=>events.push(e)},()=>({next:()=>end})))(view())
        for(let j=0;j<4;j++){
          const a=driver.next(view())
          if(a===end)break
          if(!j)eq(a,intent.action)
          eq([events[j].stage,events[j].action],['alarm',a])
          assert.ok(g.act(a))
          if(g.s.phase!=='playing'||g.side!==k)break
        }
        assert.ok(events.length>0&&events.length<=3)
      }finally{g.dispose()}
    }
  }finally{rt.close()}
})
