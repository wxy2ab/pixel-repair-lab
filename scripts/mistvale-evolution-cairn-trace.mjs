// Ground truth is extracted offline, after features have been captured
// from the player's last public view. Next activation closes the window.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {observe} from './mistvale-evolution-cairn-position.mjs'
import {home,get,pinned} from './mistvale-evolution-cairn-arena.mjs'
const revision=version([import.meta.url,...['cairn-position','toll-position','bay-data','cairn-arena'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'pressure',revision)
export function labels(P,map,one){
  const {config,index,i}=map,rows=[],waiting=new Map(),g=open(config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,one.data.combat)
    let wind=0,horns=0
    for(const [offset,[actor,r,a]] of one.data.trace.entries()){
      assert.equal(actor,g.side)
      assert.equal(g.s.round,r)
      waiting.delete(actor)
      if(a.kind==='end'){
        const v=g.view()
        v.config.seed=0
        const b=situation(P,v)
        if(b&&r>=3&&r<=24){
          const row={i,index,seat:actor,id:b.lord.id,offset,x:observe(P,b),hit:false,dead:false,shots:[]}
          rows.push(row)
          waiting.set(actor,row)
        }
      }
      if(a.kind==='use'&&['elixir','tailwind'].includes(a.item))wind++
      if(a.kind==='use'&&['skyhorn','hourglass'].includes(a.item))horns++
      if(a.kind==='attack'){
        const t=[...waiting.values()].find(t=>t.id===a.target)
        if(t){
          const unit=g.s.units.find(u=>u.id===a.id),target=g.s.units.find(u=>u.id===a.target)
          const weapon=P.stats(unit).attacks[a.attack??0]
          const {attacker:w}=P.forecast(g.s,unit,target,weapon)
          t.hit=true
          t.shots.push({round:r,actor,id:a.id,type:unit.type,horns,wind,d:P.distance(unit,target),
            hp:target.hp,gear:unit.gear??null,magic:!!weapon.magic,damage:w.damage,
            strikes:w.strikes,aim:w.chance,fort:w.fort,cover:w.tactics.some(q=>q.label?.en==='Screen')})
        }
      }
      assert.ok(g.act(a))
      if(a.kind==='end'||g.side!==actor)wind=horns=0
      if(a.kind==='attack'||a.kind==='skill')for(const [seat,t] of waiting)if(!g.s.units.some(u=>u.id===t.id&&u.hp>0)){
        t.dead=true
        waiting.delete(seat)
      }
    }
    assert.deepEqual(g.result(),one.data.result)
    return rows
  }finally{g.dispose()}
}
export function load(index){
  const b=get(dir,'batch-'+index)
  assert.equal(digest(b.rows),b.hash)
  assert.equal(b.revision,revision)
  return b
}
if(import.meta.main){
  const P=native()
  installKnownForts(P)
  const verify=process.argv.includes('--verify')
  console.log(revision)
  for(let index=43;index<=63;index++){
    if(!verify&&existsSync(join(dir,'batch-'+index+'.json'))){load(index);continue}
    const db=data(index),links=[],rows=[]
    assert.equal(db.weights,pinned)
    for(const map of db.maps){
      const {one,link,receipt}=db.load(map,null,'base')
      assert.deepEqual(check(P,map,one),receipt)
      links.push(link)
      rows.push(...labels(P,map,one))
    }
    for(const t of rows)assert.ok(Object.values(t.x).every(Number.isFinite))
    const record={revision,index,rows,links,hash:digest(rows)}
    write(dir,'batch-'+index,record,verify)
    console.log(index,rows.length,rows.filter(t=>t.hit).length,rows.filter(t=>t.dead).length)
  }
}
