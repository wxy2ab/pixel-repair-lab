// Replay every fully observed strong-opponent panel exactly once in its
// declared training order. No unsampled seat or missing arm earns a label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,root as strong} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {root as study,frozen} from './mistvale-evolution-inlet-lance-harbor-study.mjs'
import {propose,leader,learn,exportModel} from './mistvale-evolution-inlet-lance-harbor-learn.mjs'
import {decide,estimate} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {menu,observe} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {root as previous} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {simulate} from './mistvale-evolution-inlet-lance-pair-budget.mjs'
import {rankRetry,trainRetry} from './mistvale-evolution-inlet-lance-retry.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-harbor-cycle.mjs')].sort())
export const root=join(home,'lance-harbor-cycle',revision)
const limit=96
export function next(s,v,seen,swap){
  const prior=rankRetry(s.retry,v,seen)
  if(!swap||!menu.includes(prior[0]))return prior[0]
  // Only reorder common-prefix options when an observation of that
  // prefix has already been paid for. The R1 model sees no R5 features.
  const b=menu.find(a=>seen[a])
  if(!b||seen[b].win||seen[b].rounds<5||!v.now)return prior[0]
  const {scores}=estimate(s.player.late,observe(v),menu,b)
  const options=prior.filter(a=>menu.includes(a))
  return options.sort((a,b)=>scores[b].gain-scores[a].gain)[0]
}
export function search(s,v,ys){
  const b=v.incumbent,run=swap=>simulate(b,ys[b],seen=>next(s,v,seen,swap),a=>ys[a])
  const prior=run(false),conditional=run(true)
  eq(prior.cap,conditional.cap)
  return {prior,conditional}
}
function setup(){
  const start=get(study,'through-9'),player=get(study,'model-9')
  const prev=get(previous,'through-9'),p=get(previous,'model-9')
  const {policy,stamp}=frozen()
  eq([digest(player),digest(p),digest(start)],[start.state,prev.model,stamp])
  const src=get(strong,'plan')
  eq(src.split,'search')
  const state={player,retry:p.retry}
  const plan={revision,split:'search',source:digest(src),start:stamp,prior:digest(prev),limit,
    protocol:'One rotating seat per complete SEARCH map. Freeze both decisions before teaching. Equal cap of twice parent commands. Refit weight 5 per strong map.'}
  return {policy,state,plan}
}
export function summarize(rows){
  const play={},search={}
  for(const {routes,ys,runs} of rows){
    const b=ys[routes.keep]
    for(const [k,a] of Object.entries(routes)){
      const t=play[k]??={wins:0,flips:0,lost:0,timeouts:0}
      const y=ys[a]
      t.wins+=+y.win;t.flips+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win);t.timeouts+=+y.timeout
    }
    for(const [k,q] of Object.entries(runs)){
      const t=search[k]??={hits:0,rescue:0,polish:0,again:0,spent:0,cap:0}
      t.hits+=+!!q.hit;t.rescue+=+(!b.win&&q.win);t.polish+=+(b.win&&!!q.hit)
      t.again+=+q.second;t.spent+=q.spent;t.cap+=q.cap
    }
  }
  return {n:rows.length,play,search}
}
export async function run(mode,n){
  const verify=mode==='--verify'
  assert.ok(['--run','--follow','--verify'].includes(mode)&&Number.isInteger(n)&&n>=1&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  try{
    const {policy,state,plan}=setup(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    save(root,'plan',plan,verify)
    console.log(root)
    const rows=[],seen=new Set()
    let chain=digest(plan),hash=digest(state)
    for(let i=0;i<n;i++){
      const tag='closed-'+i,readonly=verify||existsSync(join(root,tag+'.json'))
      while(!existsSync(join(strong,tag+'.json'))){
        assert.ok(!readonly&&mode==='--follow')
        if(stop())return
        await wait(20000)
      }
      if(stop())return
      const sample=read(i),{j,view,seat,terrain,stamp}=sample
      assert.ok(!seen.has(terrain));seen.add(terrain)
      let body=null
      if(view){
        const k=leader(state.player.credit),q=propose(state.player,view,k)
        const routes={...q.routes,frozen:decide(policy,view)}
        eq(routes.auto,decide(exportModel(state.player,k),view))
        const ticket={i,j,seat,chain,prior:hash,view:digest(view),k,routes,wait:q.wait}
        save(root,'commit-'+i,ticket,readonly)
        const ys=sample.results,runs=search(state,view,ys)
        const row={j,seat,terrain,routes,ys,runs}
        save(root,'sample-'+i,row,readonly);rows.push(row)
        learn(state.player,view,q,ys,true,5)
        trainRetry(state.retry,view,ys,1)
        hash=digest(state)
        const player=exportModel(state.player)
        save(root,'player-'+i,player,readonly)
        body={ticket:digest(ticket),row:digest(row),player:digest(player)}
      }
      const total=summarize(rows)
      const seal={i,j,chain,terrain,stamp,body,hash,total}
      save(root,tag,seal,readonly)
      chain=digest(seal)
      if(body)console.log(i,j,total.n,JSON.stringify([total.play.keep,total.play.auto,total.search.conditional]))
    }
    if(n===limit)save(root,'summary',{chain,hash,total:summarize(rows)},verify)
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2],Number(process.argv[3]??limit))
}
