// node scripts/replay-mistvale-v139.mjs --verify
// Compare the unmodified game engine with the archived accelerated runs.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {M} from './mistvale-v139-runtime.mjs'
import {episode} from './learn-mistvale-v139.mjs'
import {released} from './calibrate-mistvale-v139.mjs'
import {battle,load} from './arena-mistvale-v139.mjs'
import {panel,json,trainJob,schedule} from './mistvale-v139-data.mjs'

const skills=new Set(['buff','debuff','heal'])
const formations=new Set(['pincer','screen','crossfire','aura','volley'])
// Compare in archive format, omitting undefined fields just as save() does.
// Never print a complete episode, board, weight array or command stream.
function same(actual,archived,label){
  const a=JSON.stringify(actual)??'undefined',b=JSON.stringify(archived)??'undefined'
  if(a===b)return
  let i=0
  while(a[i]===b[i])i++
  const excerpt=s=>s.slice(Math.max(0,i-32),i+64)
  throw Error(label+' mismatch at '+i+' (native '+excerpt(a)+', archive '+excerpt(b)+')')
}
function samples(games){
  const entries=games.map(t=>{
    const all=new Set(),full=new Set()
    for(const g of t.groups)for(const r of g.rows){
      all.add(r.arm)
      if(g.full)full.add(r.arm)
    }
    return {t,all,full}
  })
  const has=(set,kinds)=>[...set].some(k=>kinds.has(k))
  const picks=[]
  for(const [primary,other] of [[skills,formations],[formations,skills]]){
    // Prefer full branches of the requested family, ideally with both
    // families in one episode. Fall back to another map if absent.
    const score=({full,all})=>8*has(full,primary)+4*has(all,primary)+
      2*has(full,other)+has(all,other)
    const remaining=entries.filter(e=>!picks.some(t=>t.terrainHash===e.t.terrainHash))
    const best=remaining.sort((a,b)=>score(b)-score(a)||a.t.i-b.t.i)[0]
    if(!best)throw Error('Expected two distinct training maps')
    picks.push(best.t)
  }
  // Keep the empty-candidate path reproducible as well. Such games are
  // included in the dataset and should never enter the shuffle loop.
  if(games[0]?.groups.length===0)picks.push(games[0])
  return picks
}
function training(epoch){
  const key='train/'+epoch
  const weights=epoch===1?null:json('fit/'+(epoch-1)).weights
  for(const saved of samples(panel(key))){
    const name=key+'/'+saved.i
    const live=episode(trainJob(epoch,saved.i),epoch,weights)
    same(live.root.hash,saved.root.hash,name+'/root/hash')
    same(live.root.result,saved.root.result,name+'/root/result')
    same(live.groups.length,saved.groups.length,name+'/groups')
    let full=0,short=0
    for(const [i,g] of saved.groups.entries()){
      const group=live.groups[i],label=name+'/turn-'+g.round
      same(group.rows.length,g.rows.length,label+'/arms')
      for(const [j,r] of g.rows.entries()){
        const test=group.rows[j],arm=label+'/'+r.arm
        if(g.full){
          same(test.hash,r.hash,arm+'/hash')
          same(test.result,r.result,arm+'/result')
          full++
        }else short++
        // Short continuations archive the plan and two turn outcomes
        // instead of a terminal result and full command hash.
        same(test,r,arm)
      }
    }
    same(live,saved,name)
    console.log('verified',name,'full',full,'short',short,live.root.hash)
  }
}
function arena(key,digest){
  const name=key+'/final',games=panel(name)
  same(digest,json(name).digest,name+'/digest')
  const index=games.findIndex(t=>t.trace.some(p=>p.name!=='base'))
  const i=index<0?0:index,saved=games[i]
  const live=battle(schedule(key)[i],key,'final')
  for(const field of ['actionsSHA256','result','trace','events'])
    same(live[field],saved[field],name+'/'+i+'/'+field)
  same(live,saved,name+'/'+i)
  console.log('verified',name,i,'seat',saved.seat,'winner',live.result.winner,live.actionsSHA256)
}
async function verify(){
  for(const epoch of [1,2])training(epoch)
  const digest=await load('final')
  if(!M.v139Weights)throw Error('V13.9 release weights are missing')
  same(M.v139Weights,released(),'published weights')
  for(const key of ['head','transfer'])arena(key,digest)
}
if(import.meta.main){
  if(!process.argv.includes('--verify'))throw Error('Usage: node scripts/replay-mistvale-v139.mjs --verify')
  // A preloaded compilation hook has already transformed this process.
  // Re-enter without it even when NODE_OPTIONS adds the hook globally.
  if(process.env.MISTVALE_V13_FAST!=='0'&&[...process.execArgv,process.env.NODE_OPTIONS]
    .some(arg=>arg?.includes('mistvale-v13-fast.mjs'))){
    const run=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--verify'],
      {stdio:'inherit',env:{...process.env,MISTVALE_V13_FAST:'0'}})
    if(run.error)throw run.error
    process.exitCode=run.status??1
  }else{
    try{await verify()}
    catch(error){
      console.error('V13.9 replay failed',String(error.message??error).slice(0,640))
      process.exitCode=1
    }
  }
}
