// Offline audit only. This reads outcomes and replays stored commands.
// No controller imports this module or consumes its annotations.
import assert from 'node:assert/strict'
import {join,dirname,basename,relative} from 'node:path'
import {setPriority,constants} from 'node:os'
import {get,home,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {root as source} from './mistvale-evolution-inlet-tide-scout.mjs'
import {root as first} from './mistvale-evolution-inlet-tide-crossing.mjs'
import {root as final} from './mistvale-evolution-inlet-tide-crossing-flank.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const eq=assert.deepEqual
export const root=dirname(final)

export function follow(map,seat,one){
  const game=open(map.config),hits=[],received=[]
  try{
    const {s}=game
    eq(s.rng>>>0,one.data.combat)
    for(const [offset,[k,r,a]] of one.data.trace.entries()){
      eq([game.side,s.round],[k,r])
      const target=a.kind==='attack'&&s.units.find(t=>t.id===a.target&&t.type==='leader')
      const from=target&&s.units.find(t=>t.id===a.id)
      const prior=target&&{offset,r,id:a.id,unit:from.type,from:[from.x,from.y],at:[target.x,target.y],before:target.hp}
      assert.ok(game.act(a))
      if(target){
        const after=s.units.find(t=>t.id===a.target)?.hp??0
        ;(k===seat?hits:received).push({...prior,after})
      }
    }
    eq(game.result(),one.data.result)
    return {hits,received}
  }finally{game.dispose()}
}

export function audit(verify=false){
  const plan=get(final,'plan'),{map,seat}=plan
  eq([plan.split,map.i,seat],['search',432969,0])
  eq([digest(get(source,'summary')),digest(get(first,'summary'))],[plan.source,plan.first])
  const rows=[],unique=new Map()
  function add(dir,key,r,run){
    const {link,one,receipt}=verified(dir,key,map,seat,r.arm)
    eq([link,receipt.hash,receipt.n,receipt.repairs,r.y],[r.link,r.y.hash,r.y.actions,0,terminal(one.data,seat)])
    const id=digest(one.data.trace.filter(([s,t,a])=>a.kind!=='order'))
    eq(id,r.id)
    const {hits,received}=follow(map,seat,one)
    const index=rows.length
    const row={index,run,dir:relative(home,dir).replaceAll('\\','/'),key,arm:r.arm,link,id,y:r.y,
      hits,received,unique:!unique.has(id),confirmed:r.confirmed===true,
      sourceOffset:one.observations.filter(t=>t.value.stage==='crossing').map(t=>t.offset)}
    if(!unique.has(id))unique.set(id,[])
    unique.get(id).push(index)
    rows.push(row)
  }
  for(let pass=1;pass<=6;pass++){
    const d=join(source,'pass-'+pass,map.i+'-'+seat)
    add(d,digest(get(d,'plan')),get(d,'done'),'scout')
  }
  for(const [run,dir] of [['direct',first],['flank',final]]){
    const summary=get(dir,'summary')
    const p=get(dir,'plan')
    eq([summary.key,p.map,p.seat,p.revision],[digest(p),map,seat,basename(dir)])
    if(dir===final)eq(rows.map(t=>t.link),plan.parents)
    for(const r of summary.rows)add(dir,summary.key,r,run)
  }
  const groups=Array.from(unique.values())
  const wins=rows.filter(r=>r.unique&&r.y.win&&r.confirmed).map(t=>t.index)
  const index={split:'search',map,seat,rows,groups,wins,solved:+(wins.length>0),distinct:groups.length}
  save(root,'index',index,verify)
  return index
}

if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const s=audit(process.argv.includes('--verify'))
  console.log(s.rows.length,s.distinct,s.wins,s.wins.map(i=>s.rows[i].hits))
}
