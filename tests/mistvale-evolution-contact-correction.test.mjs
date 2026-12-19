import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {landings} from '../scripts/mistvale-evolution-contact-field.mjs'
import {matrix} from '../scripts/mistvale-evolution-role-matrix.mjs'
import {contactSearch} from '../scripts/mistvale-evolution-contact-search.mjs'
import {home} from '../scripts/mistvale-evolution-contact-trials.mjs'
import {dir,opponentEngine,readCorrection} from '../scripts/mistvale-evolution-contact-correction.mjs'

function fixture(t){
  t.after(installKnownForts(M))
  const g=open({seed:135,size:3,races:[0,1],fog:'off',victory:'leaders',mode:'war'})
  t.after(()=>g.dispose())
  g.s.units=g.s.units.filter(u=>[1,3,7,8].includes(u.id))
  Object.assign(g.s.units.find(u=>u.id===3),{x:11,y:9,z:0})
  return g
}
const order={kind:'move',id:3,x:12,y:10,z:0}

test('the portable facade shadows just wildlife enumeration on a frozen engine',()=>{
  const wildUnits=()=>[{id:-1}]
  const raw=Object.freeze({wildUnits,wildAt:()=>wildUnits()[0],moves:()=>[]})
  const embed=Function('return ('+opponentEngine.toString()+')')()
  for(const E of [embed(raw),opponentEngine(raw)]){
    assert.equal(Object.getPrototypeOf(E),raw)
    assert.deepEqual(Reflect.ownKeys(E),['wildUnits'])
    assert.equal(E.wildAt,raw.wildAt)
    assert.equal(E.moves,raw.moves)
    assert.deepEqual(E.wildUnits(),[])
    assert.equal(E.wildAt().id,-1)
  }
  assert.equal(raw.wildUnits,wildUnits)
})

test('a reachable neutral guard stays on its tile but is excluded from player exchanges',t=>{
  const g=fixture(t),v=g.view(),before=structuredClone(v),E=opponentEngine(M)
  const s=M.v4Visible(v),post=M.wildUnits(s).find(p=>p.id===-1)
  assert.equal(M.distance(post,s.units.find(u=>u.id===3)),1)
  assert.deepEqual(E.wildAt(s,post),post)
  for(const root of [true,false]){
    const cells=landings(E,s,3,{root})
    assert.ok(cells.length>2)
    assert.deepEqual(cells,landings(M,s,3,{root}))
    assert.ok(!cells.some(p=>!M.distance(p,post)))
  }
  const raw=matrix(M,v),fixed=matrix(E,v)
  assert.ok(raw.pairs.some(p=>p.a===3&&p.b===-1&&p.forward.legal))
  assert.deepEqual(fixed.pairs,raw.pairs.filter(p=>p.b>=0))
  assert.deepEqual(fixed.foes,raw.foes.filter(u=>!u.wild))
  assert.deepEqual(matrix(M,v),raw)
  assert.deepEqual(v,before)
})

test('a forced leaf no longer scores an encounter as damage against an opponent',t=>{
  const g=fixture(t),v=g.view(),E=opponentEngine(M)
  const old=contactSearch(M,v,order,{depth:1}),fixed=contactSearch(E,v,order,{depth:1})
  const menu=t=>t.ranks.map(r=>digest([r.action,r.prior,r.cost])).sort()
  assert.deepEqual(menu(fixed),menu(old))
  assert.equal(old.ranks[0].original,true)
  assert.ok(old.ranks[0].offense>14)
  assert.equal(fixed.ranks[0].original,false)
  assert.equal(fixed.ranks.find(r=>r.original).offense,0)
  for(const guard of g.s.wild)Object.assign(guard,{phase:'fallen',hp:0})
  const clear=g.view()
  assert.deepEqual(contactSearch(E,clear,order,{depth:2}),contactSearch(M,clear,order,{depth:2}))
})

test('sealed diagnostics compare all legal sets and distinguish score changes from new trials',
  {skip:!existsSync(join(dir,'summary.json'))},()=>{
    const {plan,rows,summary,proposals,receipts}=readCorrection()
    const old=packed(join(home,'hard','proposals.json.gz'))
    assert.equal(rows.length,73)
    assert.deepEqual(summary.legal,{checked:66,same:true,destinations:3421})
    assert.equal(summary.scoreChanged.length,13)
    assert.deepEqual(summary.contactChanged,['2-66'])
    const arms=['one','three','five'],changes=[0,0,0],fresh=[],changed=[]
    for(const [i,r] of rows.entries()){
      assert.equal(r.id,plan.tasks[i][0])
      assert.equal(Boolean(old[i]),Boolean(proposals[i]))
      if(!r.offered){
        assert.equal(receipts[i],null)
        continue
      }
      assert.equal(receipts[i].before,receipts[i].after)
      const a=old[i].point.options,b=proposals[i].point.options
      const seen=new Set(Object.values(a).map(digest))
      if(arms.some(k=>digest(a[k])!==digest(b[k])))changed.push(r.id)
      for(const [j,k] of arms.entries()){
        if(digest(a[k])!==digest(b[k]))changes[j]++
        if(!seen.has(digest(b[k])))fresh.push([r.id,k])
        seen.add(digest(b[k]))
      }
    }
    assert.deepEqual(changed,summary.selectedChanged)
    assert.equal(changed.length,7)
    assert.deepEqual(changes,[5,6,5])
    assert.deepEqual(fresh,[['2-26','one'],['2-68','one'],['3-67','three'],['3-120','one'],['7-87','one']])
  })
