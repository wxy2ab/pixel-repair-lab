// Four specific pilot seats without a win in ten old routes and the
// opposite seats as controls. Outcome-selected SEARCH diagnostics only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {setup,root as revisit} from './mistvale-evolution-inlet-crown-revisit.mjs'
import {escort,modes} from './mistvale-evolution-inlet-crown-escort.mjs'

const eq=assert.deepEqual,revision=version([...sources('mistvale-evolution-inlet-crown-escort-trial.mjs')])
export const root=join(home,'crown-escort-trial',revision)
export function panel(){
  const {jobs,key}=setup()
  eq(digest(get(revisit,'plan')),key)
  const fail=jobs.filter(t=>!t.spec.start.y.win).sort((a,b)=>a.spec.start.y.rounds-b.spec.start.y.rounds)
  eq(fail.map(t=>t.map.i),[7296,7254,7341,7236])
  const work=[]
  for(const opening of ['base','guild','caravan','foundry','line']){
    for(const job of fail)for(const mode of (opening==='base'?modes:['escort'])){
      work.push({job,opening,mode,control:false})
    }
    if(opening==='base')for(const t of fail)for(const mode of modes){
      const job=jobs.find(j=>j.map.i===t.map.i&&j.spec.seat!==t.spec.seat)
      work.push({job,opening,mode,control:true})
    }
  }
  const plan={revision,split:'search',key,selection:'Four known failures and four opposite seats. Test all three defenses on base, then early escort on four other openings for the failures.',
    cases:work.map(({job,opening,mode,control})=>({i:job.map.i,seat:job.spec.seat,opening,mode,control}))}
  return {work,plan,key:digest(plan)}
}
export function run(n,verify){
  const {work,plan,key}=panel(),rows=[]
  assert.ok(Number.isInteger(n)&&n>=1&&n<=work.length)
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(let k=0;k<n;k++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const {job,opening,mode}=work[k],{spec,group,j,map}=job,{seat,i}=spec
      const ref=artifact(group,j,opening),origin=spec.items.find(t=>t.name===opening)
      eq(ref.link,origin.link)
      const d=join(root,String(i)),arm=opening+'-'+mode,name='case-'+(k+1)
      const done=existsSync(join(root,name+'.json'))
      const player=escort(actor(domain(map.config),opening,{}),mode)
      const result=rollout(M,mask,map,seat,arm,d,key,player,ref,null,verify,done)
      const item=verified(d,key,map,seat,arm),{one}=item
      eq([item.link,one.data.terrain,one.data.repairs],[result.link,map.terrain,[]])
      const moves=one.observations.filter(t=>t.value.stage==='escort')
      if(!moves.length)eq(one.data.trace,ref.one.data.trace)
      else{
        const {offset}=moves[0]
        eq(one.data.trace.slice(0,offset),ref.one.data.trace.slice(0,offset))
        assert.ok(!result.diff||result.diff.offset>=offset)
        const seen=new Set()
        for(const {offset,value} of moves){
          eq(one.data.trace[offset],[seat,value.round,value.action])
          const tag=value.round+'/'+value.action.id
          assert.ok(!seen.has(tag))
          seen.add(tag)
        }
      }
      const row={key,...plan.cases[k],base:origin.y,parent:ref.link,...result,moves}
      save(root,name,row,verify||done)
      rows.push(row)
      console.log(JSON.stringify({k:k+1,i,seat,arm,turns:moves.map(t=>t.value.round),y:result.y}))
    }
    if(n===work.length){
      const stats={}
      for(const mode of modes){
        const rs=rows.filter(t=>t.opening==='base'&&t.mode===mode)
        stats[mode]={n:rs.length,saved:rs.filter(t=>!t.base.win&&t.y.win).length,lost:rs.filter(t=>t.base.win&&!t.y.win).length}
      }
      const rescued=[...new Set(rows.filter(t=>!t.control&&t.y.win).map(t=>t.i))]
      save(root,'rows',rows,verify);save(root,'summary',{key,rows:digest(rows),stats,rescued},verify)
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
