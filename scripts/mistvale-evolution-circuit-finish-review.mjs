// Post-game diagnostics. Only public units count towards the force that
// can arrive. Final HP, victory and casualties stay on the referee side.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {setup,previous,inspect} from './mistvale-evolution-circuit-finish.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-circuit-finish.mjs',
  'mistvale-evolution-known-forts.mjs','mistvale-evolution-runtime.mjs'])

export function density(M,live){
  const v=M.v4Visible(live)
  const active=v.units.filter(t=>!t.guard&&t.hp>0&&!t.z&&!t.transport&&
    (!t.side||!v.fog||M.explored(v,t)))
  const own=active.filter(t=>!t.side),foes=active.filter(t=>t.side>0)
  const distances=foes.length?own.map(u=>Math.min(...foes.map(t=>M.distance(u,t)))).sort((a,b)=>a-b):[]
  return {round:v.round,own:own.length,enemies:foes.length,near:distances.filter(d=>d<=8).length,
    median:distances[Math.floor(distances.length/2)]??null}
}
export function watch(M,job,data,from){
  const {seat,config,terrain}=job.proof.row,g=open(config)
  const frames=[],seen=new Set(),remnant=new Map()
  try{
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    assert.equal(data.combat,g.s.rng>>>0)
    for(const [n,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(remnant.get(k)!==r&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        g.remnantTurns[k]++;remnant.set(k,r)
      }
      if(k===seat&&r>=from&&frames.at(-1)?.round!==r){
        const v=g.view();v.config.seed=0
        frames.push({...density(M,v),n,hash:digest(data.trace.slice(0,n))})
      }
      g.act(a)
    }
    assert.deepEqual(g.result(),data.result)
    return {rounds:data.result.rounds,won:data.result.winner===seat,losses:data.result.losses[seat],frames}
  }finally{g.dispose()}
}
export function analyze(verify=false){
  const db=setup(),prior=load(previous),old=load(load(prior.previous).previous)
  const summary=read(join(db.dir,'summary.json')),games=db.all.map(inspect)
  assert.equal(summary.key,db.key)
  assert.equal(summary.hash,digest(games))
  const M=runtime(),undo=installKnownForts(M),rows=[],parents=new Map()
  try{
    for(const t of db.all){
      const {id,job,spec}=t
      if(!parents.has(id)){
        const p=[...prior.attempts,...old.attempts].find(r=>r.id===id&&r.link===spec.parent)
        const game=packed(join(root,p.file)),item=p.index===undefined?game:game.results[p.index]
        assert.equal(digest([p.key,item.data,item.log]),spec.parent)
        const from=Math.min(...db.all.filter(r=>r.id===id).map(t=>t.spec.from))
        const base=watch(M,job,item.data,from)
        parents.set(id,base)
        rows.push({id,arm:'parent',link:p.link,...base})
      }
      const item=packed(t.file),tested=watch(M,t.job,item.data,spec.from)
      const start=parents.get(id).frames.find(q=>q.round===spec.from)
      assert.deepEqual(tested.frames[0],start)
      assert.equal(start.n,spec.prefix.n)
      assert.equal(start.hash,spec.prefix.hash)
      rows.push({id,arm:t.arm,from:spec.from,link:item.link,...tested})
    }
  }finally{undo()}
  const dir=join(db.dir,'review',revision),sealed=verify||existsSync(join(dir,'summary.json'))
  const stats={revision,parent:digest(summary),hash:digest(rows),n:rows.length}
  write(dir,'rows',rows,sealed)
  write(dir,'summary',stats,sealed)
  console.log(JSON.stringify({dir,n:rows.length,lines:rows.filter(t=>t.won||t.arm==='parent').map(t=>
    [t.id,t.arm,t.rounds,t.losses,t.frames.map(f=>f.near)])}))
  return {dir,rows,stats}
}
if(import.meta.main)analyze(process.argv.includes('--verify'))
