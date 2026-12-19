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
import {audit} from './mistvale-evolution-inlet-stranded-replay.mjs'

// Offline counterfactual, not a player policy. The fixed proposed cells
// come from a previously published public-board readiness scan. Play the
// original controller until the live refill inventory is spent. Never
// substitute moves or combat results copied from a replay.
export function split(M,ctx,base,record,spec,order){
  return live=>{
    let driver,entered=false,complete=false,queue=[]
    function fallback(v){
      driver??=base(v)
      return driver.next(v)
    }
    return {next(v=live){
      if(complete||v.round!==9||(!entered&&(v.bag.tailwind||v.commands[0].used)))return fallback(v)
      if(!entered){
        entered=true
        driver=null
        const ready=new Set(spec.actions.map(t=>t.id))
        queue=[...spec.actions,spec.order,...spec.shooters.filter(t=>!ready.has(t.id)).map(t=>{
          const [x,y]=t.cell.split('/').map(Number)
          return {kind:'move',id:t.id,x,y,z:0}
        }),...order.map(id=>({kind:'attack',id,target:spec.lord}))]
      }
      const s=M.v4Visible(v),target=s.units.find(t=>t.side&&t.id===spec.lord&&t.type==='leader')
      const a=queue.shift()
      function stop(reason){
        record({stage:'stop',reason,round:v.round,proposed:a??null})
        complete=true
        return fallback(v)
      }
      if(!a||!target)return stop(a?'eliminated':'complete')
      const u=s.units.find(t=>t.id===a.id&&!t.side)
      if(!u)return stop('missing actor')
      if(a.kind==='move'){
        const route=M.moves(v,a.id,false).find(p=>p.x===a.x&&p.y===a.y&&!p.z&&p.path.every(x=>!s.fog||M.explored(s,x)))
        if(!route)return stop('blocked')
      }else if(a.kind==='order'){
        if(v.commands[0].used||v.commands[0].points<M.commandTypes.charge.cost||!M.recipients(v,a.id,a.order).length)return stop('cannot issue')
      }else{
        const choices=M.stats(u).attacks.map((w,i)=>{
          const q=M.preview(v,u.id,target.id,i)
          return q?{i,...M.exchangeOdds(u,target,q)}:null
        }).filter(Boolean).sort((x,y)=>y.kill-x.kill||y.dealt-x.dealt||x.taken-y.taken)
        if(!choices.length)return stop('cannot attack')
        a.attack=choices[0].i
      }
      ctx.notify({stage:'stranded',action:a,round:v.round,remaining:target.hp})
      return a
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
  const proof=get(join(home,'../inlet-stranded'),'432012-readiness'),{answer}=proof
  const source=join(home,'gap','3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02')
  const stamp=get(source,'map-15'),folder=join(source,String(stamp.i)),p=get(folder,'plan'),{map}=p
  const old=verified(folder,stamp.key,map,null,'base'),seat=0,round=9
  assert.deepEqual([p.split,digest(p),old.link,map.i],['search',stamp.key,proof.link,432012])
  validate([map],'search')
  const methods={bows:[2,[13,14,5]],rider:[2,[5,14,13]],reverse:[2,[14,13,5]],single:[1,[13,14,5]]}
  const plan={revision:version([...sources('mistvale-evolution-inlet-stranded-split.mjs')]),engine:environment(),opponent,split:'search',map,seat,round,proof:digest(proof),methods}
  const key=digest(plan),dir=join(home,'../inlet-stranded/split',key)
  write(dir,'plan',plan,verify)
  console.log(key)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    assert.deepEqual(check(M,map,old.one,null),old.receipt)
    for(const [arm,[n,sequence]]of Object.entries(methods)){
      const spec={lord:answer.lord,...answer.steps[n].peak}
      assert.ok(spec.expected>answer.hp)
      const drive=(...args)=>split(...args,spec,sequence)
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
      const data=one.data,common=prefix(data.trace,old.one.data.trace)
      const orders=one.orders[seat]
      assert.deepEqual([common,orders[0]?.offset,data.hash,receipt.n,data.combat,data.repairs],
        [answer.offset,answer.offset,receipt.hash,data.trace.length,old.one.data.combat,[]])
      for(const z of orders)assert.deepEqual(data.trace[z.offset],[seat,round,z.action])
      const frames=commandFrames(M,map,data,seat,round)
      const {shots,hits,out,dead}=audit(map,seat,data)
      const result=terminal(data,seat)
      const row={arm,sequence,n,spec,link,receipt,control:old.link,common,prefix:digest(data.trace.slice(0,common)),
        result,orders,observations:one.observations,frames,shots,hits,out,dead}
      rows.push(row)
      write(dir,arm,row,verify)
      console.log(arm,result.win,orders.length,result.actions,frames.orders.map(t=>t.usedBy),shots.map(t=>[t.u.id,t.left]),one.observations.map(t=>t.value.reason))
    }
    const summary={key,hash:digest(rows),unique:new Set(rows.map(t=>t.result.hash)).size,
      wins:rows.filter(t=>t.result.win).length,orders:rows.reduce((n,t)=>n+t.result.actions,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
