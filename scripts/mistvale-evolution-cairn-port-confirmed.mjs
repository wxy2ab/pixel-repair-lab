// Look only at previously played search maps. Verify the common control
// weights, exact input terrain and per-seat receipts before reuse.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get,pinned} from './mistvale-evolution-cairn-arena.mjs'
import {read,home as archive} from './mistvale-evolution-sally-index.mjs'
import {modes} from './mistvale-evolution-sally-chance.mjs'
import {kernel as mobile} from './mistvale-evolution-sally-pack.mjs'
import {sally,modes as frozen} from './mistvale-evolution-sally-confirmed.mjs'
import {training,kernel,render,standalone,home,file,fitKey} from './mistvale-evolution-cairn-port-core.mjs'
import {responses,shelter} from './mistvale-evolution-cairn-shelter.mjs'
import {checksum} from './mistvale-evolution-ledger-port-bundle.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {inspect} from './mistvale-evolution-cairn-port-games.mjs'

const revision=version([import.meta.url,...['cairn-port-core','cairn-port-games','sally-confirmed',
  'sally-pack','sally-chance','cairn-shelter','cairn-arena','known-forts','toll-eval-control',
  'detach-eval-control'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const run='94dfe1553fcb96726b747c67a83cbb50d2940b256cc4b1e3775988cc8016ee1c'
export const samples=[[49,1772,1],[43,1566,0],[45,1629,0],[43,1567,2],[43,1562,1]]

export function start(M,ctx,spec,record=()=>{}){
  const base=sally(M,ctx,spec,record)
  return spec.defense?shelter(M,ctx,base,spec.model,responses[spec.defense],record):base
}
export function confirmedKernel(){
  assert.deepEqual(frozen.confirmed,{...modes.raider,blind:0})
  const before=kernel(),branch=mobile('raider')
  const mark="spec.attack==='raider'"
  for(const str of [branch,mark])assert.equal(before.split(str).length,2)
  const js=before.replace(branch,()=>mobile('confirmed')).replace(mark,"spec.attack==='confirmed'")
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|checkpoint|replay|winner)\b|\.(?:rng|seed)\b/)
  return js
}
export function pack(name,verify=false,fit=fitKey){
  assert.match(name,/^confirmed(?:\+(?:brace|keep|gather))?$/)
  const prior=training(name.replace('confirmed','raider'),fit)
  const weights={...prior.weights,attack:'confirmed'},body=confirmedKernel()
  const {html,hash}=render(weights,body),js=standalone(weights,body)
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,name,hash,file,source:prior.source,parent:pinned,mode:frozen.confirmed,
    weights:digest(weights),kernel:checksum(body),parameters:checksum(data),html:checksum(html),
    pageBytes:Buffer.byteLength(html),js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'cairn.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {name,key,folder,receipt,weights}
}
export function trainingGame([index,i,seat]){
  assert.ok(Number.isInteger(index)&&index>=43&&index<=63)
  const dir=join(archive,run,'batch-'+index),plan=get(dir,'plan')
  assert.equal(plan.split,'search')
  const key=digest(plan),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual([plan.index,plan.file,plan.revision,plan.weights,plan.modes,summary.key,summary.hash],
    [index,'confirmed',run,pinned,frozen,key,digest(rows)])
  const map=plan.maps.find(t=>t.i===i)
  const row=rows.find(t=>t.i===i&&t.seat===seat)
  assert.ok(map&&row&&map.config.seed>0&&map.config.seed<0x80000000)
  assert.deepEqual([row.players,row.terrain,row.index],[map.config.sides,map.terrain,index])
  const original=read(dir,key,row,'confirmed')
  assert.deepEqual(original.one.data.repairs,[])
  return {index,map,seat,original,key}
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
      if(name==='confirmed')saved=original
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
      assert.equal(stats.blind,0)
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
  return {name:positionals[0]??'confirmed',verify:!!values.verify,fit:values.fit??fitKey,list}
}
if(import.meta.main){
  const {name,verify,fit,list}=cli(),bundle=pack(name,verify,fit)
  console.log(bundle.folder)
  console.log(fixtures(bundle,verify,list).dir)
}
