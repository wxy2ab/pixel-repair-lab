// Search-only, seat zero. Use the first contact on the archived caravan
// trajectory to schedule edits. Tactical decisions see only the live mask.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {assault} from './mistvale-evolution-inlet-closure-assault.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField,lanes,assign} from './mistvale-evolution-detach-lanes.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'

const edits=[{method:'rush',round:44,skip:2},{method:'volley',round:45,skip:0}]
function focus(M,ctx,ordinary,method){
  const P=masked(visible(M))
  return live=>{
    let rest,previous
    const moved=new Set()
    function next(v){
      const s=P.v4Visible(v)
      const t=s.units.find(u=>u.side&&u.type==='leader'&&u.hp>0&&(!s.fog||P.explored(s,u)))
      if(!t)return
      const shots=assign(lanes(P,s,t,publicField(P,s),true).filter(e=>
        (e.p.hold?P.preview(s,e.id,t.id,e.attack):!moved.has(e.id)&&e.p.cost>0&&e.p.path?.length)&&
        (method==='rush'||e.loss<=.25)))
      if(!shots.length)return
      // Only spend a currently available command reaching a real shooter.
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=P.commandTypes.charge.cost){
        const boosts=s.units.filter(u=>!u.side&&u.hp>0).map(u=>{
          const affected=P.recipients(s,u.id,'charge')
          return {id:u.id,n:shots.filter(e=>affected.some(a=>a.id===e.id)).length}
        }).sort((a,b)=>b.n-a.n)
        if(boosts[0]?.n)return {kind:'order',order:'charge',id:boosts[0].id}
      }
      const priority=e=>e.value+20*Number(e.id===previous)+(method==='volley'?8:1)*Number(e.p.hold)
      const e=shots.sort((a,b)=>priority(b)-priority(a)||a.id-b.id)[0]
      if(e.p.hold)return {kind:'attack',id:e.id,target:t.id,attack:e.attack}
      moved.add(e.id)
      previous=e.id
      return P.v11Orders.move(s.units.find(u=>u.id===e.id),e.p)
    }
    return {next(v=live){
      const action=!rest&&next(v)
      if(action){
        ctx.notify({stage:'focus',why:method,round:v.round,action})
        return action
      }
      rest??=ordinary(v)
      return rest.next(v)
    }}
  }
}
function experiment(build,{method,round,skip}){
  return (M,ctx,base,record)=>{
    const ordinary=build(M,ctx,base,record)
    const pressure=focus(M,ctx,ordinary,method)
    const attack=assault(M,ctx,pressure,method)
    return live=>{
      if(live.round<round||live.round>46)return ordinary(live)
      const before=live.round===round?skip:0
      let driver=before?ordinary(live):null,n=0
      return {next(v=live){
        if(n++===before)driver=attack(v)
        return driver.next(v)
      }}
    }
  }
}
export function run(verify=false){
  const raw=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc')
  const p=get(raw,'map-76'),path=join(raw,'7611'),original=get(path,'plan'),rows=get(path,'rows')
  const {map,group}=original,source=get(raw,'plan')
  assert.deepEqual([p.key,p.hash,p.i,original.split,source.split,group],
    [digest(original),digest(rows),7611,'search','search','eliminate/limited/2'])
  assert.ok(map.i===7611&&map.config.seed>0&&map.config.seed<0x80000000)
  const old=verified(path,p.key,map,0,'caravan')
  assert.equal(rows[0].links.caravan,old.link)
  const spec={revision:version([...sources('mistvale-evolution-inlet-breach-caravan.mjs')]),
    split:'search',map,seat:0,root:p.key,link:old.link,edits}
  const key=digest(spec),dir=join(home,'breach-caravan',key)
  const release=verify?()=>{}:lock(dir),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    write(dir,'plan',spec,verify)
    assert.deepEqual(check(M,map,old.one,0),old.receipt)
    const build=actor(group,'caravan',source.config)
    const tests=[]
    console.log(JSON.stringify({key,from:terminal(old.one.data,0)}))
    for(const edit of edits){
      const driver=experiment(build,edit)
      const {one,link,receipt}=runOne(M,mask,map,0,edit.method,dir,key,driver,verify,verify)
      const {data,orders}=one,ref=old.one.data
      const offset=ref.trace.findIndex(([k,r])=>!k&&r===edit.round)+edit.skip
      assert.ok(offset>=0)
      assert.deepEqual([data.combat,data.repairs,data.trace.slice(0,offset)],[ref.combat,[],ref.trace.slice(0,offset)])
      for(const e of orders[0])assert.deepEqual(data.trace[e.offset],[0,e.round,e.action])
      const first=data.trace.findIndex((e,i)=>JSON.stringify(e)!==JSON.stringify(ref.trace[i]))
      const changes=orders[0].filter(e=>['command/focus','command/assault'].includes(e.stage))
      assert.ok(changes.length&&changes[0].offset>=offset&&first>=offset)
      assert.deepEqual(check(M,map,one,0),receipt)
      const outcome=terminal(data,0)
      if(outcome.win&&!verify)assert.equal(digest(one),digest(game(M,mask,map,0,driver)))
      const report={edit,offset,first,changes:changes.map(e=>[e.offset,e.stage,e.action.kind,e.action.id]),
        outcome,link,result:data.result}
      tests.push(report)
      console.log(JSON.stringify(report))
    }
    write(dir,'summary',{key,tests},verify||existsSync(join(dir,'summary.json')))
  }finally{mask.close();undo();release()}
}
if(import.meta.main){
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv.includes('--verify'))
}
