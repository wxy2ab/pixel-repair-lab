// Confidence intervals resample whole openings, never individual seats.
import assert from 'node:assert/strict'
import {dir,labels,schedule} from './mistvale-v12b-maps.mjs'
import {src,sha,output,rows} from './mistvale-parallel.mjs'
import {M} from './mistvale-v12b-runtime.mjs'

const read=f=>new URL(f,dir)
const fit=JSON.parse(src(read('fit.json')))
assert.equal(fit.modelSHA256,sha(JSON.stringify(M.v12LeagueModel)))
const data=[],hashes=new Set(),seeds=new Set()
for(const label of labels){
  for(const split of ['train','test']){
    const stem=label+'-'+split
    const meta=JSON.parse(src(read(stem+'.json')))
    const f=read(stem+'.jsonl')
    assert.equal(meta.sha256,sha(src(f)))
    const records=rows(f),training=split==='train',plans=M.v12LeagueNames[label]
    const jobs=schedule(label,training,training?plans.length:1)
    assert.equal(records.length,jobs.length)
    const local=new Map()
    for(const [i,r] of records.entries()){
      const {config,seat,option}=jobs[i],n=config.sides??2
      assert.deepEqual([r.i,r.config,r.seat],[jobs[i].i,config,seat])
      const {winner,reason,commands,city,losses}=r.result
      assert.equal(commands.length,n)
      assert.equal(losses.length,n)
      assert.ok(commands.every(k=>k>0)&&r.turns.length===n&&r.turns.every(k=>k>0))
      assert.equal(winner===null,['draw','timeout'].includes(reason))
      if(winner!==null){
        assert.ok(Number.isSafeInteger(winner)&&winner>=0&&winner<n)
        if(n>2){
          assert.ok(city[winner].complete)
          assert.ok(r.result.outAt.every((t,j)=>(j===winner)===(t===null)))
        }
      }
      assert.match(r.actionsSHA256,/^[a-f0-9]{64}$/)
      if(!local.has(config.seed)){
        assert.ok(!hashes.has(r.openingHash)&&!seeds.has(config.seed))
        hashes.add(r.openingHash)
        seeds.add(config.seed)
        local.set(config.seed,r.openingHash)
      }
      assert.equal(r.openingHash,local.get(config.seed))
      if(training)assert.equal(r.plan,plans[option])
      else {
        const q=M.v12Values(r.x,M.v12LeagueModel[label])
        assert.equal(r.plan,plans[q.indexOf(Math.max(...q))])
        data.push(r)
      }
    }
    assert.equal(local.size,meta.maps)
    if(training)assert.equal(meta.sha256,fit[label].sha256)
  }
}
const pct=n=>Math.round(1000*n)/10
function interval(rows,n){
  const sums=new Map()
  for(const {config,seat,result} of rows){
    const value=result.winner===null?0:result.winner===seat?1:-1/(n-1)
    sums.set(config.seed,(sums.get(config.seed)??0)+value/n)
  }
  const means=[...sums.values()]
  assert.equal(means.length*n,rows.length)
  let rng=7122026
  const pick=()=>Math.floor(means.length*((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296))
  const samples=[]
  for(let i=0;i<5000;i++){
    let sum=0
    for(let j=0;j<means.length;j++)sum+=means[pick()]
    samples.push(sum/means.length)
  }
  samples.sort((a,b)=>a-b)
  return [pct(samples[125]),pct(samples[4874])]
}
function summarize(rows,n){
  const wins=rows.filter(r=>r.result.winner===r.seat).length
  const draws=rows.filter(r=>r.result.winner===null).length
  const losses=rows.length-wins-draws
  const a=wins/rows.length,b=losses/(rows.length*(n-1))
  return {maps:rows.length/n,games:rows.length,wins,draws,losses,
    timeouts:rows.filter(r=>r.result.reason==='timeout').length,
    v12bPct:pct(a),v11PerSeatPct:pct(b),gapPoints:pct(a-b),gap95:interval(rows,n)}
}
const fog=r=>r.config.fog==='all'
const single=r=>r.config.townLimits?.actions===1&&r.config.townLimits.trade===1
const city=r=>r.config.mode==='city',sweep=r=>r.config.victory==='eliminate'
const groups={all:()=>true,fog,single,city,sweep,fogSingle:r=>fog(r)&&single(r),
  fogCity:r=>fog(r)&&city(r),fogSweep:r=>fog(r)&&sweep(r),
  citySweep:r=>city(r)&&sweep(r),fogSingleCitySweep:r=>fog(r)&&single(r)&&city(r)&&sweep(r)}
const result={}
for(const n of [2,3,4]){
  const set=data.filter(r=>(r.config.sides??2)===n)
  const summary=result[n]={}
  for(const [name,filter] of Object.entries(groups)){
    const part=set.filter(filter)
    if(part.length)summary[name]=summarize(part,n)
  }
  console.log(n,summary.all)
}
output(read('generalization.json'),JSON.stringify(result,null,2)+'\n')
