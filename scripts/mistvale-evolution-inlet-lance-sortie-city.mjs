// Check every assigned historical town game with a project. Observe
// the real public prefix. If the new player would change a single order,
// run a full replacement from the original seed before counting anything.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {player,plans} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {finish} from './mistvale-evolution-inlet-lance-sortie-finish.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sortie-city.mjs')].sort())
export const root=join(home,'lance-sortie-city',revision)
const studied=new Set([7194,6939,7056])
const arms=['base','arrow','column']
export function intercept(rt,m,seat,ref){
  const g=open(m.config),{M,mask}=rt
  try{
    eq([g.s.rng=g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),ref.repairs],[ref.combat,m.terrain,[]])
    let driver,round,command,signal,first=null
    const parent=()=>()=>({next:()=>command})
    const start=mask.wrap(finish(parent)(M,{notify:e=>{signal=e}}))
    for(const [off,[k,r,a]] of ref.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      if(k===seat){
        const v=g.view()
        v.config.seed=0
        if(r!==round){driver=start(v);round=r}
        command=a;signal=null
        const test=driver.next(v)
        if(signal){
          eq(signal.action,test)
          first??=off
          // A post-decision invariant. Never provide outAt to the player.
          const removed=g.result().outAt[1-seat]
          assert.ok(removed!==null&&removed<=r,'Attempt before elimination')
          if(digest(test)!==digest(a))return {first,off,round:r,test}
        }else eq(test,a)
      }
      assert.ok(g.act(a))
    }
    eq(g.result(),ref.result)
    return {first,off:null}
  }finally{g.dispose()}
}
function sample(rt,dir,key,m,t,arm,base,origin,mode){
  const {seat}=t
  let ref=base,link=t.link
  if(arm!=='base'){
    const item=verified(join(panel,String(m.i)),origin,m,seat,arm)
    ref=item.one.data;link=item.link
    eq([item.receipt.repairs,link],[0,t.trials[arm].seal])
  }
  const b=terminal(ref,seat)
  eq(b,arm==='base'?t.b:t.trials[arm].y)
  const s=intercept(rt,m,seat,ref)
  const prior={i:m.i,arm,seat,link,b,s}
  if(s.off===null)return {...prior,y:b}
  const driver=finish(arm==='base'?((M,ctx,base)=>base):player(plans[arm]))
  const item=runOne(rt.M,rt.mask,m,seat,arm,dir,key,driver,mode!=='run',mode==='replay')
  const d=item.one.data
  eq([divergence(ref,d,seat),d.trace[s.off],d.result.outAt],[s.off,[seat,s.round,s.test],ref.result.outAt])
  eq(item.one.orders[seat].find(e=>e.stage==='command/sortie-finish').offset,s.first)
  return {...prior,replacement:item.link,y:terminal(d,seat)}
}
export function stats(rows){
  const count=xs=>{
    const s={n:xs.length,triggered:0,changed:0,before:0,after:0,saved:0,lost:0,slower:0}
    for(const {s:t,b,y} of xs){
      s.triggered+=+(t.first!==null);s.changed+=+(t.off!==null)
      s.before+=+b.win;s.after+=+y.win;s.saved+=+(!b.win&&y.win);s.lost+=+(b.win&&!y.win)
      s.slower+=+(b.win&&y.win&&b.rounds<y.rounds)
    }
    return s
  }
  const held=rows.filter(r=>!studied.has(r.i))
  return {maps:new Set(rows.map(t=>t.i)).size,all:count(rows),other:count(held),
    byArm:Object.fromEntries(arms.map(a=>[a,count(held.filter(t=>t.arm===a))]))}
}
export function run(mode,n=32){
  assert.ok(['run','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=32)
  const verify=mode!=='run',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const p=get(panel,'plan'),q=get(panel,'summary'),all=get(panel,'rows')
    eq([digest(p),digest(all),p.split,p.opponent,p.engine],[q.key,q.rows,'search',opponent,environment()])
    const maps=p.maps.filter(m=>['trade','beacon','either'].includes(m.config.project))
    validate(maps,'search')
    eq(maps.length,32)
    const plan={revision,split:'search',history:digest(q),maps,arms,excluded:[...studied]}
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan)
    const rows=[]
    rt=runtime()
    for(const [j,m] of maps.slice(0,n).entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const tag='closed-'+j,check=verify||existsSync(join(root,tag+'.json')),d=join(root,'map-'+m.i)
      const ticket={j,i:m.i,chain},key=digest(ticket)
      save(d,'ticket',ticket,check)
      const pair=all.filter(t=>t.i===m.i),batch=[]
      eq(pair.map(t=>t.seat),m.seats)
      for(const t of pair){
        const src=context(m.i,t.seat)
        eq([src.map,src.link],[m,t.link])
        for(const a of arms){
          const r=sample(rt,d,key,m,t,a,src.base,q.key,check&&!verify?'verify':mode)
          save(d,a+'-'+t.seat,r,check)
          batch.push(r)
        }
      }
      rows.push(...batch)
      const s={ticket,batch:digest(batch),summary:stats(rows)}
      save(root,tag,s,check)
      chain=digest(s)
      if(!check)console.log(j,m.i,JSON.stringify(s.summary))
    }
    const end={chain,summary:stats(rows)}
    if(n===maps.length)save(root,'summary',end,verify)
    console.log(JSON.stringify(end))
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2]?.slice(2),+(process.argv[3]??32))
}
