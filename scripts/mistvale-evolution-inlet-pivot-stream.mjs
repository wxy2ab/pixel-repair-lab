// Advance only by closed blocks. Freeze both selectors before looking
// at any results in the next block, including all seats from each map.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as fit,read} from './mistvale-evolution-inlet-pivot-fit.mjs'
import {audit,observations} from './mistvale-evolution-inlet-pivot-data.mjs'
import {models,validate,decision,test,alternatives,retry,searchModel} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const revision=version([...sources('mistvale-evolution-inlet-pivot-stream.mjs')])
export const root=join(home,'pivot-stream',revision)
const size=12
const exists=(dir,k)=>existsSync(join(dir,k+'.json'))
export function checked(rows){
  validate(rows)
  for(const ts of Map.groupBy(rows,t=>t.i).values()){
    for(const t of ts){
      const b=t.results.base
      for(const y of Object.values(t.results)){
        assert.ok(typeof y.timeout==='boolean'&&!(y.timeout&&y.win))
        assert.ok(Number.isSafeInteger(y.rounds)&&y.rounds>0&&Number.isSafeInteger(y.losses)&&y.losses>=0)
      }
      const {hash,winner,actions,rounds,timeout}=b
      const a=ts[0].results.base
      assert.deepEqual([hash,winner,actions,rounds,timeout],[a.hash,a.winner,a.actions,a.rounds,a.timeout])
    }
  }
  return rows
}
function extract(M,mask,raw,map,rows,original,j){
  const dir=join(raw,''+map.i),{key}=get(raw,'map-'+(j+1))
  const fetch=(seat,arm)=>verified(dir,key,map,seat,arm)
  const ref=fetch(null,'base'),snaps=observations(M,mask,map,ref,rows)
  return snaps.map((s,seat)=>{
    const r=rows[seat]
    audit(r,s,a=>fetch(seat,a))
    for(const a of ['caravan','foundry']){
      const item=fetch(seat,a)
      assert.deepEqual([item.link,terminal(item.one.data,seat),item.one.data.repairs],
        [r.links[a],r.results[a],[]])
    }
    assert.ok(Object.hasOwn(r.results,original))
    return {...s,i:map.i,index:map.index,terrain:map.terrain,results:r.results,grid:original}
  })
}
// Cumulative, paired evidence. Trigger a conservative restart on the
// baseline whenever the recent batch window fails the safety check.
// Challenger fits continue even while no challenger is competitive.
export function promote(reports){
  const recent=reports.slice(-6),live=['frozen','pairedLate','conditionalLate','paired','conditional']
  const sum=(k,m)=>recent.reduce((s,r)=>s+r.live[k][m],0)
  const diagnosis=live.map(k=>{
    const gain=sum(k,'wins')-sum('base','wins'),delay=sum(k,'timeout')-sum('base','timeout')
    const noise=Math.sqrt(recent.reduce((s,r)=>s+r.live[k].noise**2,0))
    const margin=sum(k,'net')-noise
    const reason=recent.length<3?'collect':delay>0?'timeouts':gain<=0?'wins':margin<=0?'uncertain':'eligible'
    return {k,gain,delay,margin,reason}
  })
  const player=diagnosis.filter(x=>x.reason==='eligible').sort((a,b)=>b.margin-a.margin)[0]?.k??'base'
  const choose=m=>{
    const order=['learned',...alternatives].map(k=>({k,n:recent.reduce((s,r)=>s+r.offline[k][m],0)}))
    order.sort((a,b)=>b.n-a.n)
    return recent.length>=3&&order[0].n>order.find(t=>t.k==='learned').n+1?order[0].k:'learned'
  }
  return {player,diagnosis,rescue:choose('gain'),polish:choose('improved')}
}
export function assign(t,models,search,strategy){
  const live=strategy.player==='base'?'base':decision(models[strategy.player],t)
  const requested=t.results.base.win?strategy.polish:strategy.rescue
  const extra=requested==='learned'?retry(search,t):requested
  return {i:t.i,seat:t.seat,live,extra}
}
export function score(rows,choices){
  const s={maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,base:0,wins:0,rescued:0,improved:0,solved:0,orders:0}
  for(const [j,t] of rows.entries()){
    const c=choices[j],b=t.results.base,y=t.results[c.extra]
    assert.deepEqual([c.i,c.seat],[t.i,t.seat])
    s.base+=Number(b.win)
    s.wins+=Number(t.results[c.live].win)
    s.rescued+=Number(!b.win&&y.win)
    s.improved+=Number(b.win&&improves(b,y))
    s.solved+=Number(b.win||y.win)
    s.orders+=b.actions+y.actions
  }
  return s
}
export async function run(limit,mode){
  const verify=mode==='--verify',follow=mode==='--follow'
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=60)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const initial=read(),history=checked(initial.rows),reports=[]
    const frozen=get(fit,'player')
    assert.equal(digest(frozen),get(fit,'summary').player)
    const source=inputs(),{provenance,queue}=source,raw=join(home,'variety',provenance.variety)
    const positions=queue.map((m,j)=>m.config.townLimits?.actions?j:null).filter(j=>j!==null)
    const plan={revision,provenance,split:'search',seed:digest(initial.seal),frozen:digest(frozen),positions,size}
    save(root,'plan',plan,verify)
    let chain=digest(plan),upstream=provenance.upstream,cursor=0
    const totals={retrospective:{},forward:{}}
    console.log(root)
    for(let b=1;b<=limit;b++){
      const jobs=positions.slice((b-1)*size,b*size),end=jobs.at(-1)
      const dir=join(root,'block-'+b),name='closed-'+b,closed=exists(root,name)
      const check=verify||closed,admitted=exists(dir,'plan')
      const strategy=promote(reports),policies={...models(history),frozen},search=searchModel(history)
      const model={policies,search,strategy}
      save(dir,'model',model,check||admitted)
      // Record admission *after* both weights and the decisions about
      // which heads to use have been persisted. No future peeking.
      const panel=admitted?get(dir,'plan').panel:jobs.some(j=>source.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(totals,panel))
      const spec={b,jobs,panel,chain,upstream,model:digest(model),history:history.length,split:'search'}
      save(dir,'plan',spec,check||admitted)
      console.log(JSON.stringify({b,panel,history:history.length,model:spec.model,player:strategy.player,
        rescue:strategy.rescue,polish:strategy.polish,through:end+1}))
      while(!source.sealed(end)){
        assert.ok(!check,'Missing sealed input')
        if(!follow||!alive(raw))return
        await wait(15000)
      }
      const rows=[]
      for(;cursor<=end;cursor++){
        const map=queue[cursor],src=source.read(cursor,upstream)
        upstream=src.upstream
        if(jobs.includes(cursor))rows.push(...extract(M,mask,raw,map,src.rows,src.original,cursor))
      }
      checked(rows)
      const choices=rows.map(t=>assign(t,policies,search,strategy))
      const benchmark=test(rows,policies,search)
      const measured=score(rows,choices)
      for(const [key,n] of Object.entries(measured))totals[panel][key]=(totals[panel][key]??0)+n
      const receipt={key:digest(spec),upstream,rows:digest(rows),choices:digest(choices),benchmark,measured,totals}
      save(dir,'rows',rows,check)
      save(dir,'choices',choices,check)
      save(root,name,receipt,check)
      chain=digest(receipt)
      reports.push(benchmark)
      history.push(...rows)
      console.log(JSON.stringify({b,panel,measured,totals,chain}))
    }
    if(limit===60)save(root,'summary',{chain,totals},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??60),process.argv[3])
