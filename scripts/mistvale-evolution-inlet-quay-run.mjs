// Historical SEARCH analysis only. No engine or match is started.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as release,parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {root as stream} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as flow} from './mistvale-evolution-inlet-harbor-pair-flow.mjs'
import {merge as attach} from './mistvale-evolution-inlet-shoal-study.mjs'
import {read as board} from './mistvale-evolution-inlet-shoal-board-stream.mjs'
import {read as matrix} from './mistvale-evolution-inlet-harbor-field.mjs'
import {readData,merge,specs} from './mistvale-evolution-inlet-harbor-pair-study.mjs'
import {guard} from './mistvale-evolution-inlet-harbor-pair-seed.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {config,fit,calibrate,raw} from './mistvale-evolution-inlet-quay-learn.mjs'
import {forecast,choose} from './mistvale-evolution-inlet-quay-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-quay-run.mjs')])
export const root=join(home,'..','inlet-quay',revision)
const eq=assert.deepEqual
const simple=({i,seat,terrain,c,x,m,results})=>({i,seat,terrain,c,x,m,results})
const observed=(model,prior,rows)=>rows.map(({i,seat,terrain,c,x,m,results})=>({
  i,seat,terrain,results,pred:forecast(model,prior,c,x,m)
}))

function historical(prior,previous){
  const h=get(flow,'plan'),s=get(stream,'plan'),out=[],sources=[]
  eq([h.split,s.split,h.stream,s.frozen],['search','search',digest(s),digest(prior)])
  let chain=digest(h)
  for(let page=1;page<=6;page++){
    const folder='block-'+page,proof=get(flow,'closed-'+page),sealed=get(stream,'closed-'+page)
    eq([proof.b,proof.phase,proof.chain,sealed.b],[page,'historical',chain,page])
    const tape=packed(join(stream,folder,'tapes.json.gz')),rows=get(join(flow,folder),'rows')
    eq([digest(tape),digest(rows),tape.ids,tape.rows.length,rows.length],
      [sealed.tapes,proof.hash,h.queue.slice(36*(page-1),36*page),108,108])
    const data=merge(attach(tape.rows,board(page)),matrix(page))
    for(const [j,t] of data.entries()){
      const r=rows[j]
      eq([r.i,r.seat,r.terrain,r.c,r.results],[t.i,t.seat,t.terrain,t.c,t.results])
      out.push({...simple(t),shoal:r.routes.shoal,page})
    }
    chain=digest(proof)
    sources.push({page,chain,source:digest(data)})
  }
  guard(previous,out)
  eq([new Set(out.map(t=>t.i)).size,new Set(out.map(t=>t.terrain)).size],[216,216])
  return {out,sources}
}

function report(rows,key){
  const paired=compare(rows,key,'shoal')
  let changed=0,distinct=0,actions=0,referenceActions=0,sameWinBetter=0,sameWinWorse=0
  const better=(a,b)=>a.losses<=b.losses&&a.rounds<=b.rounds&&(a.losses<b.losses||a.rounds<b.rounds)
  for(const {results:r,routes:z} of rows){
    const y=r[z[key]],b=r[z.shoal]
    changed+=+(z[key]!==z.shoal);distinct+=+(y.hash!==b.hash)
    actions+=y.actions;referenceActions+=b.actions
    if(y.win&&b.win){sameWinBetter+=+better(y,b);sameWinWorse+=+better(b,y)}
  }
  return {...paired,changed,distinct,actions,referenceActions,sameWinBetter,sameWinWorse}
}

function reliability(rows){
  let pairs=0,flip=0,correct=0,expectedFlip=0,flipError=0,directionError=0,gains=0
  for(const {pred,results} of rows)for(const a of pred.options){
    const win=+results[a.arm].win,changed=+(!!win!==results[pred.anchor].win)
    pairs++;flip+=changed;expectedFlip+=a.flip;flipError+=(a.flip-changed)**2
    if(!changed)continue
    gains+=win
    correct+=a.direction===.5?.5:+((a.direction>.5)===!!win)
    directionError+=(a.direction-win)**2
  }
  return {pairs,flip,gains,expectedFlip,flipBrier:flipError/pairs,directionBrier:directionError/flip,
    directionAccuracy:correct/flip}
}

export function run(verify){
  const prior=parameters(),setup=get(release,'plan')
  eq([setup.split,setup.training,setup.tuning],['search',[184,200],[201,204]])
  const names=specs().matrix
  const train=readData(184,204).map(simple),cal=readData(205,210).map(simple)
  guard(train,cal)
  eq([train.length,cal.length,new Set([...train,...cal].map(t=>t.terrain)).size],[2268,648,972])
  const plan={revision,split:'search',shoal:digest(prior),release:digest(setup),config,
    train:[184,204],cal:[205,210],historical:[1,6],fitHash:digest(train),calHash:digest(cal),
    primary:'calibrated',control:'shoal',diagnostic:'raw',source:'all pairs, no incumbent selection during fit',
    scope:'Previously inspected SEARCH history. Not a prospective or promotion test.'}
  save(root,'plan',plan,verify)
  const {model,stats}=fit(train,names)
  const tuning=calibrate(observed(model,prior,cal))
  const ticket={plan:digest(plan),model:digest(model),stats,tuning}
  save(root,'model',model,verify)
  save(root,'ticket',ticket,verify)
  console.log(root,'fixed',tuning.table[0])
  // Neither fitting nor threshold calibration receives a historical row.
  const {out,sources}=historical(prior,[...train,...cal])
  const rows=observed(model,prior,out).map((t,i)=>{
    const {shoal,page}=out[i]
    eq(t.pred.anchor,shoal)
    const routes={shoal,base:'base',raw:choose(t.pred,raw),calibrated:choose(t.pred,tuning.rule)}
    return {...t,page,routes}
  })
  const summary={ticket:digest(ticket),rows:digest(rows),sources,reliability:reliability(rows),
    calibrated:report(rows,'calibrated'),raw:report(rows,'raw'),base:report(rows,'base'),
    bytes:Buffer.byteLength(JSON.stringify({model,rule:tuning.rule})),
    byPage:Array.from(Map.groupBy(rows,t=>t.page),([page,ts])=>({page,results:report(ts,'calibrated').all}))}
  save(root,'rows',rows,verify)
  save(root,'summary',summary,verify)
  console.log(JSON.stringify({...summary,sources:undefined,byPage:undefined}))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  run(process.argv.includes('--verify'))
}
