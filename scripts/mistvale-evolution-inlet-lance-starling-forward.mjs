// Replay the paid stream from immutable whole-map checkpoints and
// persist a deployable pairwise model. The reporting ledger is read only
// after the decisions of an entire batch are sealed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {observe} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {scale} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {read} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {arms} from './mistvale-evolution-inlet-lance-starling-policy.mjs'
import {root as study,limit} from './mistvale-evolution-inlet-lance-starling-study.mjs'
import {root as paired} from './mistvale-evolution-inlet-lance-starling-paired.mjs'
import {create,teach,freeze,route} from './mistvale-evolution-inlet-lance-starling-pairs.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-forward.mjs')].sort())
export const root=join(home,'lance-starling-forward',revision)
const ready=j=>existsSync(join(study,'through-'+j+'.json'))
export function authenticate(entries){
  const n=entries.length
  assert.ok(n===3||n===4)
  const base=entries[0].base
  for(const [k,set] of entries.entries()){
    eq(Object.keys(set).sort(),arms.slice().sort())
    for(const [arm,y] of Object.entries(set)){
      assert.ok(/^[a-f0-9]{64}$/.test(y.hash)&&Number.isSafeInteger(y.rounds)&&y.rounds>=1&&
        Number.isSafeInteger(y.actions)&&y.actions>0&&Number.isSafeInteger(y.losses)&&y.losses>=0)
      assert.ok(y.winner===null||Number.isInteger(y.winner)&&y.winner>=0&&y.winner<n)
      eq([y.win,y.timeout],[y.winner===k,y.winner===null])
      if(arm==='base')for(const field of ['hash','winner','timeout','rounds','actions'])eq(y[field],base[field])
    }
  }
}
function measure(t,b,y){
  t.n++;t.keep+=+b.win;t.wins+=+y.win;t.changed+=+(b.hash!==y.hash)
  t.gained+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win);t.timeouts+=+y.timeout
}
const empty=()=>({n:0,keep:0,wins:0,changed:0,gained:0,lost:0,timeouts:0})
export function run(n,verify=false){
  assert.ok(Number.isInteger(n)&&n>=10&&n<=limit&&ready(n))
  const ref=get(study,'plan'),old=get(paired,'players')
  eq([ref.split,ref.learnFrom,digest(old)],['search','price',get(paired,'summary').model])
  const plan={revision,split:'search',parent:digest(ref),initial:digest(old.paid),future:11,
    rule:'Freeze one public policy before each page. Update only from paid results. Require agreement and 0.025 margin. All menu labels for verification and reporting only.'}
  const write=(key,q)=>save(root,key,q,verify)
  const pages=read(n)
  console.log(root)
  write('plan',plan)
  const warm=pages.filter(p=>p.group==='train').flatMap(p=>p.views)
    .filter(t=>t.view.c.n>2&&t.view.x&&t.view.now)
  const state=create(scale(warm.map(t=>observe(t.view)),'joint'))
  const exportPlayer=()=>({...freeze(state),mode:'agree'})
  let up=digest(ref),chain=digest(plan),labels=0
  const totals={calibration:empty(),history:empty(),pilot:empty(),future:empty(),three:empty(),four:empty()}
  for(const p of pages){
    const {tag,group}=p,model=exportPlayer(),policy=digest(model)
    const choices=p.views.map(t=>t.view.c.n>2?route(model,t.view):null)
    const ticket={tag,chain,policy,choices}
    write('commit-'+tag,ticket)
    const ys=p.labels()
    let index=0
    for(const [terrain,m] of Map.groupBy(p.views.map((t,j)=>({...t,j})),t=>t.terrain)){
      if(m.length===2)continue
      const key=tag+'-'+index++,r=get(study,'closed-'+key)
      eq([r.chain,r.seal,r.record.terrain,r.paid.length],[up,p.seal,terrain,m.length])
      authenticate(m.map(t=>ys[t.j]))
      up=digest(r)
      for(const [k,{view,seat,j}] of m.entries()){
        const t=r.paid[k],a=choices[j],b=ys[j][view.incumbent],y=ys[j][a]
        eq([seat,t.seat,t.incumbent,t.b],[k,k,view.incumbent,b])
        for(const [arm,z] of Object.entries(t.results))eq(ys[j][arm],z)
        assert.ok(!t.results[view.incumbent]&&y)
        labels+=Object.keys(t.results).length
        teach(state,view,{...t.results,[t.incumbent]:t.b})
        if(group==='train')continue
        if(group==='cal')measure(totals.calibration,b,y)
        else if(['grid','series'].includes(group))measure(totals.history,b,y)
        else if(group!=='later')throw Error('Unknown page group')
        else if(tag==='series-10')measure(totals.pilot,b,y)
        else{
          measure(totals.future,b,y)
          measure(m.length===3?totals.three:totals.four,b,y)
        }
      }
    }
    const checkpoint=get(study,tag)
    eq([checkpoint.chain,index],[up,16])
    up=digest(checkpoint)
    const row={tag,chain,up,ticket:digest(ticket),next:digest(exportPlayer()),labels,totals}
    write(tag,row)
    chain=digest(row)
    if(group!=='later')continue
    const j=Number(tag.slice(7)),ref=get(study,'through-'+j)
    eq([ref.chain,totals.future.n],[up,(j-10)*56])
    if(j===10){
      eq(digest(freeze(state)),plan.initial)
      const r=get(paired,'summary').historical.paid_agree
      eq([totals.calibration.n,totals.history.n,totals.history.wins,totals.history.changed,totals.history.keep],
        [224,840,r.wins,r.changed,r.wins-r.gain+r.lost])
    }
    write('policy-'+j,exportPlayer())
    write('through-'+j,{chain,j,up,policy:row.next,labels,totals})
    console.log(j,chain,labels,JSON.stringify(totals))
  }
  return totals
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2],n=Number(process.argv[3]??10),verify=mode==='--verify'
  assert.ok(['--run','--verify','--follow'].includes(mode)&&Number.isInteger(n)&&n>=10&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  try{
    if(mode!=='--follow')run(n,verify)
    else{
      let last=9
      while(last<n&&!existsSync(join(root,'STOP'))){
        let next=last
        while(next<n&&ready(next+1))next++
        if(next>last){run(next);last=next}
        if(last<n)await sleep(45000)
      }
    }
  }finally{unlock()}
}
