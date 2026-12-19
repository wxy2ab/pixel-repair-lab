// A prequential two-stage experiment, on SEARCH only. Freeze each player
// for a whole page. Search learns after every completed physical board.
// The full teacher is a separate control, never an input to the paid fit.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {empty,rank,learn as trainRank,player} from './mistvale-evolution-inlet-lance-starling-learn.mjs'
import {routes} from './mistvale-evolution-inlet-lance-starling-policy.mjs'
import {pack} from './mistvale-evolution-inlet-lance-starling-stats.mjs'
import {contrast} from './mistvale-evolution-inlet-lance-sentry-stats.mjs'
import {pins,weights,pages,strong,ready} from './mistvale-evolution-inlet-lance-kestrel-source.mjs'
import {menu,keyed} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {prepare,variants} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs'
import {init,quote,allocate,reader,learn} from './mistvale-evolution-inlet-lance-kestrel-schedule.mjs'
import {build,exportPlayer,commit,feedback} from './mistvale-evolution-inlet-lance-kestrel-train.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-kestrel-study.mjs')].sort())
export const root=join(home,'lance-kestrel-study',revision)
const trainers=['paid','full'],modes=['adaptive','protect','coverage']
const plan={revision,split:'search',pins,train:[184,200],cal:[201,204],history:[[205,210],[1,9]],pilot:10,future:[11,30],
  protocol:'Lock all player routes before reading the page outcomes. Lock budget priorities before opening alternative outcomes. Only adaptive pays for both live learners. The diagnostic full student sees all five. Keep timeouts.'}
function ticket(cost,price,views,votes,ys){
  return views.map(({view:v,seat},k)=>{
    const {incumbent,c}=v,b=ys[k][incumbent],ctx=votes[k].ctx
    const known={seat,c,incumbent,b}
    const q=c.n===2?menu.filter(a=>a!==incumbent).map(arm=>({arm,value:.22,cost:b.actions})):rank(price,v,b,seat)
    const support=votes[k].paid.starts[votes[k].paid.active]
    const quotes=q.map(t=>quote(cost,known,t,ctx?.pred.find(r=>r.arm===t.arm),support))
    return {...known,quotes}
  })
}
const counts=()=>({n:0,wins:0,gain:0,lost:0,timeouts:0,changed:0})
function score(store,b,y){
  store.n++;store.wins+=+y.win;store.gain+=+(!b.win&&y.win);store.lost+=+(b.win&&!y.win)
  store.timeouts+=+y.timeout;store.changed+=+(b.hash!==y.hash)
}
const names=[...variants,'auto']
function assess(q,ys,b,out){
  for(const h of trainers)for(const a of names){
    const key=h==='full'?'all_'+a:a
    score(out[key]??=counts(),b,ys[q[h].moves[a]])
  }
}
function summarize(records,interval){
  const search={},play={}
  for(const row of records){
    for(const [a,t] of Object.entries(row.search)){
      const r=search[a]??={}
      for(const [k,v] of Object.entries(t))r[k]=(r[k]??0)+v
    }
    for(const [a,t] of Object.entries(row.play)){
      const r=play[a]??=counts()
      for(const [k,v] of Object.entries(t))r[k]+=v
    }
  }
  const paired=interval&&records.length?keyed(['auto','routed','neural','together','field','gated','guard'],k=>
    contrast(records.map(t=>t.play[k].wins-t.play.keep.wins))):null
  return {maps:records.length,search,play,paired}
}
function report(records){
  return {all:summarize(records,true),byN:keyed([2,3,4],n=>summarize(records.filter(t=>t.n===n),false))}
}
function transfer(model,map){
  const play={},rows=[],byN={2:{},3:{},4:{}}
  for(const {view:v,results,idx,j,seat,stamp} of strong()){
    const ctx=prepare(map,v),q=keyed(trainers,h=>commit(model[h],v,ctx)),b=results[v.incumbent]
    assess(q,results,b,play);assess(q,results,b,byN[v.c.n])
    rows.push({idx,j,seat,stamp,moves:q.paid.moves})
  }
  return {rows,play,byN}
}
export function run(n,verify=false){
  const write=(k,t)=>save(root,k,t,verify)
  const input=pages(n),map=weights(),warm=input.filter(t=>t.group==='train').flatMap(t=>t.views.map(r=>r.view))
  eq(warm.length,1224)
  write('plan',plan)
  console.log(root)
  const state=keyed(trainers,()=>build(warm)),cost=init(),price=empty()
  const fit=()=>keyed(trainers,h=>exportPlayer(state[h]))
  const history=[],pilot=[],future=[]
  let chain=digest(plan),reporting
  for(const p of input){
    const {tag,group,views,stamp}=p,model=fit()
    const picks=views.map(({view:v})=>{
      const ctx=prepare(map,v)
      return {ctx,...keyed(trainers,h=>commit(model[h],v,ctx))}
    })
    const choice={chain,tag,stamp,models:digest(model),picks}
    write('commit-'+tag,choice)
    const ys=p.reveal(),batch=[],evidence=[]
    for(const entries of p.maps){
      const {i,terrain}=entries[0],labels=entries.map(t=>ys[t.k]),votes=entries.map(t=>picks[t.k])
      const offers=ticket(cost,price,entries,votes,labels)
      const runs=keyed(modes,k=>allocate(cost,offers,reader(labels),k))
      const r=runs.adaptive,search=keyed(modes,a=>{
        const q=runs[a]
        return {...pack(q.rows,q.cap,q.spent),shared:q.shared,cut:+!!q.calls.at(-1)?.cut}
      })
      const play={}
      for(const [k,{view:v}] of entries.entries()){
        const paid=r.rows[k],known={...paid.results,[v.incumbent]:paid.b}
        for(const h of trainers)feedback(state[h],v,votes[k][h],h==='paid'?known:labels[k],group!=='train')
        assess(votes[k],labels[k],paid.b,play)
      }
      learn(cost,offers,r)
      if(entries.length>2){
        const vs=entries.map(t=>t.view),old=player(price)
        trainRank(price,vs,vs.map(v=>routes(old,v)),r.rows)
      }
      batch.push({i,terrain,n:entries.length,search,play})
      evidence.push({i,terrain,offers,calls:keyed(modes,k=>runs[k].calls),paid:r.rows})
    }
    if(group==='grid'||group==='series')history.push(...batch)
    if(tag==='series-10')pilot.push(...batch)
    if(group==='later'&&tag!=='series-10')future.push(...batch)
    write('data-'+tag,evidence);write('scores-'+tag,batch)
    const item={tag,chain,choice:digest(choice),evidence:digest(evidence),batch:digest(batch),cost:digest(cost),
      pricing:digest(player(price)),boards:cost.boards,labels:state.paid.observations}
    write(tag,item)
    chain=digest(item)
    if(group!=='later')continue
    const j=+tag.slice(7),out=fit()
    eq([history.length,pilot.length,future.length],[360,24,(j-10)*24])
    write('policy-'+j,out)
    const probe=j===10?transfer(out,map):null
    if(probe)write('transfer',probe)
    const search={cost,price}
    write('search-'+j,search)
    reporting={chain,j,policy:digest(out),search:digest(search),labels:state.paid.observations,boards:cost.boards,
      active:out.paid.active,probes:cost.probes,history:report(history),pilot:report(pilot),future:report(future),transfer:probe&&digest(probe)}
    write('through-'+j,reporting)
    console.log(j,reporting.labels,chain,JSON.stringify(reporting.active),JSON.stringify(reporting.history.all.search.adaptive))
  }
  return reporting
}
export async function main(mode,n){
  const verify=mode==='--verify'
  assert.ok(['--run','--verify','--follow'].includes(mode)&&Number.isInteger(n)&&n>=10&&n<=30)
  const unlock=verify?()=>{}:lock(root)
  try{
    if(mode!=='--follow')return run(n,verify)
    let last=9
    while(last<n&&!existsSync(join(root,'STOP'))){
      let next=last
      while(next<n&&ready(next+1))next++
      if(next>last){run(next);last=next}
      if(last<n)await wait(45000)
    }
  }finally{unlock()}
}
if(import.meta.main)await main(process.argv[2],Number(process.argv[3]??10))
