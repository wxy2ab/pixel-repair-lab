// Link the complete matched search and counterfactual book, retaining
// rejected branches and the independent, uncached victory fingerprints.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {history} from './mistvale-evolution-entry-sector-archive.mjs'
import {verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {previous,run as split} from './mistvale-evolution-circuit-split.mjs'
import {previous as base,run as flank} from './mistvale-evolution-circuit-flank.mjs'
const revision=version([import.meta.url,...['circuit-split','circuit-flank','circuit-wave','circuit-detachment','bastion-garrison',
  'entry-archive','entry-sector-archive','march-recover','joint-recover'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export async function archive(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const prior=load(previous),past=history(prior,load),db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  prior.best.forEach(audit)
  const receipts={},attempts=[],extra=[]
  assert.equal(previous,base)
  for(const [name,run] of Object.entries({split,flank})){
    const set=await run({verify:true})
    const wins=set.rows.filter(t=>t.actual.result.win).map(t=>t.link)
    assert.deepEqual(read(join(set.db.dir,'verified.json')),{parent:set.parent,wins})
    receipts[name]={key:set.db.key,parent:set.parent,n:set.rows.length,wins}
    assert.equal(set.rows.length,set.all.length)
    for(const [index,t] of set.all.entries()){
      const {job,file,key}=t,{seat,config}=job.proof.row
      const {id,actual,link,arm}=set.rows[index]
      const mode='circuit-'+name+'-'+arm
      assert.ok(prior.remaining.includes(id))
      assert.equal(job.id,id)
      assert.deepEqual(job.proof,jobs.get(id).proof)
      const item=packed(file)
      const {data,log}=item
      assert.equal(link,digest([key,data,log]))
      const record={id,j:prior.ids.indexOf(id),seat,players:config.races.length,terrain:job.base.terrain,
        combat:job.base.combat,base:job.base.hash,mode,link,key,file:relative(root,file).replaceAll('\\','/'),
        first:data.events[0]?.offset??null,round:data.events[0]?.round??null,
        orders:data.events.length,parent:t.spec.parent,from:t.spec.from,controlled:log.length,
        direct:log.filter(e=>e.action.kind==='attack').length,
        strikesOnLeader:log.filter(e=>e.action.kind==='attack'&&e.action.target===(e.target??e.focus)).length,
        release:log.find(e=>e.go)?.round??null,point:log[0]?.point??null,result:actual.result}
      attempts.push(record)
      if(!record.result.win)continue
      const w=witness(job,mode,data,record.result,{mode,key,source:link},verify)
      audit(w)
      extra.push(w)
    }
  }
  const details=Object.entries(Object.groupBy(attempts,t=>t.mode.split('-')[1])).map(([name,rows])=>({
    name,count:rows.length,changed:rows.filter(r=>r.controlled).length,release:rows.filter(r=>r.release!==null).length,
    hits:rows.filter(r=>r.strikesOnLeader>0).length,attacks:rows.reduce((n,r)=>n+r.direct,0),
    timeout:rows.filter(r=>r.result.timeout).length,win:rows.filter(r=>r.result.win).length
  }))
  const union=combine(prior,extra)
  assert.ok(union.added.every(id=>prior.remaining.includes(id)))
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const body={revision,previous,ids:prior.ids,receipts,details,attempts,extra,...union,cumulative}
  const key=digest(body),dir=join(home,'recovery',key)
  write(dir,'summary',{key,...body},verify)
  history(load(key),load)
  console.log(JSON.stringify({key,details,attempts:attempts.length,witnesses:extra.length,training:union.training,
    remaining:union.remaining.length,winning:union.best.filter(w=>union.added.includes(w.id)).map(w=>[w.id,w.mode,w.file])}))
  return {key,dir,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
