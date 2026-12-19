// Same-seat SEARCH experiments. Inspect a reference proposal on the
// board where it was made; simulate every deviation with native opponents.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,digest,save,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {arms,driver,proposal,inventory} from './mistvale-evolution-inlet-crown-command.mjs'
const revision=version([...sources('mistvale-evolution-inlet-crown-trial.mjs')])
export const root=join(home,'crown-trial',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function schedule(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const jobs=[],stamps=[]
  for(const index of [203,201,202,204,205,206,207,208,209,210]){
    const key=get(grid,'batch-'+index).grid,dir=join(grid,String(index),key),plan=get(dir,'plan')
    eq([digest(plan),plan.index,plan.config.split],[key,index,'search'])
    stamps.push(key)
    const panel=index<205?'pilot':'transfer'
    const maps=plan.maps.filter(m=>m.config.victory==='leaders'&&(panel==='transfer'||m.players===2))
    eq(maps.length,index<205?6:18)
    for(const map of maps){
      const j=plan.tasks.findIndex(t=>t.i===map.i)
      jobs.push({map,panel,j,group:{dir,plan,grid:key}})
    }
  }
  const maps=jobs.map(t=>t.map)
  validate(maps,'search')
  eq([maps.length,maps.flatMap(t=>t.seats).length],[132,372])
  return {jobs,plan:{revision,opponent,engine:environment(),stamps,arms,split:'search',maps,
    protocol:'Pilot = all 201-204 duel leaders. Transfer = all 205-210 leaders. Keep full seats and timeouts. Locked one intervention per game. Distinct executions restart in the native engine.'}}
}
export function locate(M,mask,map,data){
  const g=open(map.config),out=map.seats.map(()=>({}))
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    let prev
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[seat,round])
      const first=!prev||prev.seat!==seat||prev.round!==round||prev.end
      const need=arms.filter(k=>!out[seat][k]&&(k==='rush'?first:['attack','end'].includes(a.kind)))
      if(need.length){
        const v=g.view()
        v.config.seed=0
        mask.wrap(live=>({next(){
          if(!live.units.some(t=>!t.side&&t.type==='leader'))return
          const view=inventory(M,live)
          if(!view)return
          for(const k of need){
            const mark=proposal(M,live,a,first,k,view)
            if(mark)out[seat][k]={offset,round,mark}
          }
        }}))(v).next(v)
      }
      prev={seat,round,end:a.kind==='end'}
      assert.ok(g.act(a))
    }
    eq(g.result(),data.result)
    return out
  }finally{g.dispose()}
}
export function summary(rows){
  const count=fn=>rows.filter(fn).length
  const all={n:rows.length,maps:new Set(rows.map(t=>t.i)).size,base:count(t=>t.base.win)}
  for(const arm of arms){
    const y=t=>t[arm].y
    const wins=count(t=>y(t).win),saved=count(t=>!t.base.win&&y(t).win),lost=count(t=>t.base.win&&!y(t).win)
    eq(wins,all.base+saved-lost)
    all[arm]={wins,saved,lost,changed:count(t=>t[arm].diff),timeouts:count(t=>y(t).timeout),
      polish:count(t=>t.base.win&&strict(t.base,y(t))),craft:count(t=>t[arm].launch?.mark.paidSupply),
      repeat:count(t=>t[arm].commands?.some(a=>a.kind==='use'))}
  }
  const possible=t=>arms.some(k=>strict(t.base,t[k].y))
  return {...all,rescuable:count(t=>!t.base.win&&possible(t)),improvable:count(t=>t.base.win&&possible(t))}
}
function evaluate(M,mask,job,key,rows,verify){
  const {map,group,j,panel}=job,ref=artifact(group,j,'base'),d=join(root,String(map.i))
  eq(check(M,map,ref.one,null),ref.receipt)
  const found=locate(M,mask,map,ref.one.data)
  save(d,'windows',found,verify)
  for(const seat of map.seats){
    const file='seat-'+seat,cached=has(d,file),base=terminal(ref.one.data,seat)
    const row={i:map.i,players:map.players,seat,panel,limited:!!map.config.townLimits?.actions,base,source:ref.link}
    for(const arm of arms){
      const launch=found[seat][arm]??null
      if(!launch&&map.i!==7332){
        row[arm]={link:ref.link,y:base,launch,commands:[],diff:null}
        continue
      }
      const result=rollout(M,mask,map,seat,arm,d,key,driver(arm),ref,null,verify,cached)
      const item=verified(d,key,map,seat,arm),{one}=item
      eq([item.link,one.data.repairs,one.data.terrain],[result.link,[],map.terrain])
      if(!launch){
        eq([one.observations,result.orders,one.data.trace],[[],0,ref.one.data.trace])
      }else{
        const {offset,round,mark}=launch
        eq(one.observations,[{offset,value:{stage:'crown',arm,round,mark}}])
        eq([one.orders[seat][0].offset,one.orders[seat][0].action,result.diff.offset],[offset,mark.action,offset])
        eq(one.data.trace.slice(0,offset),ref.one.data.trace.slice(0,offset))
      }
      row[arm]={link:result.link,y:result.y,launch,commands:one.orders[seat].map(t=>t.action),diff:result.diff}
    }
    save(d,file,row,cached||verify)
    rows.push(row)
    console.log(JSON.stringify({i:map.i,seat,n:rows.length,active:Object.keys(found[seat]),wins:['base',...arms].map(k=>+(k==='base'?base:row[k].y).win)}))
  }
}
export function run(last,verify){
  const {jobs,plan}=schedule(),key=digest(plan),rows=[],receipts=[]
  assert.ok(Number.isInteger(last)&&last>=1&&last<=jobs.length)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [j,job] of jobs.slice(0,last).entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const count=rows.length,name='map-'+(j+1),done=has(root,name),d=join(root,String(job.map.i))
      if(verify||!done)evaluate(M,mask,job,key,rows,verify)
      else for(const seat of job.map.seats)rows.push(get(d,'seat-'+seat))
      const stamp={key,i:job.map.i,windows:digest(get(d,'windows')),rows:digest(rows.slice(count))}
      save(root,name,stamp,done||verify)
      receipts.push(digest(stamp))
      if(j===23||j===jobs.length-1){
        const result={key,receipts,rows:digest(rows),all:summary(rows),pilot:summary(rows.slice(0,48))}
        if(j>23)result.transfer=summary(rows.slice(48))
        save(root,j===23?'pilot':'summary',result,verify)
        console.log(JSON.stringify(result.all))
      }
    }
    if(rows.length===372)save(root,'rows',rows,verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
