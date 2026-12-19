// Incremental corrections to a frozen Shoal opener. All five counterfactuals
// for a limited seat come from the same SEARCH map vs V13.12. Commit the
// chooser and search policy two pages ahead of the labels they will score.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {panel} from './mistvale-evolution-inlet-shoal-fit.mjs'
import {root as logs} from './mistvale-evolution-inlet-shoal-log.mjs'
import {root as source} from './mistvale-evolution-inlet-shoal-series.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {eligible} from './mistvale-evolution-inlet-quota-policy.mjs'
import {arms,evaluate,train,stats} from './mistvale-evolution-inlet-quota-learn.mjs'
const revision=version([...sources('mistvale-evolution-inlet-quota-study.mjs')].sort())
export const root=join(home,'quota-study',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function validate(rows,seen){
  for(const [i,rs] of Map.groupBy(rows,t=>t.i)){
    const {terrain,c,results}=rs[0]
    assert.ok(Number.isInteger(i)&&!seen.has(i)&&!seen.has(terrain)&&terrain)
    seen.add(i);seen.add(terrain)
    assert.ok([2,3,4].includes(c.n))
    eq(rs.length,c.n)
    eq(rs.map(t=>t.seat).sort(),Array.from({length:c.n},(_,j)=>j))
    for(const t of rs){
      eq([t.terrain,t.c.n,t.c.slots,t.c.goal,t.c.first,t.results.base.hash],
         [terrain,c.n,c.slots,c.goal,+(t.seat===0),results.base.hash])
      assert.ok(t.results[t.prior])
      if(c.slots)eq(Object.keys(t.results).sort(),[...arms].sort())
      for(const y of Object.values(t.results)){
        assert.ok(Number.isSafeInteger(y.actions)&&y.actions>0&&y.hash?.length===64)
        eq(y.win,y.winner===t.seat)
        assert.ok(!y.win||!y.timeout)
      }
    }
  }
}
function setup(){
  const weights=parameters(),series=get(source,'plan'),summary=get(logs,'summary')
  const manifest=get(join(home,'../inlet-variety-bank'),'manifest')
  const raw=join(home,'variety',series.provenance.variety)
  eq(digest(series),'3c1a8206282d5b9ef61e396e505dc98c95d8683ea8532e7a9e0f047129bbeee3')
  eq(digest(summary),'c1caa8d48064b0d3c87deb4b5b1024b089ff81548bd55fa464b5bbf9275db1bd')
  eq([series.split,manifest.split,get(logs,'plan').split],['search','search','search'])
  eq([digest(manifest),digest(get(raw,'plan')),digest(weights),manifest.queue.length],
    [series.provenance.queueKey,series.provenance.upstream,series.frozen,1080])
  const ids=b=>manifest.queue.slice(36*(b-1),36*b).map(t=>t.i)
  const started=b=>has(raw,'map-'+(36*(b-1)+1))||existsSync(join(raw,String(ids(b)[0])))
  const seen=new Set()
  const read=rs=>{
    const rows=rs.map(({i,terrain,seat,c,results})=>({i,terrain,seat,c,results,prior:pick(weights,c)}))
    validate(rows,seen)
    return rows
  }
  // 184–204 already trained/calibrated the baseline player. Do not
  // estimate changes from its own in-sample wins.
  const history=read(panel(205,210))
  const plan={revision,source:digest(series),archive:digest(summary),split:'search',baseline:series.frozen,
    history:digest(history),seed:[205,210],screenedThrough:7,lag:2,opponents:'V13.12',
    protocol:'First seat base, later caravan on elimination with >=2 slots. Dynamic opt-in. All limited seats ranked after Shoal, budget twice Shoal orders. No promotion.'}
  return {history,plan,ids,started,read}
}
export function describe(rows){
  const filter=rows.filter(t=>eligible(t.c))
  return {all:stats(rows),target:stats(filter),first:stats(filter.filter(t=>t.c.first)),
    later:stats(filter.filter(t=>!t.c.first)),players:[2,3,4].map(n=>stats(rows.filter(t=>t.c.n===n)))}
}
export async function run(mode,n){
  assert.ok(['verify','run','follow'].includes(mode)&&Number.isInteger(n)&&n>=0&&n<=30)
  const verify=mode==='verify',release=verify?()=>{}:lock(root)
  const stop=()=>!verify&&existsSync(join(root,'STOP'))
  try{
    const {history,plan,ids,started,read}=setup()
    save(root,'plan',plan,verify)
    const seed=history.map(t=>evaluate(train([]),t))
    save(root,'seed',describe(seed),verify)
    let chain=digest(plan),parent=digest(plan),upstream=plan.source,through=0
    const groups={screened:[],started:[],forward:[]}
    function ticket(b){
      const d='ticket-'+b,sealed=has(root,d)
      const model=train(history)
      const maps=ids(b),meta={b,chain,parent,model:digest(model),trainingSeats:history.length,maps}
      save(root,'model-'+b,model,sealed||verify)
      save(root,'commit-'+b,meta,sealed||verify)
      // If a first map starts while writing the commit, mark it as historical.
      const tag=sealed?get(root,d).tag:b<=plan.screenedThrough?'screened':started(b)?'started':'forward'
      assert.ok(Object.hasOwn(groups,tag))
      if(b<=plan.screenedThrough)eq(tag,'screened')
      save(root,d,{...meta,tag},sealed||verify)
      chain=digest({...meta,tag})
    }
    ticket(1);ticket(2)
    for(let b=1;b<=n;b++){
      if(stop())return
      while(!has(source,'closed-'+b)){
        if(verify)throw Error('Incomplete upstream '+b)
        if(mode==='run'||stop())return summary()
        await wait(20000)
      }
      const seal=get(source,'closed-'+b),batch=get(source,'ticket-'+b)
      eq([seal.b,seal.prior,seal.ticket,batch.maps],[b,upstream,digest(batch),ids(b)])
      upstream=digest(seal)
      const current=packed(join(source,'block-'+b,'tapes.json.gz'))
      eq([digest(current),current.chain,current.ids,current.rows.length],
        [seal.tapes,seal.upstream,ids(b),108])
      const origin=read(current.rows)
      eq([...new Set(origin.map(t=>t.i))],ids(b))
      const spec=get(root,'ticket-'+b),model=get(root,'model-'+b)
      eq([spec.maps,spec.model],[ids(b),digest(model)])
      const rows=origin.map(t=>evaluate(model,t)),{tag}=spec
      groups[tag].push(...rows)
      const report={b,parent,source:upstream,ticket:digest(spec),rows:digest(rows),tag,
        stats:describe(rows),cumulative:describe(groups[tag])}
      const sealed=has(root,'closed-'+b)
      save(root,'rows-'+b,rows,verify||sealed)
      save(root,'closed-'+b,report,verify||sealed)
      parent=digest(report);through=b
      history.push(...origin)
      if(b+2<=30)ticket(b+2)
    }
    return summary()
    function summary(){
      const report={through,parent,chain}
      for(const [k,rows] of Object.entries(groups))report[k]=describe(rows)
      save(root,'report-'+through,report,verify)
      console.log(JSON.stringify({root,through,screened:report.screened.target.live,
        started:report.started.all.seats,forward:report.forward.all.seats,
        next:through<30?get(root,'ticket-'+(through+1)).tag:null}))
      return report
    }
  }finally{release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.replace(/^--/,''),Number(process.argv[3]??30))
}
