// One fixed development experiment. No trainer imports this arena. Hide
// all outcomes until every assigned seat and its control has replayed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync,readdirSync} from 'node:fs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {summarize} from './mistvale-evolution-inlet-ladder-arena.mjs'
import {runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {queue} from './mistvale-rl-options-panel.mjs'
import {frozen,pinned,compete,replay,compare} from './mistvale-rl-options-game.mjs'
const eq=assert.deepEqual
const source=()=>version([...sources('mistvale-rl-options-arena.mjs')].sort())
export const revision=source()
export const root=join(home,'../rl','options-arena-'+revision)
const stopped=()=>existsSync(join(root,'STOP'))
export function status(){
  const ls=d=>existsSync(d)?readdirSync(d):[]
  return {root,alive:alive(root),done:ls(root).filter(k=>/^done-\d+\.json$/.test(k)).length,maps:360,
    games:ls(join(root,'games')).filter(k=>k.endsWith('.json.gz')).length,required:1440,
    complete:existsSync(join(root,'report.json')),stop:stopped()}
}
function setup(){
  const {key,maps}=queue(),policy=frozen()
  eq(key,'189058b798b2d059b057e2ceac85d0f249cb91d79948b8e050b3adaa275ef2b6')
  eq([maps.length,new Set(maps.map(m=>m.terrain)).size],[360,360])
  for(const n of [2,3,4])eq(maps.filter(m=>m.players===n).length,120)
  const plan={revision,split:'dev',panel:key,maps:digest(maps),release,frozen:pinned,engine:environment(),targets:[.7,.5,.4],
    protocol:'Frozen Options, Harbor and Duet vs all Shoal. Native replay with no repairs. One seat at a time from R1. No interim scoring, feedback or replacements.'}
  return {maps,plan,policy}
}
function record(rt,key,m,seat,policy,mode){
  const arm=seat===null?'control':'candidate',dest=path(root,m,seat,arm),fresh=!existsSync(dest)
  const play=()=>compete(rt,m,policy,seat)
  if(fresh){
    eq(mode,'--run')
    const disk=statfsSync(root)
    assert.ok(disk.bavail*disk.bsize>5*1024**3,'Insufficient space')
    const one=play(),receipt=replay(rt,m,policy,seat,one)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(dest,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(root,key,m,seat,arm)
  eq([item.receipt.repairs,item.one.data.repairs],[0,[]])
  if(!fresh)eq(replay(rt,m,policy,seat,item.one),item.receipt)
  if(mode==='--replay')eq(digest(play()),digest(item.one))
  return item
}
function worker(rt,maps,policy,key){
  return ({j,mode})=>{
    if(stopped()&&mode==='--run')return null
    const m=maps[j],control=record(rt,key,m,null,policy,mode),rows=[]
    for(const seat of m.seats){
      if(stopped()&&mode==='--run')return null
      const alt=record(rt,key,m,seat,policy,mode)
      const change=compare(m,seat,control.one,alt.one)
      const data={first:change.offset,switched:change.switch}
      const links={shoal:control.link,candidate:alt.link}
      const results={shoal:terminal(control.one.data,seat),candidate:terminal(alt.one.data,seat)}
      rows.push({i:m.i,players:m.players,seat,...data,links,results,routes:{shoal:'shoal',candidate:'candidate'}})
    }
    const proof={key,j,i:m.i,count:rows.length+1,links:digest(rows.map(t=>t.links))}
    save(root,'done-'+j,proof,mode!=='--run')
    return {proof,rows}
  }
}
export function final(maps,all,plan){
  const base=summarize(all,maps)
  eq([base.games,base.all.n,base.all.maps],[1440,1080,360])
  const rows=all.flatMap(t=>t.rows)
  const players=base.players.map((t,i)=>{
    const group=rows.filter(r=>r.players===i+2)
    const switched=group.filter(r=>r.switched).length
    return {...t,switched,target:plan.targets[i],met:t.candidateRate>=plan.targets[i]}
  })
  return {...base,players,goals:players.every(t=>t.met),positive:base.all.interval[0]>0,promoted:false}
}
export function run(mode){
  assert.ok(['--run','--verify','--replay'].includes(mode))
  const verify=mode!=='--run',unlock=lock(root)
  let rt
  try{
    const {maps,plan,policy}=setup()
    eq(source(),revision)
    save(root,'plan',plan,verify)
    save(root,'assignment',{plan,maps,policy},verify)
    console.log(JSON.stringify(status()))
    rt=runtime()
    const execute=worker(rt,maps,policy,digest(plan)),all=[]
    for(let j=0;j<maps.length;j++){
      const data=execute({j,mode})
      if(!data)return status()
      all.push(data)
      if(all.length%12===0)console.log(JSON.stringify(status()))
    }
    eq(source(),revision)
    eq(setup(),{maps,plan,policy})
    const seal={plan:digest(plan),maps:maps.length,proof:digest(all.map(t=>t.proof)),rows:digest(all.flatMap(t=>t.rows))}
    const report=final(maps,all,plan)
    save(root,'seal',seal,verify)
    save(root,'rows',all.flatMap(t=>t.rows),verify)
    save(root,'report',{seal,...report},verify)
    return status()
  }finally{try{rt?.close()}finally{unlock()}}
}
if(import.meta.main){
  const mode=process.argv[2]
  console.log(JSON.stringify(mode==='--status'?status():run(mode)))
}
