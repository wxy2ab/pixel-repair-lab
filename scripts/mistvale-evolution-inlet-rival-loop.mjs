// Use only the public observation in the ticket to commit each decision.
// The label archive is opened afterward, even when rebuilding old results.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {join} from 'node:path'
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
import {root as original} from './mistvale-evolution-inlet-refuge-all.mjs'
import {root as self} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as panel,plan as upstream,eligible,stage,armFor} from './mistvale-evolution-inlet-rival-panel.mjs'
import {load} from './mistvale-evolution-inlet-rival-fit.mjs'
import {prepare,predictPage,evaluate,summary} from './mistvale-evolution-inlet-rival-policy.mjs'
import {controller} from './mistvale-evolution-inlet-rival-route.mjs'

const revision=version([...sources('mistvale-evolution-inlet-rival-loop.mjs')].sort())
export const root=join(home,'rival-loop',revision)
const eq=assert.deepEqual
function audit(m,j,dir,key,page){
  // Open all trajectories, including original rank zero from Refuge.
  const old=join(original,'map-'+j),oldKey=digest(get(old,'ticket'))
  eq(oldKey,get(original,'closed-'+j).link)
  const d=join(self,'map-'+j),ref=verified(d,get(self,'closed-'+j).ticket,m,null,'base').one.data
  eq([ref.hash,ref.terrain],[page.hash,m.terrain])
  let total=0
  for(const {seat,offset,ys,base,links,choices} of page.rows){
    eq(terminal(ref,seat),base)
    eq([ys.length,links.length],[choices.length,choices.length])
    eq(ref.trace[offset].slice(0,2),[seat,4])
    for(const [rank,y] of ys.entries()){
      const arm=armFor(m.players)+(rank?'-rank'+rank:'')
      const q=verified(rank?dir:old,rank?key:oldKey,m,seat,arm)
      const {data,orders}=q.one,first=orders[seat][0]
      eq([q.link,q.receipt.repairs,data.repairs,data.combat,data.terrain,terminal(data,seat)],
        [links[rank],0,[],ref.combat,m.terrain,y])
      if(first){
        eq(first.focus,choices[rank].side)
        assert.ok(first.offset>=offset)
        eq(data.trace.slice(0,first.offset),ref.trace.slice(0,first.offset))
        for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      }else eq(data,ref)
      total+=y.actions
    }
  }
  return total
}
export async function run(mode,n=360){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>=1&&n<=360)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const fitted=load(),seen=new Set(fitted.maps.map(t=>t.terrain))
    eq(get(panel,'plan'),upstream)
    const plan={revision,source:digest(upstream),fit:fitted.chain,split:'search',limit:360,forward:108,
      rule:'Freeze choices on public R4 frames. Learn live policy and offline search order from previous whole maps only. Compare played directions at identical prefixes. All stages are SEARCH.'}
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const ready=async(file)=>{
      while(!existsSync(file)){
        if(stop())return false
        if(mode!=='follow')throw Error('Input is not yet sealed: '+file)
        await wait(12500)
      }
      return !stop()
    }
    const M=native(),history=[],future=[]
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan),parent=plan.source,prev=initial(),actions=0,games=0
    for(let j=0;j<n;j++){
      const file='closed-'+j,dir=join(panel,'map-'+j),out=join(root,'map-'+j)
      const closed=existsSync(join(root,file+'.json'))
      if(verify)assert.ok(closed)
      if(!await ready(join(self,file+'.json')))return
      const {m,source}=stage(j,prev),active=eligible(m)
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      let job=null,key=null,result=null,picks=null,panelKey=null
      const traced=[]
      if(active){
        const model=prepare(history,m.players,fitted.model)
        if(!await ready(join(dir,'ticket.json')))return
        const ticket=get(dir,'ticket')
        eq([ticket.j,ticket.chain,ticket.source,ticket.m],[j,parent,source,m])
        panelKey=digest(ticket)
        const frames=ticket.view.rows.map(({seat,choices})=>({seat,choices}))
        picks=predictPage(model,m.players,frames)
        job={j,chain,source,maps:history.length,terrain:m.terrain,input:digest(frames),model,picks}
        key=digest(job)
        save(out,'ticket',job,closed||verify)
        if(j>=plan.forward||j===4||j===11){
          for(const {seat,...pick} of picks){
            if(stop())return
            if(!verify){
              const fs=statfsSync(root)
              assert.ok(fs.bavail*fs.bsize>=5*1024**3)
            }
            const q=runOne(M,mask,m,seat,'rival',out,key,controller(model),closed||verify,mode==='replay')
            const {data,observations}=q.one
            eq([data.terrain,q.receipt.repairs,observations.map(t=>t.value)],[m.terrain,0,[pick]])
            traced.push({seat,link:q.link,y:terminal(data,seat)})
          }
        }
      }
      if(!await ready(join(panel,file+'.json')))return
      const seal=get(panel,file),{page}=seal
      eq([seal.j,seal.chain,seal.source,seal.key,!!page],[j,parent,source,panelKey,active])
      if(active){
        const {view}=get(dir,'ticket')
        eq([page.i,page.n,page.terrain],[m.i,m.players,m.terrain])
        eq({...page,rows:page.rows.map(({ys,base,links,...r})=>r)},view)
        actions+=audit(m,j,dir,panelKey,page)
        games+=page.rows.reduce((s,t)=>s+t.ys.length,0)
        for(const [i,r] of traced.entries())eq(r.y,page.rows[i].ys[picks[i].rank])
        result=evaluate(page,picks)
        history.push({page,result})
        if(j>=plan.forward)future.push({page,result})
      }
      parent=digest(seal);prev=source
      const report={j,chain,parent,key,result,traced,actions,games,all:summary(history),forward:summary(future)}
      save(root,file,report,closed||verify)
      chain=digest(report)
      if(result)console.log('checked',j,history.length,games,actions,job.model.live,job.model.search,report.all.scores.live.wins)
    }
    if(n===plan.limit)save(root,'summary',{chain,models:[3,4].map(t=>prepare(history,t,fitted.model)),
      all:summary(history),forward:summary(future)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
