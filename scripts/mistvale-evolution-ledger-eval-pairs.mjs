// The only live-model argument is a fresh offer. The replay of the
// original game is used to verify the choice and identify exact reuse.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {inspect} from './mistvale-evolution-concert-eval-audit.mjs'
import {simulate as baseline} from './mistvale-evolution-truce-games.mjs'
import {simulate,locate,validate,continuation} from './mistvale-evolution-ledger-games.mjs'
import {load,record,filename,label} from './mistvale-evolution-ledger-eval-control.mjs'

export function compare(t,raw,point,mode,game){
  const after=game.data
  const learned=validate(t,raw,point,mode,game)
  const turn=point?{base:continuation(raw,t,point),learned:continuation(after,t,point)}:null
  if(raw.hash===after.hash){
    assert.deepEqual(after.trace,raw.trace)
    assert.deepEqual(after.result,raw.result)
    assert.ok(mode==='base'||mode==='save','Non-saving purchase cannot duplicate the original')
    return {learned,turn,change:null}
  }
  assert.ok(point&&mode!=='base')
  const offset=after.trace.findIndex((a,j)=>JSON.stringify(a)!==JSON.stringify(raw.trace[j]))
  assert.ok(offset>=point.offset&&offset<raw.trace.length,'No matching divergence')
  assert.deepEqual(after.trace.slice(0,offset),raw.trace.slice(0,offset))
  const [seat,round,action]=after.trace[offset]
  assert.equal(seat,t.seat)
  assert.deepEqual(raw.trace[offset].slice(0,2),[seat,round])
  if(mode!=='save')assert.equal(offset,point.offset)
  return {learned,turn,change:{offset,round,action,original:raw.trace[offset][2],
    delayed:offset>point.offset,prefix:digest(raw.trace.slice(0,offset))}}
}
export function pair(M,db,t,link,{key,dir,weights,decide,verify,repeat}){
  const src=load(t,weights)
  const original=record(db,t,src.proof,link)
  const raw=original.game.data
  const point=locate(M,src,raw)
  if(point)assert.deepEqual(raw.trace[point.offset],[t.seat,point.round,point.proposal.original.action])
  const mode=point?decide(structuredClone(point.proposal)):'base'
  assert.ok(mode==='base'||['save','draft','supply'].includes(mode)&&point?.proposal.choices[mode])
  const request=digest([key,t,src.proof,link,point,mode])
  const base=inspect(src.proof,raw)
  const controlRepairs=original.game.repairs.length
  const reused=mode==='base'&&!controlRepairs
  const trial=()=>simulate(M,src,weights.intent,decide)
  let item=original
  if(!reused){
    const path=join(dir,'games',filename(t))
    if(!existsSync(path)){
      assert.ok(!verify,'Missing candidate record')
      const game=trial()
      validate(t,raw,point,mode,game)
      compress(path,{request,game,link:digest([request,game])})
    }
    item=packed(path)
    assert.equal(item.request,request)
    assert.equal(item.link,digest([request,item.game]))
    assert.deepEqual(item.game.log,point?[{round:point.round,mode,proposal:point.proposal}]:[])
  }
  const {learned,turn,change}=compare(t,raw,point,mode,item.game)
  if(!reused)assert.deepEqual(inspect(src.proof,item.game.data),learned)
  const repairs=item.game.repairs.length
  if(base.win!==learned.win||repairs||controlRepairs){
    const id=label(t).replace('/','-')
    if(repeat||!existsSync(join(dir,'repeat',id+'.json'))){
      assert.ok(!verify||repeat,'Missing independent repeat')
      assert.deepEqual(baseline(M,src,weights.intent,'base'),original.game)
      assert.deepEqual(trial(),item.game)
    }
    write(join(dir,'repeat'),id,{key,request,original:link,link:item.link},verify)
  }
  return {...t,request,original:link,link:item.link,point,mode,reused,turn,change,controlRepairs,repairs,results:{base,learned}}
}
export function summarize(rows){
  const ids=(a,b)=>rows.filter(t=>t.results.base.win===a&&t.results.learned.win===b).map(label)
  const sum=f=>rows.reduce((n,t)=>n+Number(f(t)),0)
  const counts={}
  for(const mode of ['none','base','draft','save','supply']){
    const group=rows.filter(t=>(t.point?t.mode:'none')===mode)
    counts[mode]={seats:group.length,changed:group.filter(t=>t.change).length,
      gained:group.filter(t=>!t.results.base.win&&t.results.learned.win).length,
      lost:group.filter(t=>t.results.base.win&&!t.results.learned.win).length,
      boughtOriginal:group.filter(t=>t.turn?.learned.repeated).length}
  }
  return {n:rows.length,eligible:sum(t=>!!t.point),reused:sum(t=>t.reused),played:sum(t=>!t.reused),
    changed:sum(t=>!!t.change),delayed:sum(t=>!!t.change?.delayed),counts,
    gained:ids(false,true),lost:ids(true,false),controlRepairs:sum(t=>t.controlRepairs),
    repairs:sum(t=>t.repairs),play:report(rows,['base','learned'])}
}
