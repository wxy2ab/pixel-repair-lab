import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root as transfer} from './mistvale-evolution-inlet-ground-intercept-transfer.mjs'
import {root as relay} from './mistvale-evolution-inlet-ground-relay-play.mjs'
import {keepguard} from './mistvale-evolution-inlet-keepguard-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-keepguard-play.mjs')])
export const root=join(home,'..','inlet-keepguard',revision)
export function watch(map,seat,data){
  const game=open(map.config),shots=[],winds=[],ready=[]
  try{
    const id=k=>game.s.units.find(u=>u.type==='leader'&&u.side===k).id
    const ids=[id(0),id(1)]
    for(const [side,r,a] of data.trace){
      const ruler=()=>game.s.units.find(u=>u.id===ids[1-side])
      const hp=()=>ruler()?.hp??0,before=hp(),hit=a.kind==='attack'&&a.target===ids[1-side]
      const u=game.s.units.find(t=>t.id===a.id)
      const from=hit?{id:u.id,type:u.type,x:u.x,y:u.y}:null
      if(a.kind==='use'&&a.item==='tailwind')winds.push({r,side})
      if(a.kind==='end'&&side===seat){
        const ours=game.s.units.find(t=>t.id===ids[seat])
        if(ours)ready.push({r,x:ours.x,y:ours.y,hp:ours.hp,mp:ours.mp,stock:game.view().bag.tailwind??0})
      }
      assert.ok(game.act(a))
      if(hit)shots.push({r,side,...from,before,after:hp()})
    }
    assert.deepEqual(game.result(),data.result)
    const first=shots.find(t=>t.side!==seat)?.r??null
    return {first,shots,winds,ready}
  }finally{game.dispose()}
}
export function compile(){
  const original=get(transfer,'plan'),{key,rows}=get(transfer,'summary')
  const extra=get(relay,'summary')
  assert.deepEqual([digest(original),original.split,original.engine,original.opponent,digest(get(relay,'plan'))],
    [key,'search',environment(),opponent,extra.key])
  const jobs=[7875,432006,7599].map(i=>{
    const m=original.selected.find(t=>t.i===i),refs=rows.filter(t=>t.i===i)
    const all=refs.concat(extra.results.filter(t=>t.i===i))
    assert.equal(all.length,6)
    assert.ok(all.every(t=>!t.y.win&&t.seat===m.seat))
    const known=[...new Set([...m.hashes,...all.map(t=>t.y.hash)])]
    return {...m,known,refs:refs.map(({arm,link,y,q})=>({arm,link,y,q}))}
  })
  return {revision,split:'search',opponent,engine:original.engine,key,relay:extra.key,
    jobs,modes:['escape','sortie','escort']}
}
export function run(verify){
  const plan=compile(),key=digest(plan)
  save(root,'plan',plan,verify)
  console.log(root,key)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const results=[],sources=[]
  try{
    for(const {i,seat,map,refs,known,combat} of plan.jobs){
      const dir=join(root,String(i)),seen=new Set(known)
      for(const [k,t] of refs.entries()){
        const ref=verified(join(transfer,''+i),plan.key,map,seat,t.arm)
        assert.deepEqual([ref.link,terminal(ref.one.data,seat)],[t.link,t.y])
        const source={i,seat,k,arm:t.arm,link:t.link,y:t.y,evidence:watch(map,seat,ref.one.data)}
        save(dir,t.arm,source,verify)
        sources.push(source)
        for(const mode of plan.modes){
          const arm=mode+'-'+k,agent=keepguard(t.q,mode)
          const play=(check,again)=>runOne(M,mask,map,seat,arm,dir,key,agent,check,again)
          const {one,link}=play(verify,false),{data,orders}=one
          const y=terminal(data,seat),novel=!seen.has(y.hash)
          assert.deepEqual([data.combat,data.repairs],[combat,[]])
          for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
          const diff=difference(data.trace,ref.one.data.trace)
          if(diff)assert.ok(diff.now[0]===seat&&diff.now[1]>=6)
          if(y.win)assert.equal(play(true,true).link,link)
          const evidence=watch(map,seat,data),decisions=orders[seat].filter(e=>e.stage==='command/keepguard')
          const row={i,seat,k,q:t.q,mode,arm,link,y,novel,diff,evidence,decisions,recomputed:y.win}
          save(dir,arm,row,verify)
          results.push(row)
          seen.add(y.hash)
          console.log(i,arm,y.win,y.rounds,y.losses,novel,evidence.first,decisions.length)
        }
      }
    }
    save(root,'summary',{key,sources,results},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
