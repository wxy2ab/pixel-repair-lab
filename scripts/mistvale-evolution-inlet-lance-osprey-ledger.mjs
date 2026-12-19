import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {source} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import * as direct from './mistvale-evolution-inlet-lance-osprey-trial.mjs'
import * as burst from './mistvale-evolution-inlet-lance-osprey-burst-trial.mjs'
import * as school from './mistvale-evolution-inlet-lance-osprey-school.mjs'
import {root as hazard} from './mistvale-evolution-inlet-lance-osprey-burst-school.mjs'
import {detail,preparation,driver} from './mistvale-evolution-inlet-lance-osprey-match.mjs'
import {fresh,step} from './mistvale-evolution-inlet-lance-osprey-pool.mjs'
import {modes} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-ledger.mjs')].sort())
export const root=join(home,'lance-osprey-ledger',revision)
const schemes={seat:['seat',2],pool:['pooled',2],adaptive:['ranked',2],
  leanFixed:['pooled',.25],leanRanked:['ranked',.25]}
export const plan={revision,split:'search',direct:direct.revision,burst:burst.revision,
  from:burst.plan.from,limit:burst.plan.through,schemes,
  rule:'Retrospective, equal archive, one first intervention per family. Queue and online choices frozen before scoring a map. Only paid completions teach the next player. No credit from future maps.'}
export const sealed=j=>existsSync(join(root,'closed-'+j+'.json'))
export function joinRows(src,d,s){
  const {m}=src
  return src.rows.map(({seat,b},k)=>{
    const a=d.records[k],g=s.rows[k]
    eq([seat,a.seat,g.seat,a.b,g.b],[k,k,k,b,b])
    const offers=[],ys={keep:b},events={}
    const q=a.offers.initiative
    if(q){
      const key=a.p.map.once
      offers.push({k:'once',i:q.offset,f:detail(q.ctx,q.pick)})
      ys.once=a.ys[key]
      events.once=a.trials[key].link
      eq(a.trials[key].events[0].offset,q.offset)
    }
    for(const mode of modes){
      const p=g.offers[mode]
      if(!p)continue
      offers.push({k:mode,i:p.i,f:preparation(m.players,m.config.victory,p.r,p)})
      ys[mode]=g.ys[mode]
      events[mode]=g.runs[mode].link
      assert.notEqual(p.i,q?.offset)
    }
    for(const {k} of offers)assert.ok(events[k]&&ys[k]?.hash&&ys[k].actions>0)
    return {seat,b,offers,ys,events}
  })
}
function tally(t,rows,log,state){
  for(const {seat,b,ys} of rows){
    const y=ys[log.choices[seat]]
    t.seats++;t.base+=+b.win;t.edits+=+(b.hash!==y.hash)
    t.wins+=+y.win;t.gains+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win)
    t.rescues+=+(!b.win&&log.best[seat].win)
    t.better+=+(b.hash!==log.best[seat].hash)
    t.available+=+(!b.win&&Object.values(ys).some(z=>z.win))
  }
  t.complete+=log.receipts.filter(x=>x.complete).length
  t.cut+=log.receipts.filter(x=>!x.complete).length
  t.cap=state.total;t.spent=state.spent
  assert.ok(t.cap>=t.spent&&state.balance>=0)
}
const start=()=>({seats:0,base:0,available:0,complete:0,cut:0,better:0,rescues:0,edits:0,wins:0,gains:0,lost:0})
const init=fn=>Object.fromEntries(Object.keys(schemes).map(k=>[k,fn()]))
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  assert.ok((verify||mode==='run'||mode==='follow')&&Number.isInteger(n)&&n>plan.from&&n<=plan.limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify);console.log(root)
    let chain=digest(plan),prevD=digest(get(direct.root,'plan')),prevS=digest(get(burst.root,'plan'))
    const state=init(fresh),total=init(start)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=plan.from;j<n;j++){
      if(stop())return
      const tag='closed-'+j,done=sealed(j)
      while(!direct.sealed(j)||!burst.sealed(j)){
        if(mode!=='follow'||done)throw Error('Missing sealed parents '+j)
        await wait(15000)
        if(stop())return
      }
      const src=source(j),d=get(direct.root,tag),s=get(burst.root,tag)
      eq([d.chain,s.chain,d.j,s.j],[prevD,prevS,j,j])
      for(const [dir,r] of [[direct.root,d],[burst.root,s]]){
        const ticket=get(join(dir,'map-'+j),'ticket')
        eq([digest(ticket),ticket.stamp,ticket.chain],[r.key,src.stamp,r.chain])
      }
      prevD=digest(d);prevS=digest(s)
      const rows=joinRows(src,d,s),before=digest(state),logs={}
      const table=structuredClone(state.adaptive.table)
      for(const [key,args] of Object.entries(schemes)){
        logs[key]=step(state[key],rows,...args)
        tally(total[key],rows,logs[key],state[key])
      }
      if(mode==='replay'&&j===n-1){
        rt??=runtime()
        const model={table,net:school.read(school.checkpoint(j)).full,burst:get(hazard,'model').net}
        for(const {seat,ys} of rows){
          const arm=logs.adaptive.choices[seat]
          const one=game(rt,src.m,seat,driver,model)
          eq([one.data.hash,audit(rt,src.m,one,seat).repairs],[ys[arm].hash,0])
          console.log('live',j,seat,arm,one.data.hash)
        }
      }
      const item={chain,j,prevD,prevS,rows,before,logs,state,total}
      save(root,tag,item,done||verify)
      chain=digest(item)
      if(!done&&(j+1)%12===0)console.log(j+1,chain,JSON.stringify(total.adaptive))
    }
    if(n===plan.limit)save(root,'summary',{chain,total},verify)
    console.log(n,chain,JSON.stringify(total))
  }finally{rt?.close();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]))
