// Full paired SEARCH interventions. Freeze both search order and live choice
// before opening current labels. Compare regrouping from identical R6 states.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as retry} from './mistvale-evolution-inlet-refuge-retry.mjs'
import {root as pilot} from './mistvale-evolution-inlet-rival-hunt.mjs'
import {root as panel,plan as upstream,stage,eligible} from './mistvale-evolution-inlet-rival-panel.mjs'
import {root as audit} from './mistvale-evolution-inlet-rival-loop.mjs'
import {policy,schedule,stats,aggregate} from './mistvale-evolution-inlet-rival-arms.mjs'

const revision=version([...sources('mistvale-evolution-inlet-rival-factor.mjs')].sort())
export const root=join(home,'rival-factor',revision)
const eq=assert.deepEqual
const prior=(data,seat,round)=>{
  const i=data.trace.findIndex(([k,r])=>k===seat&&r>=round)
  return i<0?data.trace:data.trace.slice(0,i)
}
function archived(d,j,m,k,a){
  const dir=join(d,'map-'+j),t=get(dir,'ticket'),key=digest(t)
  const s=get(d,'closed-'+(d===retry?t.k:j))
  eq([s.key,s.j,t.m],[key,j,m])
  return verified(dir,key,m,k,a)
}
export async function run(mode,n=360){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=360)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    eq(get(panel,'plan'),upstream)
    const plan={revision,split:'search',source:digest(upstream),pilot:basename(pilot),forward:108,limit:360,
      rule:'Compare original R4 vs no deployment, R5 v5 vs wing3, R6 rally vs hunt0, hunt0 vs focus. Entire future rotations play with one changed seat. Other seats always V13.12.'}
    save(root,'plan',plan,verify)
    const M=native(),history=[],future=[]
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan),parent=plan.source,prev=initial(),count=0
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      const file='closed-'+j,d=join(root,'map-'+j),closed=existsSync(join(root,file+'.json'))
      if(verify)assert.ok(closed)
      while(!existsSync(join(audit,file+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Need audit '+j)
        await wait(20000)
      }
      if(stop())return
      const {m,source}=stage(j,prev),active=eligible(m)
      let key=null,decision=null,result=null
      if(active){
        decision=schedule(history,m.players)
        const job={j,m,chain,source,decision}
        save(d,'ticket',job,closed||verify)
        key=digest(job)
      }
      const state=get(panel,file),{page}=state
      eq([state.j,state.chain,state.source,!!page],[j,parent,source,active])
      parent=digest(state)
      eq(get(audit,file).parent,parent)
      if(active){
        eq([page.i,page.terrain,page.rows.map(t=>t.seat)],[m.i,m.terrain,m.seats])
        const dataPath=join(origin,'map-'+j),ref=verified(dataPath,get(origin,file).ticket,m,null,'base').one.data
        const rows=[]
        for(const seat of m.seats){
          const t=page.rows[seat],z={seat,base:t.base,column:t.ys[0],links:{column:t.links[0]}}
          eq(z.base,terminal(ref,seat))
          const frames={}
          for(const name of [...decision.queue,'v5']){
            if(stop())return
            if(!verify){
              const fs=statfsSync(root)
              assert.ok(fs.bavail*fs.bsize>=5*1024**3)
            }
            const q=name==='v5'?archived(retry,j,m,seat,name):
              name==='hunt0'&&j<91?archived(pilot,j,m,seat,name):
              runOne(M,mask,m,seat,name,d,key,policy(name,m.players),closed||verify,mode==='replay')
            const {data,orders}=q.one
            eq([q.receipt.repairs,data.repairs,data.terrain,data.combat],[0,[],m.terrain,ref.combat])
            eq(prior(data,seat,5),prior(ref,seat,5))
            for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
            frames[name]=prior(data,seat,6)
            z[name]=terminal(data,seat);z.links[name]=q.link
          }
          eq(frames.v5,frames.rally)
          eq(frames.wing3,frames.hunt0)
          eq(frames.hunt0,frames.focus)
          rows.push(z);count++
          if(!closed)console.log('seat',j,seat,...['column','wait','v5','wing3','rally','hunt0','focus'].map(k=>+z[k].win))
        }
        result=stats(m.players,rows,decision)
        history.push(result)
        if(j>=plan.forward)future.push(result)
      }
      const by=rows=>[3,4].map(n=>aggregate(rows.filter(t=>t.n===n)))
      const report={j,chain,parent,key,decision,count,result,all:by(history),forward:by(future)}
      save(root,file,report,closed||verify)
      chain=digest(report);prev=source
      if(active)console.log('closed',j,count,decision.live,JSON.stringify(result.wins))
    }
    if(n===plan.limit)save(root,'summary',{chain,count,models:[3,4].map(n=>schedule(history,n))},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
