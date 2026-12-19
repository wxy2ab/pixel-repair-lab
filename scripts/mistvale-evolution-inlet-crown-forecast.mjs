import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as feed,readPage,ready,indices} from './mistvale-evolution-inlet-crown-feed.mjs'
import {train,score,report} from './mistvale-evolution-inlet-crown-calibrate.mjs'
const revision=version([...sources('mistvale-evolution-inlet-crown-forecast.mjs')])
export const root=join(home,'crown-forecast',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(['follow','run','verify'].includes(mode))
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const awaitData=async(i,n)=>{
      while(!ready(i,n)){
        if(mode!=='follow'||stop())return false
        assert.ok(alive(feed),'Recheck Crown Feed')
        await wait(10000)
      }
      return true
    }
    const plan={revision,split:'search',feed:digest(get(feed,'plan')),train:[184,204],test:[205,210],
      protocol:'Independent map groups by player count. First public attack opportunity per turn, frozen and earlier-only updates. Never use a later command as input. Compare Brier scores.'}
    save(root,'plan',plan,verify)
    const reports={},all=[],used=new Set()
    for(const players of [2,3,4]){
      const folder=join(root,String(players))
      let frozen,chain=digest(plan)
      const take=idx=>{
        const rows=readPage(idx,players)
        eq(rows.length,6*players)
        for(const [key,rs] of Map.groupBy(rows,t=>t.terrain)){
          assert.ok(!used.has(key))
          eq(rs.length,players)
          used.add(key)
        }
        return rows
      }
      const rs=[],test=[]
      for(const i of indices){
        if(stop())return
        if(i<=204){
          if(!await awaitData(i,players))return
          rs.push(...take(i))
          continue
        }
        const known=has(folder,'ticket-'+i)
        const model=known&&!verify?get(folder,'model-'+i):train(rs)
        frozen??=model
        const label=known?get(folder,'ticket-'+i).tag:ready(i,players)?'retrospective':'pending'
        const ticket={i,chain,players,prior:digest(rs),frozen:digest(frozen),model:digest(model),tag:label}
        save(folder,'model-'+i,model,known||verify)
        save(folder,'ticket-'+i,ticket,known||verify)
        if(!await awaitData(i,players))return
        const next=take(i),rows=score(frozen,model,next)
        const record={ticket:digest(ticket),source:digest(next),rows:digest(rows)}
        save(folder,'rows-'+i,rows,verify)
        save(folder,'closed-'+i,record,verify)
        chain=digest(record)
        test.push(...rows);rs.push(...next)
        console.log(JSON.stringify({i,players,label,n:test.length}))
      }
      const result={chain,stats:report(test)}
      save(folder,'summary',result,verify)
      reports[players]=result
      all.push(...test)
      console.log(JSON.stringify({players,stats:result.stats.all}))
    }
    eq(used.size,486)
    save(root,'summary',{plan:digest(plan),rows:digest(all),reports,stats:report(all)},verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run')
