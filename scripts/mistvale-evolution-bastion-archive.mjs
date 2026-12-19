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
import {previous,load,run as guard} from './mistvale-evolution-bastion-games.mjs'
import {run as garrison} from './mistvale-evolution-bastion-garrison.mjs'
import {run as hold} from './mistvale-evolution-bastion-hold.mjs'
import {run as ablate} from './mistvale-evolution-bastion-ablate.mjs'

const revision=version([import.meta.url,...['bastion-games','bastion-garrison','bastion-hold','bastion-ablate',
  'bastion-policy','bastion-muster','bastion-relief','entry-archive','entry-sector-archive','march-recover',
  'joint-recover'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export async function archive(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const prior=load(previous),past=history(prior,load),db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  prior.best.forEach(audit)
  const receipts={},attempts=[],extra=[]
  for(const [arm,run,until] of [['guard',guard,3],['muster',garrison,3],['hold',hold,1],['ablate',ablate,null]]){
    const mode='bastion-'+arm
    const set=await run({until,verify:true})
    const wins=set.rows.filter(t=>t.actual.result.win).map(t=>t.link)
    if(wins.length){
      const proof=read(join(set.db.dir,until?'repeat-'+until+'.json':'repeat.json'))
      assert.deepEqual(proof,{parent:set.parent,wins})
    }
    receipts[mode]={key:set.db.key,parent:set.parent,n:set.rows.length,wins}
    for(const [index,t] of set.all.entries()){
      const {job,file,key}=t,{seat,config}=job.proof.row
      const {id,actual,link}=set.rows[index]
      assert.ok(prior.remaining.includes(id))
      assert.equal(job.id,id)
      assert.deepEqual(job.proof,jobs.get(id).proof)
      const {data,log}=packed(file)
      assert.equal(link,digest([key,data,log]))
      const record={id,j:prior.ids.indexOf(id),seat,players:config.races.length,terrain:job.base.terrain,
        combat:job.base.combat,base:job.base.hash,mode,link,key,file:relative(root,file).replaceAll('\\','/'),
        first:data.events[0]?.offset??null,round:data.events[0]?.round??null,
        orders:data.events.length,result:actual.result}
      attempts.push(record)
      if(!record.result.win)continue
      const w=witness(job,mode,data,record.result,{mode,key,source:link},verify)
      audit(w)
      extra.push(w)
    }
  }
  const union=combine(prior,extra)
  assert.deepEqual(union.added,['1-92','2-76'])
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),dir=join(home,'recovery',key)
  write(dir,'summary',{key,...body},verify)
  history(load(key),load)
  console.log(JSON.stringify({key,attempts:attempts.length,witnesses:extra.length,training:union.training,
    remaining:union.remaining.length,winning:union.best.filter(w=>union.added.includes(w.id)).map(w=>[w.id,w.mode,w.file])}))
  return {key,dir,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
