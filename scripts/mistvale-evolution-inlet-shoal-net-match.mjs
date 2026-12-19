// Extra matched arms, registered before reading any DEV outcome. Reuse a
// physical game only for the exact same seat, arm, actor and combat stream.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup as parent} from './mistvale-evolution-inlet-shoal-match.mjs'
import {models,common} from './mistvale-evolution-inlet-shoal-study.mjs'
import {decide,predict} from './mistvale-evolution-inlet-shoal-value.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-net-match.mjs')])
const eq=assert.deepEqual
export const root=join(home,'shoal-net-match',revision)
const names=['base','purse','shoal','rules','map','matrix']
const file=(d,k)=>existsSync(join(d,k+'.json'))
export function setup(){
  const previous=parent(),nets=models()
  eq(previous.key,'03b5c630af4103330eeb9f384296d6e6ec2f93d654ec0e5952e6ca96b8d26799')
  eq(digest(get(previous.dir,'plan')),previous.key)
  const plan={revision,series:previous.key,networks:digest(nets),common,names,split:'dev',
    primary:'map vs rules, matrix vs map. Extra paired comparisons on the same frozen panel. All seats. No accepted timeout.',
    secondary:'Each fixed policy vs V13.12, Purse and Shoal. Reuse only identical actions selected at R1.'}
  return {previous,nets,plan,key:digest(plan)}
}
function execute(M,mask,setup,j,verify){
  const {previous:p,key,nets}=setup,{weights:w,maps,routes}=p.config
  const m=maps[j],g=domain(m.config)
  const base=verified(p.dir,p.key,m,null,'base')
  const views=first(M,mask,m,base.one.data)
  const selection=m.seats.map(seat=>{
    const view=views.get(seat),c=scene(m.config,seat)
    const arms={...routes[j][seat]}
    for(const k of names.slice(3))arms[k]=decide(predict(nets[k].model,c,view?.x),common)
    return {seat,offset:view?.offset??null,prefix:view?.prefix??null,board:digest(view?.x??null),arms}
  })
  save(root,'choice-'+j,{key,j,selection},verify)
  const old=[],rows=[]
  for(const {seat,offset,prefix,board,arms} of selection){
    const used=new Map([['base',base]]),results={},links={},combat=base.one.data.combat
    const info={i:m.i,index:m.index,seat,group:g,players:m.players,combat}
    for(const [i,k] of names.entries()){
      const a=arms[k]
      if(!used.has(a)){
        const trial=i<3?verified(p.dir,p.key,m,seat,a):runOne(M,mask,m,seat,a,root,key,
          actor(g,a,{player:w.player,model:w.selector}),verify,false)
        used.set(a,trial)
      }
      const {one,receipt,link}=used.get(a)
      eq([one.data.combat,one.data.repairs,receipt.hash,receipt.repairs],[combat,[],one.data.hash,0])
      if(offset!==null)eq(digest(one.data.trace.slice(0,offset)),prefix)
      else eq(a,'base')
      results[k]=terminal(one.data,seat);links[k]=link
      if(i===2)old.push({...info,routes:routes[j][seat],links:{...links},results:{...results}})
    }
    rows.push({...info,offset,prefix,board,routes:arms,links,results})
  }
  eq(get(p.dir,'done-'+j),{key:p.key,j,hash:digest(old)})
  save(root,'done-'+j,{j,key,hash:digest(rows)},verify)
  return rows
}
export async function run(mode){
  const verify=mode==='verify',status=mode==='status'
  assert.ok(verify||status||mode==='follow')
  const setupData=setup(),{plan,key,previous:p}=setupData
  if(status){
    save(root,'plan',plan,true)
    const completed=p.config.maps.filter((m,j)=>file(root,'done-'+j)).length
    console.log(JSON.stringify({key,completed,alive:alive(root),complete:file(root,'summary')}))
    if(file(root,'summary'))console.log(JSON.stringify(get(root,'summary').all))
    return
  }
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'plan',plan,verify)
    console.log(root,key)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const rows=[]
    for(const j of p.config.maps.keys()){
      if(!verify&&existsSync(join(root,'STOP')))return
      while(!file(p.dir,'done-'+j)){
        assert.ok(!verify&&alive(p.dir),'Upstream match needs resuming')
        await wait(20000)
        if(existsSync(join(root,'STOP')))return
      }
      rows.push(...execute(M,mask,setupData,j,verify||file(root,'done-'+j)))
      if((j+1)%5===0)console.log((j+1)+'/'+p.config.maps.length)
    }
    while(!file(p.dir,'summary')){
      assert.ok(!verify&&alive(p.dir))
      await wait(5000)
    }
    eq(rows.length,1080)
    const summary={key,hash:digest(rows),games:new Set(rows.flatMap(t=>Object.values(t.links))).size,...report(rows,names)}
    const prev=get(p.dir,'summary')
    eq([prev.key,prev.all],[p.key,report(rows,names.slice(0,3)).all])
    save(root,'rows',rows,verify);save(root,'summary',summary,verify)
    console.log(JSON.stringify({games:summary.games,all:summary.all,players:summary.byPlayers}))
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
