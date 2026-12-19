import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {setup,receipt,selected} from './mistvale-evolution-sentry-lab.mjs'
import {location} from './mistvale-evolution-sentry-cost.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {observable} from './mistvale-evolution-relief-response-visible.mjs'
export const train=[10,11,13],test=[14]
export const home=join(root,'training/mistvale/evolution/relief-response')
export const response='3f057ff34a288bc40008e6baa0b35909e5eae57266200de6c309be9058904b50'
export const source=version([import.meta.url,'mistvale-v138-ffa.mjs',...['sentry-lab','sentry-cost','sentry-response',
  'sentry-strike','sentry-policy','runtime','known-forts','rescue','contact-field','relief-response-visible']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const get=(d,n)=>read(join(d,n+'.json'))
export function commit(d,n,value,verify){
  const file=join(d,n+'.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(value))
  else save(file,value)
}
export function readBlock(index){
  assert.ok(train.includes(index)||test.includes(index))
  const db=setup(index)
  const d=join(db.dir,'responses',response),lab=get(db.dir,'summary'),raw=get(db.dir,'rows')
  assert.equal(db.key,lab.key)
  assert.equal(lab.hash,digest(raw))
  const audit=selected(raw)
  assert.deepEqual(get(db.dir,'verified'),{key:db.key,source:digest(lab),audit,links:audit.map(({t,name})=>raw[t.j].links[name])})
  const summary=get(d,'summary'),rows=get(d,'rows'),cost=join(location,String(index))
  const prices=get(cost,'prices'),priceSeal=get(cost,'summary')
  assert.equal(priceSeal.hash,digest(prices))
  assert.equal(summary.source,digest(lab))
  assert.equal(priceSeal.source,digest(lab))
  assert.equal(summary.hash,digest(rows))
  assert.equal(summary.revision,response)
  assert.equal(summary.index,index)
  assert.deepEqual(rows.map(({obs,...meta})=>meta),raw.filter(t=>t.decision))
  for(const t of rows){
    assert.equal(prices[t.j].hash,t.links.scan)
    assert.deepEqual(t.obs.solo.initial,t.obs.joint.initial)
    if(!t.cover)assert.equal(t.joint.hash,t.solo.hash)
  }
  const proof={index,source,response:digest(summary),prices:digest(priceSeal),lab:digest(lab)}
  return {db,rows,prices,raw,proof}
}
export function turn(M,proof,game,row,arm){
  const {seat,decision:d}=row,{pick,offset}=d,id=pick.guard.id
  const {config}=proof.row,g=open(config)
  assert.equal(game.hash,row[arm].hash)
  assert.equal(traceHash(game.trace),game.hash)
  assert.equal(game.terrain,row.terrain)
  assert.equal(proof.row.split,'search')
  const unit=id=>g.s.units.find(t=>t.id===id&&t.hp>0)
  let x=null,visible=null,orphan=false
  const attacks=[],orders=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.combat)
    for(const [j,[actor,round,a]] of game.trace.entries()){
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      if(!orphan&&!g.s.units.some(t=>!t.side&&t.type==='leader')){orphan=true;g.remnantTurns[actor]++}
      if(j===offset){
        assert.equal(actor,seat)
        assert.equal(round,d.round)
        const v=g.view()
        v.config.seed=0
        x=observable(M,v,pick)
        const s=M.v4Visible(v)
        visible=s.units.filter(t=>t.hp>0&&t.side>0&&!t.guard&&(!s.fog||M.explored(s,t))).map(t=>t.id)
      }
      if(j>=offset){
        assert.equal(actor,seat)
        if(a.kind==='end')break
        if(a.id===id)orders.push(a)
      }
      const attack=j>=offset&&a.id===id&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')
      const before=attack?unit(a.target)?.hp:null
      assert.ok(g.act(a))
      if(attack){
        assert.ok(before>0)
        const after=unit(a.target)?.hp??0
        attacks.push({action:a,before,after,loss:before-after,dead:!after})
      }
      if(actor!==g.side||a.kind==='end')orphan=false
    }
    assert.deepEqual(orders,row.obs[arm].orders)
    assert.ok(visible)
    return {x,visible,attacks}
  }finally{g.dispose()}
}
const folder=k=>join(home,'source',source,String(k))
export function extract(index,verify=false){
  const {db,rows,prices,proof}=readBlock(index)
  const dir=folder(index),locked=verify||existsSync(join(dir,'seal.json'))
  const M=runtime(),undo=installKnownForts(M)
  try{
    const out=rows.map(row=>{
      const task=db.tasks[row.j],src=db.load(task)
      const game=arm=>{
        if(!row.links[arm])return src.base
        const record=receipt(db,task,arm)
        assert.equal(row.links[arm],record.hash)
        return record.value.data
      }
      const a=game('solo'),b=game('joint')
      const n=row.decision.offset+1+Number(row.decision.pick.fire.kind==='move')
      assert.deepEqual(a.trace.slice(0,n),b.trace.slice(0,n))
      assert.equal(a.combat,b.combat)
      const u=turn(M,src.proof,a,row,'solo'),v=turn(M,src.proof,b,row,'joint')
      assert.deepEqual(u.x,v.x)
      assert.deepEqual(u.visible,v.visible)
      const price=prices[row.j].price
      if(u.x&&price)assert.ok(Math.abs(u.x.fixed-price.post.best)<1e-6)
      return {j:row.j,x:u.x,visible:u.visible,solo:u.attacks,joint:v.attacks}
    })
    const receiptAll={proof,hash:digest(out)}
    commit(dir,'rows',out,locked)
    commit(dir,'seal',receiptAll,locked)
    return {index,n:out.length,available:out.filter(t=>!!t.x).length}
  }finally{undo()}
}
export function block(index){
  const {rows,raw,proof,prices}=readBlock(index)
  const dir=folder(index),all=get(dir,'rows'),seal=get(dir,'seal')
  assert.deepEqual(seal,{proof,hash:digest(all)})
  assert.equal(all.length,rows.length)
  const samples=rows.map((t,j)=>{
    assert.equal(t.j,all[j].j)
    return {...t,extra:all[j],price:prices[t.j].price}
  })
  return {samples,raw,seal}
}
if(import.meta.main)for(const index of train)console.log(extract(index,process.argv.includes('--verify')))
