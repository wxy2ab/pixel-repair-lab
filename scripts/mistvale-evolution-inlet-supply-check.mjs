// Compare with orders actually issued by the two programmes, keeping
// later fallback purchases separate from the programme itself.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {grid,home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as ref} from './mistvale-evolution-inlet-pivot-data.mjs'
import {root as input} from './mistvale-evolution-inlet-supply-data.mjs'
import {routes} from './mistvale-evolution-inlet-supply-view.mjs'
const revision=version([...sources('mistvale-evolution-inlet-supply-check.mjs')])
export const root=join(home,'supply-check',revision)
export function match(one,t,k,proposed){
  const {seat,enlist:{offset,prefix}}=t
  const trace=one.data.trace
  assert.deepEqual([one.data.hash,digest(trace.slice(0,offset)),one.data.repairs],[t.results[k].hash,prefix,[]])
  const commands=one.orders[seat].filter(e=>e.round===5&&['command/conversion','command/clear'].includes(e.stage))
  commands.forEach((e,j)=>assert.deepEqual([e.offset,trace[e.offset]],[offset+j,[seat,5,e.action]]))
  const actions=commands.map(e=>e.action)
  const eq=(a,b)=>digest(a)===digest(b)
  const issued=actions.filter(a=>a.kind==='hireHero'||a.kind==='recruit').length
  const same=eq(actions,proposed.orders)
  return {issued,count:issued===proposed.metrics.bodies,same,...!same&&{actions,proposed:proposed.orders}}
}
export async function run(limit,verify){
  assert.ok(Number.isInteger(limit)&&limit>=184&&limit<=210)
  const release=verify?()=>{}:lock(root)
  try{
    const base=get(ref,'summary')
    const plan={revision,split:'search',source:digest(base),input:digest(get(input,'plan'))}
    save(root,'plan',plan,verify)
    const pages=[],stats=Object.fromEntries(routes.map(k=>[k,{n:0,count:0,same:0,issued:0}]))
    console.log(root)
    for(let index=184;index<=limit;index++){
      const name='batch-'+index
      while(!existsSync(join(input,name+'.json'))){
        if(verify||!alive(input))throw Error('Missing forecast '+index)
        await wait(10000)
      }
      const positions=get(ref,name),p=get(input,name),stamp=get(grid,name)
      const dir=join(grid,''+index,stamp.grid),stage={dir,plan:get(dir,'plan'),grid:stamp.grid}
      const rows=get(dir,'rows')
      assert.deepEqual([digest(stage.plan),digest(rows),p.source,digest(positions)],
        [stamp.grid,stamp.hash,base.pages[index-184],p.source])
      const checked=existsSync(join(root,name+'.json'))
      const marks=checked&&!verify?get(root,name).marks:positions.rows.map((t,z)=>{
        const j=rows.findIndex(r=>r.i===t.i&&r.seat===t.seat)
        const row={i:t.i,seat:t.seat}
        for(const k of routes){
          const {one,link}=artifact(stage,j,k)
          assert.equal(link,rows[j].links[k])
          row[k]=match(one,t,k,p.offers[z][k])
        }
        return row
      })
      for(const m of marks)for(const k of routes){
        const s=stats[k]
        s.n++
        s.count+=Number(m[k].count)
        s.same+=Number(m[k].same)
        s.issued+=m[k].issued
      }
      const page={index,forecast:digest(p),marks,stats}
      save(root,name,page,checked||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,stats}))
    }
    if(limit===210)save(root,'summary',{plan:digest(plan),pages,stats},verify)
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv.includes('--verify'))
