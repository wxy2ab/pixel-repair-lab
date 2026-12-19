// Fixed seats and factions across each layout pair. Freeze the selector
// and the retry order for BOTH layouts before revealing either result.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {purchase} from './mistvale-evolution-inlet-ground-policy.mjs'
import {context,learn,compare} from './mistvale-evolution-inlet-variety-learn.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {queue} from './mistvale-evolution-inlet-ground-bank.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-play.mjs')])
export const root=join(home,'ground-play',revision)
export const arms=['base','guild-cover','guild-reserve','line-cover','line-reserve']
export function pick(history,c){
  const x=[c.sides,c.victory,...context(c)]
  return learn(history.filter(t=>!!t.x.at(-1)===!!x.at(-1)),x,arms)
}
export function index(page,map,rows){
  assert.deepEqual(rows.map(r=>r.arm).sort(),arms.slice().sort())
  const results=Object.fromEntries(rows.map(t=>[t.arm,t.y]))
  const {attempts,traces,frontier}=indexSeat(rows.map(r=>({
    label:r.arm,link:r.link,stream:'ground-play',page,y:r.y})))
  const original=results.base.win
  const record={attempts,traces,frontier,original,rescued:!original&&!!frontier.length,
    improved:original&&traces.some(y=>improves(results.base,y))}
  return {i:map.i,seat:map.seat,from:map.from,results,record}
}
function play(M,mask,map,dir,key,verify){
  const {seat}=map,rows=[],items={},seen=new Set()
  for(const arm of arms){
    const base=arm==='base',driver=base?null:purchase(map.config,arm)
    const seatId=base?null:seat
    const {one,link}=runOne(M,mask,map,seatId,arm,dir,key,driver,verify,verify)
    items[arm]=one
    const {data,observations,orders}=one
    assert.deepEqual([data.combat,data.repairs],[items.base.data.combat,[]])
    for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
    const y=terminal(data,seat),diff=difference(data.trace,items.base.data.trace)
    if(diff)assert.deepEqual([diff.now[0],diff.now[1]>=(map.config.townLimits?.actions?5:2)],[seat,true])
    if(!verify&&!base&&y.win&&!seen.has(y.hash))
      assert.equal(runOne(M,mask,map,seatId,arm,dir,key,driver,true,true).link,link)
    const stops=observations.filter(e=>e.value.stage==='handoff'&&e.value.stop)
    const hires=orders[seat].filter(e=>e.action.kind==='hireHero').map(e=>e.round)
    const row={arm,link,y,diff,orders:orders[seat].length,hires,stop:stops[0]?.value??null}
    save(dir,arm,row,verify)
    seen.add(y.hash);rows.push(row)
  }
  const forks={}
  for(const a of ['guild','line'])forks[a]=difference(items[a+'-reserve'].data.trace,items[a+'-cover'].data.trace)
  return {rows,forks}
}
export function summarize(model,pages){
  const entries=pages.map(t=>t.index)
  const stats=compare(model,entries.map(t=>t.results))
  const out={...stats,strict:entries.filter(t=>t.record.improved).length,
    rescued:entries.filter(t=>t.record.rescued).length,attempts:entries.length*arms.length}
  for(const k of ['guild','line']){
    const result=r=>Number(r[k+'-reserve'].win)-Number(r[k+'-cover'].win)
    out[k+'_different']=pages.filter(t=>t.forks[k]).length
    out[k+'_reserve']=entries.filter(t=>result(t.results)>0).length
    out[k+'_cover']=entries.filter(t=>result(t.results)<0).length
    out[k+'_flip']=Number(entries.length===2&&result(entries[0].results)*result(entries[1].results)<0)
  }
  return out
}
export function run(limit,verify){
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const bank=queue()
    const spec={revision,split:'search',bank:bank.key,opponent,engine:environment(),arms,
      seats:bank.maps.map(m=>[m.i,m.seat])}
    assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=spec.seats.length)
    save(root,'plan',spec,verify)
    console.log(root,spec.seats.length)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const history=[],totals={}
    let chain=digest(spec)
    for(let j=0;j<limit;j+=2){
      const maps=bank.maps.slice(j,j+2),model=pick(history,maps[0].config)
      assert.deepEqual(pick(history,maps[1].config),model)
      const plan={split:'search',maps,model,chain},key=digest(plan)
      const dir=join(root,'pair-'+(j/2+1)),pages=[]
      save(dir,'plan',plan,verify)
      for(const [k,m] of maps.entries()){
        const n=j+k+1
        if(n>limit)return
        const name='map-'+n,closed=existsSync(join(root,name+'.json'))
        if(!closed&&!verify&&existsSync(join(root,'STOP')))return
        const dest=join(dir,''+m.i)
        const data=closed&&!verify?get(dest,'data'):play(M,mask,m,dest,key,verify)
        const page={chain,key,n,index:index(n,m,data.rows),forks:data.forks,hash:digest(data)}
        save(dest,'data',data,verify||closed)
        save(root,name,page,verify||closed)
        pages.push(page)
        chain=digest(page)
        if(!closed||verify)console.log(JSON.stringify({n,i:m.i,seat:m.seat,stats:summarize(model,[page])}))
      }
      const stats=summarize(model,pages)
      for(const [k,x] of Object.entries(stats))totals[k]=(totals[k]??0)+x
      const receipt={chain,key,stats,totals}
      save(dir,'closed',receipt,verify)
      chain=digest(receipt)
      history.push(...pages.map(t=>({i:t.index.i,x:model.x,results:[t.index.results]})))
    }
    if(limit===spec.seats.length)save(root,'summary',{chain,totals},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??24),process.argv.includes('--verify'))
