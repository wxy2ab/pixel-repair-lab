// Keep the complete proof for each solution. Compare only victories on the
// same physical assignment. A second victory never earns another solved map.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {cohort} from './mistvale-evolution-joint-audit.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {record} from './mistvale-evolution-march-archive.mjs'
import {run,unpack} from './mistvale-evolution-joint-games.mjs'
import {trials} from './mistvale-evolution-joint-bank-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const revision=version([import.meta.url,...['joint-games','joint-bank-games','joint-boost',
  'march-archive','march-recover','duty-rescue'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const name=p=>relative(root,p).replaceAll('\\','/')
export function witness(job,mode,data,result,origin,verify){
  const link=digest([origin,data])
  const file=join(root,'training/mistvale/evolution/joint-wins',link+'.json.gz')
  if(!verify&&!existsSync(file))compress(file,{link,origin,data})
  const saved=packed(file)
  assert.equal(saved.link,link)
  assert.equal(digest([saved.origin,saved.data]),link)
  return {...record(job,mode,name(file),data,link,result),origin}
}
export async function recover({verify=false,windows=['approach','attrition'],bank=true}={}){
  const {plan:{source}}=cohort()
  const {key,...prior}=read(join(home,'recovery',source,'summary.json'))
  assert.equal(key,source)
  assert.equal(digest(prior),source)
  const extra=[],receipts={}
  assert.equal(new Set(windows).size,windows.length)
  for(const window of windows){
    const db=await run({window,verify:true})
    receipts[window]=db.summary
    for(const [i,job] of db.jobs.entries()){
      const {row,value}=unpack(job)
      assert.deepEqual(row,db.rows[i])
      assert.ok(prior.remaining.includes(row.id))
      for(const [branch,t] of value.results.entries()){
        if(!t.result.win)continue
        const origin={window,round:row.round,branch,script:t.script,source:row.link}
        extra.push(witness(job.record,'joint-'+window,t.data,t.result,origin,verify))
      }
    }
  }
  if(bank)for(const mode of ['bank','early']){
    const db=trials.readTrial('hard',mode)
    assert.deepEqual(prior.ids,db.jobs.map(t=>t.id))
    receipts[mode]=db.summary
    for(const job of db.jobs){
      const {row,data}=trials.unpack(job)
      assert.deepEqual(row,db.rows[job.j])
      const {control,trial}=row.results
      assert.equal(control.win,false)
      if(!trial.win)continue
      extra.push(witness(job,'boost-'+mode,data,trial,{mode,source:row.link},verify))
    }
  }
  const union=combine(prior,extra)
  for(const w of union.best){
    const copy=packed(join(root,w.file))
    assert.equal(copy.link,w.link)
    assert.equal(copy.data.hash,w.result.hash)
    assert.equal(traceHash(copy.data.trace),copy.data.hash)
    assert.equal(copy.data.result.winner,w.seat)
    assert.equal(copy.data.combat,w.combat)
    assert.equal(copy.data.terrain,w.terrain)
  }
  const body={revision,previous:key,ids:prior.ids,receipts,extra,...union}
  const stamp=digest(body),folder=join(home,'recovery',stamp)
  write(folder,'summary',{key:stamp,...body},verify)
  console.log(JSON.stringify({key:stamp,added:union.added,improved:union.improved,
    training:union.training,wins:extra.map(t=>[t.id,t.mode,t.result.rounds,t.result.losses])}))
  return {folder,key:stamp,body}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{verify:{type:'boolean'},first:{type:'boolean'}}})
  await recover(o.first?{windows:['approach'],bank:false,verify:o.verify}:o)
}
