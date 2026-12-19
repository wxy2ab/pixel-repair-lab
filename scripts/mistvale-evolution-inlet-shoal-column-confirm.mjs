// Paired, deterministic transfer panel. Lock arms and map order before
// accessing baseline results. Run both policies even on declined seats.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,digest,save,grid,stage} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {arms,controller} from './mistvale-evolution-inlet-shoal-column-policy.mjs'

import {root as prior,totals} from './mistvale-evolution-inlet-shoal-column.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-shoal-column-confirm.mjs')])
export const root=join(home,'..','inlet-shoal-column','confirm',revision)
const exists=(dir,name)=>existsSync(join(dir,name+'.json'))

export function schedule(){
  const old=get(prior,'plan'),last=get(prior,'summary')
  eq([old.revision,digest(old),last.key,last.chain,old.arms,old.engine,old.opponent],[
    'a021796c1b30dcf157864098d06139b3d8629966f31d03f8c4f78fd2b6a88234',
    'f85e0a6aee16fd9d6eeea28b4040b0860f90b223218c48303975a0738d601425',
    'f85e0a6aee16fd9d6eeea28b4040b0860f90b223218c48303975a0738d601425',
    '8868781b7dda7767f3757775703023d1d4f1c763be971c786c4376ff9d1f4d05',arms,environment(),opponent])
  const eligible=[],sources=[]
  for(let index=205;index<=210;index++){
    const key=get(grid,'batch-'+index).grid,dir=join(grid,String(index),key)
    const plan=get(dir,'plan')
    eq([digest(plan),plan.index,plan.config.split],[key,index,'search'])
    sources.push(key)
    for(const map of plan.maps){
      if(map.players!==2||map.config.victory!=='leaders'||!map.config.townLimits?.actions)continue
      const j=plan.tasks.findIndex(t=>t.i===map.i)
      assert.ok(j>=0)
      eligible.push({index,map,j,group:{dir,plan,grid:key}})
    }
  }
  eq(eligible.length,24)
  const jobs=eligible
  validate([...old.maps,...jobs].map(t=>t.map),'search')
  const plan={revision,split:'search',calibration:last.key,selection:'205-210 all limited duel leaders in archived map order',
    engine:environment(),opponent,arms,primary:'paired wins gained and lost per arm on all 48 seats',
    secondary:'strict retained wins, timeouts, real orders and changed traces',
    variants:'column can mobilize leader, screen prioritizes front and waits for larger group',
    sources,eligible:eligible.length,maps:jobs.map(({index,map,j})=>({index,map,j})),seats:48}
  return {jobs,plan}
}

function execute(M,mask,map,seat,arm,d,key,ref,verify){
  const closed=exists(d,arm)
  if(verify)assert.ok(closed)
  const raw=rollout(M,mask,map,seat,arm,d,key,controller(arm),ref,null,verify,closed)
  const {one,receipt,link}=verified(d,key,map,seat,arm)
  eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
  const orders=one.orders[seat],obs=one.observations
  if(!orders.length)eq(one.data.trace,ref.one.data.trace)
  else{
    const first=orders[0].offset
    eq(one.data.trace.slice(0,first),ref.one.data.trace.slice(0,first))
    assert.ok(obs.some(t=>t.value.decision.admit&&t.offset===first))
  }
  const steps={}
  for(const t of orders)steps[t.step]=(steps[t.step]??0)+1
  const result={...raw,steps,checks:obs.length,admit:obs.filter(t=>t.value.decision.admit).length,
    first:orders[0]?.round??null,confirmed:raw.y.win&&!!raw.diff}
  save(d,arm,result,verify||closed)
  return result
}

export function run(mode,limit=24){
  assert.ok(['--plan','--run','--verify','--read'].includes(mode))
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=24)
  const verify=mode==='--verify',read=mode==='--read',release=verify||read?()=>{}:lock(root)
  let mask,undo,M
  try{
    const {jobs,plan}=schedule(),key=digest(plan)
    save(root,'plan',plan,mode!=='--plan')
    console.log(root,key)
    if(mode==='--plan')return
    let chain=key
    const inputs=new Map(),rows=[]
    for(const [k,{index,map,j,group}] of jobs.slice(0,limit).entries()){
      const d=join(root,'map-'+(k+1)),closed=exists(d,'done')
      if(read||verify)assert.ok(closed)
      if(!read&&!verify&&existsSync(join(root,'STOP')))return
      if(!inputs.has(index))inputs.set(index,stage(index))
      const src=inputs.get(index),ref=artifact(group,j,'base')
      eq([src.stamp.grid,src.maps.get(map.i),ref.one.data.repairs],[group.grid,map,[]])
      const ticket={chain,i:map.i,index,ref:ref.link},id=digest(ticket)
      save(d,'plan',ticket,closed||verify||read)
      if(!M&&(!closed||verify)){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      const page={key:id,rows:[]}
      for(const seat of map.seats){
        const folder=join(d,'seat-'+seat)
        const base=terminal(ref.one.data,seat)
        eq(src.data.find(t=>t.i===map.i&&t.seat===seat).results.base,base)
        const row={i:map.i,seat,base}
        for(const arm of arms){
          if(closed&&!verify){
            const r=get(folder,arm),item=verified(folder,id,map,seat,arm)
            eq([r.link,r.y,item.receipt.repairs],[item.link,terminal(item.one.data,seat),0])
            row[arm]=r
          }else row[arm]=execute(M,mask,map,seat,arm,folder,id,ref,verify)
        }
        page.rows.push(row)
      }
      save(d,'done',page,closed||verify||read)
      chain=digest(page);rows.push(...page.rows)
      console.log(k+1,map.i,chain)
    }
    if(limit===24){
      eq(rows.length,48)
      const result={key,chain,totals:totals(rows)}
      save(root,'summary',result,verify||read);console.log(JSON.stringify(result))
      return {rows,result}
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2],Number(process.argv[3]??24))
}


