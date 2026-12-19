import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {open} from './mistvale-v138-ffa.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {intercept} from './mistvale-evolution-inlet-ground-intercept-policy.mjs'

const inputs={
  play:'0e1a588b0e44bec1a9ff4b720d9f057d40ac1a2e5fa43d2c0e794a2e7996a297/pair-2',
  rescue:'0f4252a2eaf723bd7f6f32618c2fdd0d554555dfde584fe54cd470d86d58bc77/pair-2',
  retime:'7fd9fded4b090e8cbc32c58736a0f3f44ca2ad7341e2adcc6fbaa3b69a7c3c6f',
  line:'ceb78d1ba158ab3105589541694876705fc7a5a269537a2720a4c1455db3022d',
  counter:'caa8109d5939caea01a6a4f480b7a041175df43966f0c5ba64f8b3cdab9159cd'
}
const revision=version([...sources('mistvale-evolution-inlet-ground-intercept.mjs')])
export const root=join(home,'..','inlet-ground-intercept',revision)
const i=432537,seat=1,source=join(home,'ground-counter',inputs.counter)

// Offline evidence only. Neither the replay nor the enemy id is given to the player.
export function wounds(map,data){
  const game=open(map.config),hits=[]
  try{
    const id=game.s.units.find(u=>u.side!==seat&&u.type==='leader').id
    const health=()=>game.s.units.find(u=>u.id===id)?.hp??0
    for(const [side,round,a] of data.trace){
      assert.deepEqual([game.side,game.s.round],[side,round])
      const before=health()
      assert.ok(game.act(a))
      const after=health()
      if(after<before)hits.push({round,actor:a.id,before,after})
    }
    assert.deepEqual(game.result(),data.result)
    return hits
  }finally{game.dispose()}
}
export function scan(){
  const prior=get(source,'plan'),{stamp,results}=get(source,'summary')
  assert.deepEqual([prior.split,digest(prior)],['search',stamp])
  const {map,combat,hashes}=prior.jobs.find(t=>t.map.i===i&&t.map.seat===seat)
  const parents=results.filter(t=>t.i===i&&t.seat===seat)
  const expected=new Set([...hashes,...parents.map(t=>t.y.hash)])
  assert.equal(expected.size,30)
  const unique=new Map(),data=new Map()
  for(const [name,id] of Object.entries(inputs)){
    const dir=join(home,'ground-'+name,id,String(i),'games')
    for(const file of readdirSync(dir).sort()){
      const arm=/^432537-(?:all|1)-([a-z0-9-]+)\.json\.gz$/.exec(file)?.[1]
      if(!arm)continue
      const {one,request,link,receipt}=JSON.parse(gunzipSync(readFileSync(join(dir,file))))
      const d=one.data,y=terminal(d,seat)
      assert.deepEqual([digest([request,one,receipt]),d.combat,d.repairs,y.win,expected.has(y.hash)],[link,combat,[],false,true])
      if(!unique.has(y.hash))unique.set(y.hash,{y,hits:wounds(map,d),aliases:[]})
      unique.get(y.hash).aliases.push({arm,link})
      data.set(arm,d)
    }
  }
  assert.deepEqual(new Set(unique.keys()),expected)
  const candidates=parents.filter(t=>t.p.kind==='team'&&unique.get(t.y.hash).hits.some(h=>h.after<=5))
  const variants=candidates.flatMap(t=>{
    const q=t.p.q,mode=q.hire?'squad':'focus'
    const p={parent:t.arm,link:t.link,q,mode}
    return [{...p,at:t.p.at},{...p,at:t.p.at,mode:'ranged'},p]
  })
  for(const t of candidates)assert.ok(unique.get(t.y.hash).aliases.some(a=>a.arm===t.arm&&a.link===t.link))
  return {plan:{revision,stamp,inputs,split:'search',map,combat,engine:environment(),opponent,variants},prior:[...unique.values()],data}
}
export function run(verify=false){
  const {plan,prior,data}=scan(),key=digest(plan),{map,variants}=plan
  save(root,'plan',plan,verify)
  save(root,'prior',prior,verify)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),results=[],seen=new Set(prior.map(t=>t.y.hash))
  console.log(root)
  try{
    for(const [j,p] of variants.entries()){
      const arm='intercept-'+j,agent=intercept(p)
      const play=(check,recompute)=>runOne(M,mask,map,seat,arm,root,key,agent,check,recompute)
      const {one,link}=play(verify,false)
      const d=one.data,y=terminal(d,seat),novel=!seen.has(y.hash)
      assert.deepEqual([d.combat,d.repairs],[plan.combat,[]])
      for(const e of one.orders[seat])assert.deepEqual(d.trace[e.offset],[seat,e.round,e.action])
      const diff=difference(d.trace,data.get(p.parent).trace)
      if(diff){
        assert.equal(diff.now[0],seat)
        assert.ok(p.at?diff.now[1]===p.at:diff.now[1]>p.q.until)
      }
      const signal=one.orders[seat].find(e=>e.stage==='command/intercept')??null
      if(signal)assert.deepEqual(d.trace[signal.offset],[seat,signal.round,signal.action])
      if(y.win)assert.equal(play(true,true).link,link)
      const row={i,seat,arm,p,signal,diff,y,link,novel,hits:wounds(map,d),recomputed:y.win}
      save(root,arm,row,verify)
      seen.add(y.hash)
      results.push(row)
      console.log(arm,p.parent,p.mode,y.win,y.rounds,novel,row.hits)
    }
    save(root,'summary',{key,prior:digest(prior),results},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
