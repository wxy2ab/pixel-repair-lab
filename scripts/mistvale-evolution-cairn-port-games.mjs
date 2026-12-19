// Look only at previously played search maps. Verify the common control
// weights, exact input terrain and per-seat receipts before reuse.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get,pinned} from './mistvale-evolution-cairn-arena.mjs'
import {read,home as archive,runs} from './mistvale-evolution-sally-index.mjs'
import {modes} from './mistvale-evolution-sally-chance.mjs'
import {start,pack,fitKey} from './mistvale-evolution-cairn-port-core.mjs'

const revision=version([import.meta.url,...['cairn-port-core','sally-index','cairn-arena',
  'known-forts','toll-eval-control','detach-eval-control'].map(t=>'mistvale-evolution-'+t+'.mjs')])
// Three visibility levels, plus the earlier board exposing a discrepancy
// between the FFA training host and the actual browser movement menu.
export const samples=[[45,1629,0],[43,1567,2],[43,1562,1],[43,1566,0]]
export function trainingGame([index,i,seat]){
  assert.ok(Number.isInteger(index)&&index>=43&&index<=63)
  const [run]=runs.chance
  const dir=join(archive,run,'batch-'+index),plan=get(dir,'plan')
  assert.equal(plan.split,'search')
  const key=digest(plan),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual([plan.index,plan.file,plan.revision,plan.weights,plan.modes,summary.key,summary.hash],
    [index,'chance',run,pinned,modes,key,digest(rows)])
  const map=plan.maps.find(t=>t.i===i)
  const row=rows.find(t=>t.i===i&&t.seat===seat)
  assert.ok(map&&row&&map.config.seed>0&&map.config.seed<0x80000000)
  assert.deepEqual([row.players,row.terrain,row.index],[map.config.sides,map.terrain,index])
  const original=read(dir,key,row,'raider')
  assert.deepEqual(original.one.data.repairs,[])
  return {index,map,seat,original,key}
}
export function inspect(one,seat){
  const votes=one.observations.map(t=>t.value),orders=one.orders[seat]
  const raids=votes.filter(t=>t.stage==='sally'),plans=votes.filter(t=>t.stage==='shelter')
  return {commands:one.data.trace.filter(t=>t[0]===seat).length,raider:raids.length,
    blind:raids.filter(t=>!t.seen).length,shots:raids.filter(t=>t.reason==='strike').length,
    horns:raids.filter(t=>t.action.kind==='use'&&t.action.item==='skyhorn').length,
    forecasts:plans.length,warnings:plans.filter(t=>t.threats.length>0).length,
    defenses:orders.filter(t=>t.stage==='command/shelter').length}
}
export function fixtures(bundle,verify=false,list=samples){
  const {name,key:packKey,weights,folder}=bundle
  const {intent,shared}=weights
  assert.equal(digest({intent,shared}),pinned)
  const source=list.map(trainingGame)
  const plan={revision,packKey,name,split:'search',
    inputs:source.map(({key,map,seat,original})=>[key,map.i,seat,original.link])}
  const key=digest(plan),dir=join(folder,'games-'+key)
  write(dir,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),games=[]
  try{
    for(const {map,index,seat,original} of source){
      const request=digest([key,map.i,seat,map.terrain,original.link])
      const file=join(dir,'game-'+map.i+'-'+seat+'.json.gz')
      let saved
      if(name==='raider')saved=original
      else{
        if(!verify&&!existsSync(file)){
          const one=game(M,{intent,shared},map,seat,(P,ctx,spec,record)=>start(P,ctx,{...weights,...spec},record))
          assert.equal(one.data.combat,original.one.data.combat)
          assert.deepEqual(one.data.repairs,[])
          const receipt=check(M,map,one,seat)
          compress(file,{request,one,receipt,link:digest([request,one,receipt])})
        }
        saved=packed(file)
        assert.equal(saved.request,request)
        assert.equal(saved.link,digest([request,saved.one,saved.receipt]))
      }
      const {link,one,receipt}=saved
      assert.deepEqual([one.data.terrain,one.data.combat,one.data.repairs],
        [map.terrain,original.one.data.combat,[]])
      assert.deepEqual(check(M,map,one,seat),receipt)
      const stats=inspect(one,seat)
      console.log(name,map.i,seat,JSON.stringify(stats))
      games.push({map,index,seat,stats,key,link,game:one,control:original.link})
    }
  }finally{undo()}
  const rows=games.map(({index,map,seat,stats,link,game,control})=>({index,i:map.i,
    players:map.config.sides,fog:map.config.fog,seat,stats,link,control,hash:game.data.hash}))
  write(dir,'rows',rows,verify)
  write(dir,'summary',{key,packKey,hash:digest(rows),promotion:false},verify)
  return {key,dir,games}
}
export function cli(){
  const {values,positionals}=parseArgs({allowPositionals:true,options:{
    verify:{type:'boolean'},fit:{type:'string'},cases:{type:'string'}}})
  assert.ok(positionals.length<=1)
  const list=values.cases?values.cases.split(',').map(item=>{
    assert.match(item,/^\d+\/\d+\/\d+$/)
    return item.split('/').map(Number)
  }):samples
  return {name:positionals[0]??'raider',verify:!!values.verify,fit:values.fit??fitKey,list}
}
if(import.meta.main){
  const {name,verify,fit,list}=cli(),bundle=pack(name,verify,fit)
  console.log(bundle.folder)
  console.log(fixtures(bundle,verify,list).dir)
}
