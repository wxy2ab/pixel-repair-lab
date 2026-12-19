// Privileged labels only. This runs on the original simulator immediately
// before act(), outside the player wrapper. Store exchange expectations only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {M} from './mistvale-free-for-all.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {outcome,root as input} from './mistvale-rl-impact-data.mjs'
import {setTimeout as wait} from 'node:timers/promises'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-rl-impact-labels.mjs')].sort())
export const root=join(input,'labels-'+revision)
export function extract(m,data,batch){
  const g=open(m.config),labels=[]
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,data.hash,m.terrain],[data.combat,batch.trace,batch.terrain])
    let last,orphan
    for(const [i,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      const tick=r*m.players+k
      if(last!==tick){orphan=false;last=tick}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
        g.remnantTurns[k]++;orphan=true
      }
      const t=batch.rows[labels.length]
      if(t?.i!==i){assert.ok(g.act(a));continue}
      eq([a,tick,orphan],[t.a,t.tick,false])
      const s=g.s,u=s.units.find(x=>x.id===a.id),foe=s.units.find(x=>x.id===a.target)
      eq([u.hp,foe.hp],t.context.slice(8,10))
      const forecast=M.preview(s,a.id,a.target,a.attack)
      assert.ok(forecast)
      const {dealt,taken,kill,loss}=M.exchangeOdds(u,foe,forecast)
      const executed=outcome(g.act(a),a)
      eq(executed,t.y)
      labels.push({i,dealt,taken,kill,loss})
    }
    eq([g.result(),labels.length],[data.result,batch.rows.length])
    return labels
  }finally{g.dispose()}
}
export async function run(n){
  assert.ok(Number.isInteger(n)&&n<=180&&n>0)
  const unlock=lock(root)
  try{
    const claim={revision,input:digest(get(input,'plan')),split:'search',offlineOnly:true}
    save(root,'plan',claim)
    let prev=digest(claim),parent=claim.input
    console.log(root)
    for(let j=0;j<n;j++){
      while(!existsSync(join(input,'case-'+j+'.json'))){
        if(existsSync(join(root,'STOP')))return
        await wait(5000)
      }
      if(existsSync(join(root,'STOP')))return
      const batch=get(input,'case-'+j),src=source(j),{data}=control(src)
      eq([batch.chain,batch.source,batch.j],[parent,src.stamp,j])
      parent=digest(batch)
      const item={j,prev,parent,labels:extract(src.m,data,batch)}
      save(root,'case-'+j,item)
      prev=digest(item)
      if(j%12===11){
        save(root,'through-'+(j+1),{prev,parent,n:j+1})
        console.log(j+1)
      }
    }
  }finally{unlock()}
}
if(import.meta.main)await run(Number(process.argv[2]))
