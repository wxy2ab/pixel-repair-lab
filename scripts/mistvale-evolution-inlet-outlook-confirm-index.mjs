// Recompute each model from its permitted training prefix and expose
// the next model only after checks on both physical seats have succeeded.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {get,save,home,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as input,historyFor} from './mistvale-evolution-inlet-outlook-confirm.mjs'
import {queue} from './mistvale-evolution-inlet-outlook-confirm-bank.mjs'
import {jobs} from './mistvale-evolution-inlet-outlook-play.mjs'
import {arms} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {train} from './mistvale-evolution-inlet-outlook-learn.mjs'
import {compare,fit,select,reference} from './mistvale-evolution-inlet-outlook-complement.mjs'

const eq=assert.deepEqual
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
export const root=join(home,'../inlet-outlook-confirm-index',revision)
function fitNext({history,cal,model,examples},blocks){
  const heads=train(history,cal,model,examples,blocks.map(t=>({...t,search:t.ridge.hits})))
  heads.support=fit(examples)
  heads.reset=blocks.length>=2&&blocks.slice(-2).every(t=>t.search<t.reference.hits)
  return heads
}
function sample(folder,key,m,actor,arm,seat,link,y){
  const {one,receipt,link:expected}=verified(folder,key,m,actor,arm)
  verifyTrace(one.data)
  eq([link,receipt.repairs,terminal(one.data,seat)],[expected,0,y])
  return {stream:actor===null?'grid':'confirm',actor,arm,link,y}
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=6&&['--follow','--verify','--snapshot'].includes(mode))
  const verify=mode==='--verify'
  const {maps,key:bank}=queue(),plan=get(input,'plan'),data=historyFor(maps)
  eq([plan.bank,plan.split,plan.arms,plan.source,plan.reference],[bank,'search',arms,data.source,reference])
  const blocks=[],examples=[],pages=[]
  let chain=digest(plan),heads=fitNext(data,blocks)
  console.log(root)
  for(let b=1;b<=limit;b++){
    while(!existsSync(join(input,'closed-'+b+'.json'))){
      assert.ok(!verify)
      if(mode!=='--follow'||!alive(input)||existsSync(join(root,'STOP')))return
      await wait(20000)
    }
    const dir=join(input,'block-'+b),scheduled=maps.slice(8*b-8,8*b).map((m,slot)=>({...m,slot}))
    const ticket=get(dir,'plan'),key=digest(ticket),records=[],batch=[]
    eq(ticket,{b,chain,scheduled,heads:digest(heads)})
    eq(heads,get(dir,'heads'))
    for(const m of scheduled){
      const folder=join(dir,''+m.i),c=get(folder,'choices'),row=get(folder,'rows')
      const j=8*(b-1)+1+m.slot,page=get(input,'map-'+j)
      eq(page,{chain,key,j,i:m.i,rows:digest(row),stats:compare(row.examples)})
      chain=digest(page)
      const tasks=jobs([row.points],heads.hazard)
      eq([c.key,c.tasks,c.picks],[key,tasks,tasks.map(t=>select(heads,t.trip,row.points.base[t.seat]))])
      eq(row.examples.map(t=>t.seat),[0,1])
      for(const t of row.examples){
        const {seat,base,trip,decision,results}=t
        eq([t.i,t.terrain,base,trip,decision],[m.i,m.terrain,row.points.base[seat],tasks[seat].trip,c.picks[seat]])
        const xs=[sample(folder,key,m,null,'base',seat,c.baseline,base)]
        for(const [arm,r] of Object.entries(results)){
          xs.push(sample(join(folder,'seat-'+seat),key,m,seat,arm,seat,r.link,r.y))
        }
        records.push({i:m.i,seat,trip,decision,...indexSeat(xs)})
        batch.push(t)
      }
      data.history.push(row.points)
    }
    data.examples.push(...batch);examples.push(...batch)
    const report=compare(batch),totals=compare(examples)
    const footer=get(input,'closed-'+b)
    eq(footer,{b,chain,key,report,totals})
    chain=digest(footer)
    blocks.push(report)
    heads=fitNext(data,blocks)
    const output={revision,b,split:'search',usage:'offline-only',chain,key,records,totals,heads}
    save(root,'block-'+b,output,verify)
    pages.push(digest(output))
    console.log(JSON.stringify({b,totals,model:digest(heads),samples:records.reduce((n,t)=>n+t.traces.length,0)}))
  }
  if(limit===6){
    const totals=compare(examples)
    while(!existsSync(join(input,'summary.json'))&&mode==='--follow'&&alive(input))await wait(1000)
    eq(get(input,'summary'),{plan:digest(plan),chain,blocks,totals})
    save(root,'summary',{revision,chain,split:'search',pages,totals,candidate:digest(heads)},verify)
  }
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3])
