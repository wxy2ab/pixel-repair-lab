// Native V13.12 openings. Capture a checkpoint before creating the
// requested seat's driver, never while it holds an unissued command.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

function drivers(M,mask,memories,seat,factory,out,offset){
  return memories.map((memory,k)=>{
    const rival={...M.v1312Model,memory},base=v=>M.v1312Turn(v,rival)
    if(k!==seat||!factory)return mask.wrap(base)
    const ctx={fallback:base,notify:e=>{
      assert.ok(e&&typeof e.stage==='string'&&e.action)
      out.orders.push({...structuredClone(e),stage:'command/'+e.stage,offset:offset+out.trace.length})
    }}
    const record=value=>out.observations.push({offset:offset+out.trace.length,value})
    const turn=factory(M,ctx,base,record)
    return mask.wrap(checked(M,ctx,turn,()=>assert.fail('Invalid order')))
  })
}

const orphaned=s=>!s.units.some(u=>!u.side&&u.type==='leader')
// Same turn lifecycle as v138-ffa.play. A budget counts commands from
// every physical seat including end. No lookahead into the next command.
function advance(g,players,trace,limit,beforeTurn){
  const {s}=g
  while(s.phase==='playing'&&trace.length<limit){
    const k=g.side
    if(beforeTurn?.(k,s.round))break
    const initial=g.view()
    let orphan=orphaned(initial),turn=orphan?remnant():players[k](initial)
    if(orphan)g.remnantTurns[k]++
    for(let j=0;;j++){
      if(j>=512)throw Error('Unbounded FFA turn')
      const v=j?g.view():initial,a=turn.next(v)
      trace.push([k,v.round,a])
      assert.ok(g.act(a))
      if(s.phase!=='playing'||g.side!==k||a.kind==='end'||trace.length===limit)break
      if(!orphan&&orphaned(s)){
        orphan=true
        g.remnantTurns[k]++
        turn=remnant()
      }
    }
  }
}

export function prepare(M,mask,map,seat,rounds){
  assert.deepEqual(map.seats,map.config.races.map((_,j)=>j))
  assert.ok(map.seats.includes(seat),'Invalid physical seat')
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000,'SEARCH opening only')
  const wanted=new Set(rounds)
  assert.ok(wanted.size&&[...wanted].every(r=>Number.isSafeInteger(r)&&r>=2&&r<=10),'Expected rounds 2-10')
  const last=Math.max(...wanted),cuts=new Map(),offsets=new Map(),prefix=[]
  const g=open(map.config)
  let closed=false
  function close(){
    if(closed)return
    closed=true
    cuts.clear()
    g.dispose()
  }
  try{
    g.s.rng=g.s.rng>>>0
    const view=g.view
    assert.equal(digest(M.mapOf(view()).tiles),map.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const memory=map.seats.map(()=>({}))
    advance(g,drivers(M,mask,memory),prefix,Infinity,(k,r)=>{
      if(r>last)return true
      if(k!==seat||!wanted.has(r)||cuts.has(r))return false
      const offset=prefix.length
      offsets.set(r,offset)
      // The game snapshot includes private inventories, fog, economy and
      // combat streams. The per-player V13.12 memories live outside it.
      cuts.set(r,{point:g.snapshot(),saved:structuredClone(memory),offset})
      return r===last
    })
    function run(round,driver,limit=Infinity){
      assert.ok(!closed,'Closed fork')
      assert.ok(cuts.has(round),'Unreached round')
      assert.ok(driver==null||typeof driver==='function','Invalid driver factory')
      assert.ok(limit===Infinity||Number.isSafeInteger(limit)&&limit>=0,'Invalid command budget')
      const out={trace:[],orders:[],observations:[]}
      if(!limit)return out
      const {point,saved,offset}=cuts.get(round)
      g.restore(point)
      const players=drivers(M,mask,structuredClone(saved),seat,driver,out,offset)
      advance(g,players,out.trace,limit)
      if(g.s.phase!=='playing')out.result=g.result()
      return out
    }
    return {prefix,offsets,run,close}
  }catch(err){close();throw err}
}
