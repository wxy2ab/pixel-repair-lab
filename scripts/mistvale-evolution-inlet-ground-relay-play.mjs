import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root as parent} from './mistvale-evolution-inlet-ground-intercept-transfer.mjs'
import {relay} from './mistvale-evolution-inlet-ground-relay-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-relay-play.mjs')])
export const root=join(home,'..','inlet-ground-relay',revision)
export function compile(){
  const original=get(parent,'plan'),{key,rows}=get(parent,'summary'),controls=get(parent,'pairs')
  assert.deepEqual([digest(original),original.split,original.engine,original.opponent,controls.key,controls.rows],
    [key,'search',environment(),opponent,key,digest(rows)])
  const jobs=original.selected.map(m=>{
    const refs=rows.filter(t=>t.i===m.i)
    assert.deepEqual(refs.map(t=>t.q),original.openings)
    const known=controls.pairs.filter(t=>t.control.i===m.i).map(t=>t.control.y.hash)
    return {...m,known:[...new Set([...m.hashes,...known,...refs.map(t=>t.y.hash)])],
      refs:refs.map(({arm,y,link})=>({arm,y,link}))}
  })
  return {revision,key,split:'search',usage:'development',jobs,openings:original.openings,modes:['strict','relay']}
}
export function audit(one,seat){
  const orders=one.orders[seat]
  for(const e of orders)assert.deepEqual(one.data.trace[e.offset],[seat,e.round,e.action])
  const issued=orders.filter(e=>e.stage==='command/relay')
  const by=Object.fromEntries([...new Set(issued.map(t=>t.round))].map(round=>{
    const turns=issued.filter(t=>t.round===round),actors=turns[0].actors
    const evidence=one.observations.filter(t=>t.value.round===round).map(t=>t.value)
    const slots=evidence.find(t=>t.stage==='confirmed')?.slots??null
    const projected=evidence.find(t=>t.stage==='route-proof')?.slots??null
    const shot=turns.filter(t=>t.phase==='fire').map(t=>t.action.id)
    const use=turns.filter(t=>t.phase==='refill').map(t=>t.action.item)
    if(shot.length)assert.equal(new Set(slots.map(t=>t.id)).size,2)
    if(slots)assert.equal(new Set(slots.map(t=>t.cell)).size,2)
    return [round,{actors,shot,slots,projected,use,phases:turns.map(t=>t.phase)}]
  }))
  return by
}
export function run(verify=false){
  const plan=compile(),key=digest(plan)
  save(root,'plan',plan,verify)
  console.log(root,key)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),results=[]
  try{
    for(const {i,map,seat,combat,known,refs} of plan.jobs){
      const dir=join(root,''+i),seen=new Set(known)
      for(const [k,q] of plan.openings.entries()){
        const ref=verified(join(parent,''+i),plan.key,map,seat,refs[k].arm)
        assert.equal(ref.link,refs[k].link)
        for(const mode of plan.modes){
          const arm=mode+'-'+k,agent=relay(q,mode)
          const play=(check,again)=>runOne(M,mask,map,seat,arm,dir,key,agent,check,again)
          const {one,link}=play(verify,false),data=one.data
          assert.deepEqual([data.combat,data.repairs],[combat,[]])
          const y=terminal(data,seat),novel=!seen.has(y.hash)
          const diff=difference(data.trace,ref.one.data.trace)
          if(diff)assert.ok(diff.now[0]===seat&&diff.now[1]>q.until)
          if(y.win)assert.equal(play(true,true).link,link)
          const by=audit(one,seat),row={i,seat,k,q,arm,link,y,novel,diff,by,recomputed:y.win}
          save(dir,arm,row,verify)
          results.push(row)
          seen.add(y.hash)
          console.log(i,arm,y.win,y.rounds,y.losses,novel,Object.entries(by).map(([r,t])=>
            r+'@'+t.use.join('+')+'->'+t.shot.join('+')).join(' '))
        }
      }
    }
    save(root,'summary',{key,results},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
