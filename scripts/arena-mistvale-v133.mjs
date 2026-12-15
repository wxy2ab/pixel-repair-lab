// Disjoint training and rotated evaluation, against frozen V12.4 or V13.1.
import {batch,rows,src,sha,output} from './mistvale-parallel.mjs'
import {maps as draw,pools} from './mistvale-v131-maps.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
const dest=k=>new URL('../training/mistvale/q-v133/'+k,file)
const [split,arm,count,n]=workerData?.startsWith('adaptive133/')?workerData.split('/').slice(1):process.argv.slice(2)
const M=(await import(arm==='prior'||!import.meta.main&&!workerData?.startsWith('adaptive133/')?'./mistvale-v131-runtime.mjs':'./mistvale-v133-runtime.mjs')).M
const pilot=split==='dev'&&['line','combined','reserve','press','surge'].includes(arm)
// Preserve the exact frozen tournament file. Only the separate optional
// search adapter changed after the freeze, audited against the live source.
const frozen=['test','head'].includes(split)&&arm==='final'
const snapshot=frozen?dest('test/controller.js'):dest('dev/'+(['press','surge'].includes(arm)?'pressure':'pilot')+'.js')
if((pilot||frozen)&&M.v133Turn)await import(snapshot)
const hash=()=>sha((arm==='prior'?['v131-weights']:['v133-weights','v133-response-weights','v133-features','v133-policy','v133-growth','v133-response',...(pilot?[]:['v133-selection'])])
  .map(f=>src((pilot||frozen)&&f==='v133-policy'?snapshot:new URL('../games/mistvale/'+f+'.js',file))).join('\n'))
const key=split+'/'+arm
const games={train:930,dev:960,test:1000,head:1040,confirm:1080}
const line=a=>a.map(row=>JSON.stringify(row)+'\n').join('')
const json=v=>JSON.stringify(v,null,2)+'\n'
export function schedule(split,count){
  assert.ok(Object.hasOwn(games,split)&&count<=1000&&count>0&&count%6===0)
  const jobs=[]
  for(const sides of [2,3,4]){
    const offset=games[split]*6
    for(const [i,orig] of draw('dev',sides,count,offset).entries()){
      const seed=games[split]*1e6+(sides-2)*1e7+(i*3251087+1273613)%1e7
      const config={...orig,seed}
      // Sample different visibility at identical quotas. Rotate each
      // choice through the four possible victory objectives.
      if(config.townLimits?.actions===1&&Math.floor(i/6)%3===1)
        config.fog=(i%6===2?'off':'partial')
      for(let seat=0;seat<sides;seat++){
        if(split==='train'&&seat!==Math.floor(i/6)%sides)continue
        jobs.push({i,config,seat})
      }
    }
  }
  return jobs
}
export function play(job){
  let count=0,plans=0,estimate=0
  const model={...M.v133Model,...(arm==='final'?{}:{force:arm}),
    track(info){count++;plans+=Number(!!info.pair);estimate+=info.q}}
  const api=Object.assign(Object.create(M),{v13Turn:s=>arm==='prior'?M.v131Turn(s):M.v133Turn(s,model),
    ...(split==='head'?{v12dTurn:s=>M.v131Turn(s)}:{})})
  const result=match(job,{M:api,playFFA})
  return {...result,changes:count,pairs:plans,forecast:Math.round(estimate*100)/100}
}
function validate(data,jobs){
  assert.equal(data.length,jobs.length)
  const terrain=new Set()
  for(const [j,t] of data.entries()){
    const {i,config,seat,result:r}=t
    assert.deepEqual({i,config,seat},jobs[j])
    if(!j||jobs[j-1].config.seed!==config.seed){
      assert.ok(!terrain.has(t.terrainHash))
      terrain.add(t.terrainHash)
    }else assert.equal(t.openingHash,data[j-1].openingHash)
    assert.ok(Number.isFinite(t.forecast))
    assert.equal(r.winner===null,['draw','timeout'].includes(r.reason))
    if(r.winner!==null)assert.ok(r.reason==='expedition'&&r.city[r.winner].complete)
  }
}
async function main(){
  const jobs=schedule(split,+count)
  const isSummary=process.argv.includes('--summary')
  if(!isSummary&&!workerData)assert.ok(['prior','final',...M.v133Names??[]].includes(arm))
  const id=['adaptive133',split,arm,count,n,hash()].join('/')
  const data=isSummary?rows(dest(key+'.jsonl')):await batch(file,id,jobs,play,n)
  if(!data)return
  validate(data,jobs)
  const meta={split,arm,count:+count,model:hash(),games:data.length,sha:sha(line(data)),
    wins:data.filter(t=>t.result.winner===t.seat).length,timeouts:data.filter(t=>t.result.reason==='timeout').length,
    changed:data.filter(t=>t.changes).length,actions:data.reduce((a,t)=>a+t.changes,0),pairs:data.reduce((a,t)=>a+t.pairs,0)}
  if(split!=='train'&&split!=='head'){
    meta.report=evaluate(data)
    meta.bySize=Object.fromEntries(Object.entries(pools).map(([name,p])=>[name,evaluate(data.filter(g=>g.config.sides===p))]))
    if(arm!=='prior'){
      const base=rows(dest(split+'/prior.jsonl'))
      assert.equal(sha(line(base)),JSON.parse(src(dest(split+'/prior.json'))).sha)
      meta.paired=paired(data,base)
    }
  }
  if(isSummary)assert.equal(process.argv.at(-1),'--verify')
  output(dest(key+'.jsonl'),line(data))
  output(dest(key+'.json'),json(meta))
  console.log(key,meta.games,meta.wins,meta.timeouts,meta.changed,meta.actions,meta.pairs,meta.paired?.all.gapPP)
}
if(import.meta.main||workerData?.startsWith('adaptive133/'))await main()
