import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root as transfer} from './mistvale-evolution-inlet-ground-intercept-transfer.mjs'
import {root as parent,compile,watch} from './mistvale-evolution-inlet-keepguard-play.mjs'
import {bridge} from './mistvale-evolution-inlet-keepguard-bridge.mjs'

const revision=version([...sources('mistvale-evolution-inlet-keepguard-bridge-play.mjs')])
export const root=join(parent,'bridge-'+revision)
export function run(verify){
  const prior=compile(),summary=get(parent,'summary')
  assert.equal(digest(prior),summary.key)
  const job=prior.jobs.find(t=>t.i===7599),{map,i,seat}=job
  const past=summary.results.filter(t=>t.i===i)
  assert.ok(past.length===6&&past.every(t=>!t.y.win))
  assert.equal(map.config.fog,'off')
  const seen=new Set([...job.known,...past.map(t=>t.y.hash)])
  const menu=[2,3].flatMap(depth=>['bows','fast','base'].map(lead=>({lead,depth})))
  menu.push({lead:'bows',depth:3,freeze:true},{lead:'fast',depth:3,freeze:true})
  const {q,arm}=job.refs[1]
  const ref=verified(join(transfer,''+i),prior.key,map,seat,arm)
  assert.equal(ref.link,job.refs[1].link)
  const plan={revision,parent:summary.key,split:'search',map,seat,q,menu,known:[...seen]}
  const key=digest(plan)
  save(root,'plan',plan,verify)
  console.log(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),results=[]
  try{
    for(const [j,p] of menu.entries()){
      const arm='bridge-'+j,player=bridge(q,p)
      const play=(check,again)=>runOne(M,mask,map,seat,arm,root,key,player,check,again)
      const {one,link}=play(verify,false),{orders,data}=one
      assert.deepEqual([data.combat,data.repairs],[job.combat,[]])
      const y=terminal(data,seat),novel=!seen.has(y.hash)
      for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
      if(y.win)assert.equal(play(true,true).link,link)
      const evidence=watch(map,seat,data),launch=one.observations.find(e=>e.value.stage==='launch')??null
      const diff=difference(data.trace,ref.one.data.trace)
      if(diff)assert.ok(diff.now[0]===seat&&diff.now[1]>=5)
      const row={i,seat,arm,p,link,y,novel,diff,launch,evidence,recomputed:y.win}
      save(root,arm,row,verify)
      results.push(row)
      seen.add(y.hash)
      console.log(arm,p.lead,p.depth,y.win,y.rounds,y.losses,launch?.value.round,novel,evidence.shots.filter(a=>a.side===seat).map(a=>a.r+'@'+a.after))
    }
    save(root,'summary',{key,results},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
