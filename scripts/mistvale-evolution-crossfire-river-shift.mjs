// Stop optimizing support/opening choices if both stalled. Interpolate an
// untried position margin between two measured training interventions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,stagePath,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {extendedBatch,simulation} from './mistvale-evolution-workers.mjs'
import {version,packed,match,unpack} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {prepare,verifyGame} from './mistvale-evolution-compass-river-check.mjs'
import {checkRow} from './mistvale-evolution-quota-labels.mjs'
import {ledger} from './mistvale-evolution-bastion-river.mjs'
import {choose} from './mistvale-evolution-bastion-river-queue.mjs'
import {home,assess,select,next} from './mistvale-evolution-crossfire-river-cycle.mjs'

const code=version([import.meta.url,'mistvale-evolution-crossfire-river-cycle.mjs',
  'mistvale-evolution-bastion-river-queue.mjs','mistvale-evolution-position.mjs'])
const get=(d,k)=>read(join(d,k+'.json'))
export function interpolate(records){
  const archive=new Set(records.map(t=>t.margin))
  const byMargin=Map.groupBy(records,t=>t.margin)
  const rows=[...byMargin].map(([margin,experiments])=>{
    const sum=k=>experiments.reduce((n,r)=>n+r[k],0)
    const n=sum('games')
    const value=(sum('net')-.5*Math.max(0,sum('timeouts')))/n
    return {margin,n,value,moved:sum('changed')}
  }).sort((a,b)=>a.margin-b.margin)
  const options=[]
  for(let j=1;j<rows.length;j++){
    const l=rows[j-1],r=rows[j],margin=Math.round((l.margin+r.margin)/2)
    if(archive.has(margin)||l.moved<12||r.moved<12||l.value<0||r.value<0)continue
    const merit=(l.value+r.value)/2+.25*Math.min(l.value,r.value)
    if(merit>0)options.push({margin,merit,neighbors:[l.margin,r.margin]})
  }
  return options.sort((a,b)=>b.merit-a.merit||a.margin-b.margin)
}
function experiments(stage){
  const rows=[],roots=[]
  for(let n=5;n<=stage;n++){
    const d=stagePath(river,n),s=get(d,'summary'),batch=packed(join(d,'examples.json.gz'))
    assert.equal(s.stage,n)
    assert.equal(s.hashes.data,digest(batch))
    assert.equal(get(stagePath(river,n-1),'summary').champion,0)
    const e=batch.experiment
    for(const r of batch.player)roots.push(r.seed)
    if(e?.family!=='position')continue
    const {gate:g,changed}=e
    assert.equal(g.games,s.maps)
    rows.push({stage:n,source:s.hashes.data,margin:e.patch.position.margin,changed,games:g.games,
      net:g.gained-g.lost,timeouts:g.candidate.timeouts-g.base.timeouts})
  }
  return {rows,seeds:[...new Set(roots)]}
}
// The trigger reads only the first screening batch. Never use the original
// player's second-batch performance to decide whether to try a new family.
export function decision(source){
  assert.match(source,/^[0-9a-f]{64}$/)
  const d=join(home,'cycles',source),p=get(d,'plan'),fit=get(d,'fit')
  assert.equal(source,digest(p))
  assert.equal(p.fit,digest(fit))
  assert.equal(p.engine,simulation())
  const {stage,perSide}=p
  const prior=ledger(stage-1)
  assert.equal(fit.tip,prior.tip)
  const first=get(d,'stage-'+(stage+1)+'-results'),panel=get(d,'stage-'+(stage+1)+'-panel')
  assert.equal(first.id,digest([source,panel]))
  assert.equal(panel.prior,fit.commit)
  const id=digest({source:first.id,pool:{champion:fit.champion}})
  const evidence=first.results.map(({index,kind,rows,stats})=>{
    assert.equal(rows.length,panel.rows.length)
    for(const [j,r] of rows.entries()){
      const {job,terrain,base}=panel.rows[j]
      assert.deepEqual(r.base,base)
      const key=digest([id,'play',job,fit.models[index],undefined])
      const row=unpack({key,job,file:join(d,'games',[stage+1,job.i,index].join('-')+'.json.gz')})
      assert.equal(digest(row),r.proof)
      assert.deepEqual(verifyGame(row,job,terrain),r.candidate)
    }
    assert.deepEqual(assess(rows),stats)
    return {index,kind,changed:stats.changed,net:stats.net,reason:stats.reason}
  })
  assert.ok(evidence.length===2&&evidence.every(t=>t.net<=0),'No common stall')
  const {rows,seeds}=experiments(stage),ranked=interpolate(rows)
  const proposals=[fit.submitted,...ranked.map(t=>({...fit.champion,stage,position:{margin:t.margin}}))]
  const selection=choose({prior,proposals})
  assert.ok(selection.weights?.position,'No novel interpolated policy')
  return {code,source,engine:p.engine,stage,perSide,evidence,screen:digest(first),rows,ranked,selection,
    champion:fit.champion,trainingSeeds:seeds,commit:fit.commit}
}
export async function shift({source,threads=1,verify=false,repeat=false}){
  assert.ok([1,2].includes(threads))
  if(repeat)assert.ok(!process.execArgv.length&&!process.env.NODE_OPTIONS,'Native Node only')
  const plan=decision(source),key=digest(plan),folder=join(home,'shift',key)
  const done=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=done?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,done)
    const weights=plan.selection.weights,pool={champion:plan.champion},batches=[]
    const seen=new Set(plan.trainingSeeds),terrains=new Set(),checks=[]
    let prior=plan.commit
    for(const n of [plan.stage+1,plan.stage+2]){
      const p=prepare({stage:n}),commit=get(stagePath(river,n),'summary')
      assert.equal(p.plan.prior,prior)
      assert.equal(commit.hashes.prev,prior)
      assert.deepEqual(p.plan.weights.base,plan.champion)
      const chosen=select(p.plan.slots.map(t=>t.job),plan.perSide)
      const controls=chosen.map(job=>{
        const k=digest([p.plan.search,'search',job,undefined,p.plan.budget])
        const r=unpack({job,key:k,file:p.searchFile(job.i)})
        checkRow(r,job,p.plan.budget)
        assert.ok(!seen.has(job.config.seed)&&!terrains.has(r.terrain))
        seen.add(job.config.seed);terrains.add(r.terrain)
        return r
      })
      const matrix={n,prior,chosen,proofs:controls.map(digest)}
      write(folder,'matrix-'+n,matrix,done)
      const tasks=chosen.map(({probe,...job})=>({job,type:'play',weights,
        file:join(folder,'games',n+'-'+job.i+'.json.gz')}))
      const games=await extendedBatch({tasks,pool,threads,source:digest([key,matrix]),verify:done,
        progress:(i,total)=>console.error(n,i+'/'+total)})
      const rows=games.map((r,j)=>{
        const {job}=tasks[j],control=controls[j],base=control.root
        const candidate=verifyGame(r,job,control.terrain)
        let k=0,first=null
        if(candidate.hash!==base.hash){
          while(k<r.trace.length&&JSON.stringify(r.trace[k])===JSON.stringify(control.trace[k]))k++
          assert.equal(r.trace[k][0],job.seat)
          assert.deepEqual(r.trace[k].slice(0,2),control.trace[k].slice(0,2))
          first={offset:k,round:r.trace[k][1],before:control.trace[k][2],after:r.trace[k][2]}
        }
        return {i:job.i,seed:job.config.seed,sides:job.config.sides,seat:job.seat,base,candidate,first,proof:digest(r)}
      })
      const result={n,stats:assess(rows),rows}
      write(folder,'result-'+n,result,done)
      const different=rows.filter(t=>t.first),flips=different.filter(t=>t.base.win!==t.candidate.win)
      if(repeat)for(const r of (flips.length?flips:different.slice(0,1))){
        runtime()
        const {job}=tasks.find(t=>t.job.i===r.i),game=match(job,pool,weights)
        assert.equal(digest(game),r.proof)
        checks.push({n,i:r.i,proof:r.proof,commands:game.trace.length,won:r.candidate.win})
      }
      batches.push(result)
      prior=digest(commit)
    }
    const summary={key,source,position:weights.position,action:next(...batches.map(t=>t.stats)),
      batches:batches.map(t=>({n:t.n,hash:digest(t),...t.stats})),promotion:false,trainingOnly:true}
    write(folder,'summary',summary,done)
    if(repeat)write(folder,'native',{key,checks},verify)
    return {folder,summary,checks}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{source:{type:'string'},threads:{type:'string'},run:{type:'boolean'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  assert.ok(!!v.run!==!!(v.verify||v.repeat))
  console.log(JSON.stringify(await shift({...v,threads:Number(v.threads??1)})))
}
