// Follow up all subsets of the two movement orders, plus other timings.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {inputs} from './mistvale-evolution-inlet-tide-strike-early.mjs'
import {loadZone} from './mistvale-evolution-inlet-tide-scout.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-finish.mjs')])
export const root=join(home,'tide-finish',revision)
import {root as win,mobilize} from './mistvale-evolution-inlet-tide-mobilize.mjs'
import {root as hold} from './mistvale-evolution-inlet-tide-hold.mjs'
import {open} from './mistvale-v138-ffa.mjs'
export function replay(map,seat,one){
  const g=open(map.config),hits=[],orders=[]
  try{
    for(const [offset,[s,r,a]] of one.data.trace.entries()){
      eq([g.side,g.s.round],[s,r])
      const u=s===seat&&a.kind==='attack'&&g.s.units.find(t=>t.id===a.target&&t.type==='leader')
      if(s===seat&&a.kind==='order')orders.push([r,a.order])
      const before=u?.hp
      assert.ok(g.act(a))
      if(u)hits.push([offset,r,a.id,before,g.s.units.find(t=>t.id===a.target)?.hp??0])
    }
    eq([g.result(),one.data.repairs],[one.data.result,[]])
    return {hits,orders,low:Math.min(999,...hits.map(t=>t[4]))}
  }finally{g.dispose()}
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const {queue}=inputs(),model=loadZone(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const {map,seat,i}=queue.find(t=>t.i===433011)
    const p=join(hold,'pass-2'),d=join(win,'pass-1')
    const ref=verified(p,digest(get(p,'plan')),map,seat,'wing')
    const champion=verified(d,digest(get(d,'plan')),map,seat,'wing')
    const rows=[]
    const variants=[[],[6],[8],[7],[6,7],[7,8],[6,7,8]]
    const spec=get(d,'plan').spec,q={...get(win,'plan').q,flank:spec.flank,charge:spec.charge}
    const plan={revision,split:'search',i,seat,terrain:map.terrain,spec,q,variants,parent:ref.link,champion:champion.link}
    eq([ref.link,champion.link],[get(win,'plan').ref,get(win,'summary').link])
    console.log(root)
    const key=digest(plan)
    save(root,'plan',plan,verify)
    for(const [dir,t,label] of [[p,ref,'stay'],[d,champion,'6+8']]){
      rows.push({label,y:get(dir,'done').y,link:t.link,...replay(map,seat,t.one)})
    }
    for(const march of variants){
      const arm=march.length?'march-'+march.join('-'):'depart'
      const closed=existsSync(join(root,arm+'.json'))
      if(verify)assert.ok(closed)
      const result=rollout(M,mask,map,seat,arm,root,key,mobilize(model,q,{...spec,march}),ref,null,verify,closed)
      const {one,link}=verified(root,key,map,seat,arm)
      eq([one.data.trace.slice(0,55),link],[ref.one.data.trace.slice(0,55),result.link])
      const row={label:march.join('+')||'none',link,y:result.y,...replay(map,seat,one)}
      save(root,arm,row,verify);rows.push(row)
      console.log(arm,row.y.win,row.low)
    }
    save(root,'summary',{key,rows},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
