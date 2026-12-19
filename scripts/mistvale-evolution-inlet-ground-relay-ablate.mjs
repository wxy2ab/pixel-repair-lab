// Post-hoc development controls. Each starts on turn one and diverges only
// at a public decision in the final attack. No stored action is replayed
// into a controller, and the comparison prefix is checked afterwards.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {relay} from './mistvale-evolution-inlet-ground-relay-policy.mjs'
import {root as source,compile} from './mistvale-evolution-inlet-ground-relay-play.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-relay-ablate.mjs')])
export const root=join(source,'control-'+revision)
export function cut(q,phase,mode){
  return (M,ctx,base,record)=>{
    let proposal,stopped=false
    const buffer={...ctx,notify:e=>{proposal=e}}
    const original=relay(q,'strict')(M,buffer,base,record)
    return v=>{
      if(stopped)return base(v)
      let driver=original(v)
      return {next(live=v){
        proposal=null
        let order=driver.next(live)
        if(!stopped&&proposal?.stage==='relay'&&proposal.phase===phase){
          stopped=true
          record({stage:'control',phase,mode,round:live.round})
          if(mode==='delegate')driver=base(live)
          proposal=null
          order=driver.next(live)
        }
        if(proposal)ctx.notify(proposal)
        return order
      }}
    }
  }
}
export function outcomes(map,seat,data){
  const game=open(map.config),rows=[]
  try{
    const lord=game.s.units.find(u=>u.type==='leader'&&u.side!==seat).id
    const hp=()=>game.s.units.find(u=>u.id===lord)?.hp??0
    for(const [k,r,a] of data.trace){
      const hit=k===seat&&a.kind==='attack'&&a.target===lord
      const before=hp(),actor=hit&&game.s.units.find(u=>u.id===a.id)
      const at=actor&&{id:actor.id,x:actor.x,y:actor.y,type:actor.type}
      assert.ok(game.act(a))
      if(hit)rows.push({r,...at,before,after:hp()})
    }
    assert.deepEqual(game.result(),data.result)
    return rows
  }finally{game.dispose()}
}
export function run(check=false){
  const parent=compile(),summary=get(source,'summary')
  assert.equal(digest(parent),summary.key)
  const main=summary.results.find(t=>t.i===432009&&t.arm==='strict-1')
  assert.ok(main.y.win&&main.recomputed)
  const {i,seat,q}=main,{map}=parent.jobs.find(t=>t.i===i)
  const {one:ref,link}=verified(join(source,String(i)),summary.key,map,seat,main.arm)
  assert.equal(link,main.link)
  const hits=outcomes(map,seat,ref.data)
  const jobs=[['supply','delegate'],['charge','delegate'],['charge','omit']]
  const plan={revision,split:'search',usage:'post-hoc',source:summary.key,map,seat,q,link,hits,jobs}
  const key=digest(plan)
  save(root,'plan',plan,check)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),results=[]
  try{
    console.log(root,hits)
    for(const [phase,mode] of jobs){
      const arm=phase+'-'+mode,agent=cut(q,phase,mode)
      const play=(verify,again)=>runOne(M,mask,map,seat,arm,root,key,agent,verify,again)
      const {one,link}=play(check,false),y=terminal(one.data,seat)
      const expected=ref.orders[seat].find(t=>t.stage==='command/relay'&&t.phase===phase)
      const event=one.observations.find(t=>t.value.stage==='control')
      assert.equal(event.offset,expected.offset)
      const diff=difference(one.data.trace,ref.data.trace)
      if(diff)assert.ok(diff.offset>=event.offset)
      const hits=outcomes(map,seat,one.data)
      if(y.win)assert.equal(play(true,true).link,link)
      const row={i,seat,arm,link,y,hits,event,diff,recomputed:y.win}
      save(root,arm,row,check)
      results.push(row)
      console.log(arm,y.win,y.rounds,y.losses,diff?.offset,hits.length)
    }
    save(root,'summary',{key,results},check)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
