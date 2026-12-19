// Targeted regression on a fixed list of difficult SEARCH seats.
// Not part of the blind all-Shoal learning stream or independent arena.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {read,initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as archive} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {wing} from './mistvale-evolution-inlet-scout-flank.mjs'
import {runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {tactic} from './mistvale-evolution-inlet-lance-starling-tactic.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-hard.mjs')].sort())
export const root=join(home,'lance-starling-hard',revision)
export const cases=[[62,3],[83,0],[109,1],[109,2],[112,2],[113,2]]
export const variants=['isolate','shield','pair-isolate','marksman-shield','pair-shield','marksman-isolate']
export function driver(name){
  if(!variants.includes(name))throw Error('Unknown trial')
  const parts=name.split('-'),mode=parts.pop()
  const build=parts.length?wing({arm:parts[0],name,rank:0}):(M,ctx,base)=>base
  return tactic(build,mode)
}
export function run(mode,n=variants.length*cases.length){
  const verify=mode==='--verify'||mode==='--replay'
  assert.ok((verify||mode==='--run')&&Number.isSafeInteger(n)&&n>0&&n<=cases.length*variants.length)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const plan={revision,split:'search',cases,variants,opponent,source:initial(),
      rule:'All six seats for each program. No stopping after the first win. Opponents fixed V13.12.'}
    save(root,'plan',plan,verify)
    console.log(root)
    rt=runtime()
    const maps=new Map(),seen=new Map(),wins=[]
    let chain=digest(plan),cost=0,distinct=0
    for(let i=0;i<n;i++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const [j,seat]=cases[i%cases.length],arm=variants[Math.floor(i/cases.length)]
      if(!maps.has(j))maps.set(j,read(j,digest(get(archive,'closed-'+(j-1)))))
      const {m,ref,source}=maps.get(j),b=terminal(ref.one.data,seat)
      eq([m.i,m.players,m.config.victory,!!m.config.townLimits?.actions,b.win],[468000+j,2+j%3,'leaders',false,false])
      const ticket={i,chain,source,j,seat,m,arm,b},d=join(root,'trial-'+i),key=digest(ticket)
      const closed=existsSync(join(root,'closed-'+i+'.json'))
      save(d,'ticket',ticket,verify||closed)
      const fs=statfsSync(d)
      assert.ok(verify||closed||fs.bavail*fs.bsize>5*1024**3)
      const trial=runOne(rt.M,rt.mask,m,seat,arm,d,key,driver(arm),verify||closed,mode==='--replay')
      const {one,link}=trial,{data}=one,y=terminal(data,seat),off=divergence(ref.one.data,data,seat)
      if(off!==null)assert.ok(data.trace[off][1]>=4)
      const events=one.orders[seat].filter(t=>t.stage==='command/starling')
      for(const t of events)eq(data.trace[t.offset],[seat,t.round,t.action])
      const id=j+'/'+seat
      if(!seen.has(id))seen.set(id,new Set([b.hash]))
      const novel=!seen.get(id).has(y.hash)
      seen.get(id).add(y.hash)
      cost+=y.actions;distinct+=+novel
      if(novel&&y.win)wins.push({id,i,arm,rounds:y.rounds,losses:y.losses})
      const item={chain,i,key,link,seat,j,arm,b,y,novel,off,events:events.length,cost,distinct,wins}
      save(root,'closed-'+i,item,verify||closed)
      chain=digest(item)
      console.log(i,m.i,seat,arm,+novel,+y.win,y.rounds,events.length)
    }
    if(n===variants.length*cases.length)save(root,'summary',{chain,n,cost,distinct,wins},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2],process.argv[3]?Number(process.argv[3]):undefined)
}
