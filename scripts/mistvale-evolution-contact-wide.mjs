// Audit the *heuristic* first cut separately from alpha-beta. Project every
// ordinary public landing at depth three with the same two response choices.
// Repeating the original reference in each chunk is a consistency check.
import assert from 'node:assert/strict'
import {contactSearch} from './mistvale-evolution-contact-search.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

const code=p=>[p.x,p.y,p.z??0].join('/')
export function widen(M,view,original,{depth=3,chunk=23}={}){
  assert.ok(Number.isSafeInteger(chunk)&&chunk>=1&&chunk<24)
  const s=M.v4Visible(view),id=original.id
  const legal=landings(M,s,id,{root:true})
  const cells=legal.filter(p=>!p.hold&&!p.special&&code(p)!==code(original))
  const rows=[]
  let ref
  for(let i=0;i<cells.length;i+=chunk){
    const subset=new Set([code(original),...cells.slice(i,i+chunk).map(code)])
    const engine=Object.create(M)
    let root=true
    Object.defineProperty(engine,'moves',{value:(board,who,...args)=>{
      const moves=M.moves(board,who,...args)
      if(!root)return moves
      assert.equal(who,id)
      root=false
      return moves.filter(p=>subset.has(code(p)))
    }})
    const t=contactSearch(engine,view,original,{depth,roots:24})
    assert.ok(t)
    const base=t.ranks.find(a=>a.original)
    if(ref)assert.deepEqual(base,ref)
    ref=base
    for(const r of t.ranks)if(!r.original)rows.push(r)
  }
  assert.equal(rows.length,cells.length)
  assert.equal(new Set(rows.map(r=>code(r.action))).size,cells.length)
  rows.sort((a,b)=>b.value-a.value||b.prior-a.prior||a.cost-b.cost)
  return {ref,rows}
}
export function auditWide(M,view,proposal){
  const {point,trees}=proposal
  const {ref,rows}=widen(M,view,point.original)
  const narrow=trees.three.ranks
  const inside=new Set(narrow.map(t=>code(t.action)))
  const retained=rows.filter(t=>inside.has(code(t.action)))
  assert.equal(retained.length,narrow.length-1)
  assert.equal(rows.length,trees.three.stats.legal-trees.three.stats.special-1)
  const tested=new Set(Object.values(point.options).map(([a])=>code(a)))
  const next=rows.find(t=>!tested.has(code(t.action)))
  const omitted=rows.find(t=>!inside.has(code(t.action)))
  const gap=omitted?omitted.value-Math.max(ref.value,retained[0].value):null
  return {tested:tested.size,count:rows.length+1,retained:retained.length+1,
    ref:ref.value,short:retained[0].value,omitted:omitted?.value??null,gap,
    outside:next?!inside.has(code(next.action)):false,next:next??null}
}
