import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {landings,place,begin} from '../scripts/mistvale-evolution-contact-field.mjs'
import {matrix} from '../scripts/mistvale-evolution-role-matrix.mjs'
import {contactSearch,focus} from '../scripts/mistvale-evolution-contact-search.mjs'
import {widen} from '../scripts/mistvale-evolution-contact-wide.mjs'

const original={kind:'move',id:3,x:4,y:11,z:0}
const same=(a,b)=>M.distance(a,b)===0
function fixture(t,{solo=false,foe,fog='off'}={}){
  t.after(installKnownForts(M))
  const g=open({seed:135,size:3,races:[0,1],fog,victory:'leaders',mode:'war'})
  t.after(()=>g.dispose())
  // Preserve the engine's terrain, two actual leaders and their formations.
  // Keep a single advancing archer, optionally with infantry and a mage.
  const keep=solo?[1,3,7,8]:[1,2,3,6,7,8]
  g.s.units=g.s.units.filter(u=>keep.includes(u.id))
  // Leave optional neutral treasure encounters out of the contact clock.
  for(const w of g.s.wild??[])Object.assign(w,{phase:'fallen',hp:0})
  if(foe)Object.assign(g.s.units.find(u=>u.id===8),foe)
  return g
}

// Reconstruct the predicted line on an independent public field. Verify
// reachability after each occupancy change and no earlier legal exchange.
function checkLine(live,{id,enemy},r,depth){
  let s=M.v4Visible(live)
  const side=s.units.find(u=>u.id===enemy).side
  function follow(id,p,root=false){
    const q=landings(M,s,id,{root}).find(q=>same(p,q))
    assert.ok(q&&!q.special,'Expected a legal ordinary landing or hold')
    s=place(s,id,q)
  }
  assert.ok(r.n>=1&&r.n<=depth)
  assert.equal(r.line.length,2*r.n-Number(r.side===0))
  assert.ok(same(r.line[0].unit,r.action))
  for(const [i,entry] of r.line.entries()){
    assert.equal(entry.round,live.round+Math.floor(i/2))
    assert.equal(entry.side,i%2?side:0)
    if(i)s=begin(M,s,entry.side,entry.round)
    if(!entry.side){
      follow(id,entry.unit,!i)
      if(r.partner!==null)follow(r.partner,entry.ally)
      else assert.equal(entry.ally,null)
    }else follow(enemy,entry.unit)
    const contact=matrix(M,s).pairs.some(p=>(p.a===id||p.a===r.partner)&&
      (s.side===0?p.forward.legal:p.b===enemy&&p.reverse.potential))
    assert.equal(contact,i===r.line.length-1&&r.contact)
  }
  if(!r.contact)assert.equal(r.n,depth)
}

test('widening covers each ordinary root exactly once regardless of chunk size',t=>{
  const g=fixture(t),v=g.view()
  const ordinary=landings(M,v,original.id,{root:true}).filter(p=>!p.special&&!p.hold)
  const a=widen(M,v,original,{depth:2,chunk:3})
  const b=widen(M,v,original,{depth:2,chunk:23})
  assert.ok(a.rows.length>3)
  assert.equal(a.rows.length+1,ordinary.length)
  assert.deepEqual(a.ref,b.ref)
  for(const row of a.rows){
    assert.ok(ordinary.some(t=>same(row.action,t)))
    assert.deepEqual(row,b.rows.find(t=>same(t.action,row.action)))
  }
})

test('depths 3–5 preserve every ranked root and partner score with and without alpha-beta',t=>{
  const g=fixture(t),live=g.view(),before=structuredClone(live)
  for(const depth of [3,4,5]){
    const limits={depth,roots:2,width:2}
    const full=contactSearch(M,live,original,{...limits,prune:false})
    const pruned=contactSearch(M,live,original,{...limits,prune:true})
    assert.deepEqual(pruned.ranks,full.ranks)
    assert.deepEqual(pruned.focus,full.focus)
    assert.equal(full.stats.cuts,0)
    assert.equal(full.stats.skipped,0)
    assert.ok(pruned.stats.cuts>0&&pruned.stats.skipped>0)
    assert.ok(pruned.stats.nodes<full.stats.nodes)
    assert.equal(pruned.ranks.length,2)
    assert.deepEqual(pruned.ranks.filter(r=>r.original).map(r=>r.action),[original])
    const {partner,alternate}=pruned.focus
    assert.deepEqual(new Set([partner,alternate]),new Set([2,6]))
    for(const r of pruned.ranks){
      assert.ok(Number.isFinite(r.value))
      assert.deepEqual(new Set(r.teams.map(t=>t.partner)),new Set([partner,alternate]))
      assert.equal(r.value,Math.max(...r.teams.map(t=>t.value)))
      assert.equal(r.partner,r.teams[0].partner)
      checkLine(live,pruned.focus,r,depth)
    }
    if(depth===3)assert.ok(pruned.ranks.some(r=>!r.contact))
    if(depth===5){
      const base=pruned.ranks.find(r=>r.original)
      assert.equal(base.partner,alternate)
      assert.ok(base.teams[0].value>base.teams[1].value)
      assert.equal(pruned.ranks[0].original,false)
      assert.ok(pruned.ranks[0].prior>base.prior)
      const a=pruned.ranks[0].action
      g.act(a)
      assert.ok(same(g.s.units.find(u=>u.id===a.id),a))
    }
    assert.deepEqual(live,before)
  }
})

test('first contact stops immediately on our strike or on an opposing reply without a partner',t=>{
  const g=fixture(t,{solo:true,foe:{x:10,y:11}}),live=g.view()
  const result=contactSearch(M,live,original,{depth:5,roots:2,width:1})
  assert.equal(result.focus.partner,null)
  assert.equal(result.focus.alternate,null)
  const base=result.ranks.find(r=>r.original),other=result.ranks.find(r=>!r.original)
  assert.deepEqual([base.n,base.side,base.contact],[1,1,true])
  assert.deepEqual([other.n,other.side,other.contact],[1,0,true])
  for(const r of result.ranks)checkLine(live,result.focus,r,5)
})

test('a mountain blocks a geometrically in-range attack until the opponent moves',t=>{
  const g=fixture(t,{solo:true,foe:{x:5,y:8}}),live=g.view()
  const foe=live.units.find(u=>u.id===8),unit=live.units.find(u=>u.id===3)
  assert.ok(M.distance(original,foe)<=M.stats(unit).reach)
  assert.equal(M.sight(live,original,foe),false)
  const result=contactSearch(M,live,original,{depth:3,roots:2,width:2})
  const base=result.ranks.find(r=>r.original)
  assert.ok(base.line.length>=2)
  checkLine(live,result.focus,base,3)
})

test('unseen enemies cannot trigger search and a route across fog cannot be the original move',t=>{
  const g=fixture(t,{fog:'all'}),map=M.mapOf(g.s)
  const hidden=g.view()
  assert.equal(focus(M,hidden,original),null)
  assert.equal(contactSearch(M,hidden,original),null)
  const p=M.moves(g.s,original.id,false).find(q=>q.path.length>=3)
  const q=p.path[1],i=map.w*q.y+q.x
  g.s.fog=['0'.repeat(i)+'1'+'0'.repeat(map.w*map.h-i-1)]
  const v=g.view(),a={...original,x:p.x,y:p.y}
  assert.ok(focus(M,v,a))
  assert.ok(M.explored(v,p)&&!M.explored(v,q))
  assert.equal(contactSearch(M,v,a),null)
})

test('invalid budgets, unavailable actors and special or illegal original orders fail closed',t=>{
  const v=fixture(t).view()
  for(const limits of [{depth:0},{depth:6},{width:0},{width:5},{roots:1},{roots:25},{depth:2.5}])
    assert.throws(()=>contactSearch(M,v,original,limits),/limits/)
  const special=landings(M,v,original.id,{root:true}).find(p=>p.special)
  assert.ok(special)
  for(const a of [null,{kind:'end'},{...original,id:8},{...original,x:-1},
    {...original,x:special.x,y:special.y},{...original,x:4,y:12}])
    assert.equal(contactSearch(M,v,a),null)
  const actor=v.units.find(u=>u.id===original.id)
  actor.acted=true
  assert.equal(contactSearch(M,v,original),null)
})
