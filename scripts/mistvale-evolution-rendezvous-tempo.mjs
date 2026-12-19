// An online decision at the start of a turn, independent of when the old
// match happened to end. No rewinding or knowledge of the opponent's bag.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {tempo} from './mistvale-evolution-duel-tempo.mjs'
import {home,worker,reference,sample} from './mistvale-evolution-rendezvous-play.mjs'

export function timing(M,{memory,fallback,notify},style='early'){
  return live=>{
    const t=live.round
    if(t<2||t>16||memory.rallyDone)return fallback(live)
    const driver=tempo(M,live,style)
    const action=driver?.next(live)
    if(!action)return fallback(live)
    memory.rallyDone=true
    const s=M.v4Visible(live),c=M.v7Context(s)
    const x={round:t,players:s.gold.length,limited:+!!M.townLimits(s).actions,
      city:+!!c.map.rules.city,fog:+!!s.fog,army:c.line.length,ranged:c.line.filter(u=>c.range.get(u).reach>=2).length,
      visible:c.foes.length,lords:c.ranked.filter(v=>v.lord).length,funds:M.v11Orders.funds(s),
      distance:Math.min(64,...c.ranked.filter(v=>v.goal).map(v=>v.near)),wind:s.bag.tailwind??0,dew:s.bag.elixir??0}
    notify?.({round:t,action,x})
    let first=true,rest
    return {next(v=live){
      if(first){first=false;return action}
      if(!rest){
        const a=driver.next(v)
        if(a)return a
        rest=fallback(v)
      }
      return rest.next(v)
    }}
  }
}
const revision=reference(import.meta.url,['duel-tempo'])
export const dir=join(home,'tempo',revision)
const url=new URL(import.meta.url)
if(workerData?.startsWith?.(revision+'/'))await worker(url,workerData,timing)
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string',default:'train'},arm:{type:'string',default:'early'},
    threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  assert.ok(['early','rush'].includes(v.arm))
  await sample(url,revision,dir,v.group,v.arm,c=>c.victory==='leaders',v)
}
