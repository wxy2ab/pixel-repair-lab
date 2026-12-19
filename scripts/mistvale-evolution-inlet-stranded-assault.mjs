// A single targeted SEARCH experiment. No map features, command offset,
// prior actions or archived outcomes enter the active controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {assault} from './mistvale-evolution-inlet-closure-assault.mjs'
import {audit} from './mistvale-evolution-inlet-stranded-replay.mjs'

export function engage(M,ctx,base,mode,when,round){
  const straight=assault(M,ctx,base,mode)
  return live=>{
    if(live.round!==round)return base(live)
    if(when==='start')return straight(live)
    assert.equal(when,'ready')
    let attached,normal
    return {next(v=live){
      if(attached)return attached.next(v)
      // A failed probe never starts the real base or changes its memory.
      // Post-intervention fallback plans afresh on the current view.
      const spare=view=>attached?base(view):{next(){return undefined}}
      const probe=assault(M,ctx,spare,mode)(v)
      const candidate=probe.next(v)
      if(candidate){
        attached=probe
        return candidate
      }
      normal??=base(v)
      return normal.next(v)
    }}
  }
}
function commandFrames(M,map,data,seat,round){
  const arena=open(map.config)
  const orders=[],strikes=[],refills=[]
  let first=null
  try{
    arena.s.rng=arena.s.rng>>>0
    for(const [offset,[k,r,a]]of data.trace.entries()){
      const track=k===seat&&r===round,s=arena.s
      const unit=id=>s.units.find(t=>t.id===id)
      const at=u=>[u.id,u.type,u.x,u.y,u.hp]
      if(track&&!first)first={offset,own:s.units.filter(t=>!t.side).map(at),visible:arena.view().units.filter(t=>t.side&&t.type==='leader').map(at),bag:{...s.bag}}
      if(track&&a.kind==='order')orders.push({offset,action:a,pool:s.commands[0].points,group:M.recipients(s,a.id,a.order).map(at)})
      if(track&&a.kind==='use')refills.push({offset,action:a})
      if(track&&a.kind==='attack'&&unit(a.target)?.type==='leader'){
        const t=unit(a.target),u=unit(a.id)
        const hit={offset,actor:at(u),target:at(t),boost:u.order??null}
        assert.ok(arena.act(a))
        hit.left=t.hp
        strikes.push(hit)
      }else assert.ok(arena.act(a))
    }
  }finally{arena.dispose()}
  for(const o of orders){
    const members=new Set(o.group.map(x=>x[0]))
    o.usedBy=strikes.filter(t=>t.offset>o.offset&&members.has(t.actor[0])).map(t=>t.actor[0])
    if(o.action.order==='charge')for(const t of strikes.filter(t=>t.offset>o.offset))
      assert.equal(members.has(t.actor[0]),t.boost==='charge')
  }
  return {first,orders,strikes,refills}
}
export function run(verify=false){
  const moduleHash=createHash('sha256').update(readFileSync(new URL('./mistvale-evolution-inlet-closure-assault.mjs',import.meta.url))).digest('hex')
  assert.equal(moduleHash,'bd4b604e4393b5dba1b8c73931426caf3231cc1c7081f626a956d4b4eade3fff')
  const folder=join(home,'gap','3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02')
  const stamp=get(folder,'map-15'),source=join(folder,String(stamp.i)),p=get(source,'plan'),{map}=p,seat=0,round=9
  assert.deepEqual([stamp.key,digest(get(source,'rows')),map.i,p.split],[digest(p),stamp.hash,432012,'search'])
  validate([map],'search')
  const control=verified(source,stamp.key,map,null,'base')
  assert.equal(get(source,'rows')[seat].links.base,control.link)
  const spec={revision:version([...sources('mistvale-evolution-inlet-stranded-assault.mjs')]),map,moduleHash,
    split:'search',opponent,engine:environment(),control:control.link,round,seat,modes:['volley','rush'],when:['start','ready']}
  const key=digest(spec),dir=join(home,'../inlet-stranded/assault',key)
  write(dir,'plan',spec,verify)
  console.log(key)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    const old=control.one.data
    assert.deepEqual(check(M,map,control.one,null),control.receipt)
    function collect(name,entry){
      const {one,link,receipt}=entry,d=one.data
      const common=prefix(old.trace,d.trace),orders=one.orders[seat]
      for(const t of orders)assert.deepEqual([t.round,t.stage,d.trace[t.offset]],[round,'command/assault',[seat,round,t.action]])
      if(!orders.length)assert.deepEqual(d.trace,old.trace)
      else assert.ok(common>=orders[0].offset)
      assert.deepEqual([old.combat,d.hash,d.trace.length,d.repairs],[d.combat,receipt.hash,receipt.n,[]])
      const frames=commandFrames(M,map,d,seat,round)
      assert.deepEqual(d.trace.slice(0,frames.first.offset),old.trace.slice(0,frames.first.offset))
      const {hits,shots,dead,out}=audit(map,seat,d)
      const row={name,link,result:terminal(d,seat),common,orders,frames,shots,hits,dead,out}
      rows.push(row)
      write(dir,name,row,verify)
      console.log(name,common,orders.length,out,row.result.win,frames.orders.map(t=>t.usedBy),frames.strikes.map(t=>[t.actor[0],t.left]))
    }
    collect('base',control)
    for(const when of spec.when)for(const mode of spec.modes){
      const name=when+'-'+mode
      const drive=(P,ctx,base)=>engage(P,ctx,base,mode,when,round)
      collect(name,runOne(M,mask,map,seat,name,dir,key,drive,verify,false))
    }
    const summary={key,hash:digest(rows),unique:new Set(rows.map(t=>t.result.hash)).size,
      wins:rows.filter(t=>t.result.win).length,orders:rows.slice(1).reduce((n,t)=>n+t.result.actions,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
