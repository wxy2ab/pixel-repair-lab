// Append all completed hard-search trials to the recovery chain. Keep
// failed and superseded proposals, but never count a scan as a played match.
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
import {previous,run as frontier} from './mistvale-evolution-frontier-games.mjs'
import {run as sensitivity} from './mistvale-evolution-frontier-sensitivity.mjs'
import {run as crossing} from './mistvale-evolution-frontier-crossing.mjs'
import {run as outrider} from './mistvale-evolution-outrider-games.mjs'
import {run as campaign} from './mistvale-evolution-outrider-campaign.mjs'
import {run as regroup} from './mistvale-evolution-outrider-regroup.mjs'
import {run as reserve} from './mistvale-evolution-outrider-reserve.mjs'
const groups=[
  ['frontier',frontier],['sensitivity',sensitivity],['crossing',crossing],
  ['outrider',outrider,{phase:'wave'}],['harry',outrider,{phase:'harry'}],
  ['campaign',campaign,{phase:'storm'}],['regroup',regroup,{until:4}],['reserve',reserve,{until:6}]]
const revision=version([import.meta.url,...['frontier-games','frontier-sensitivity','frontier-crossing',
  'outrider-games','outrider-campaign','outrider-regroup','outrider-reserve','bastion-garrison',
  'entry-archive','entry-sector-archive','march-recover','joint-recover'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export async function archive(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const prior=load(previous),past=history(prior,load),db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  prior.best.forEach(audit)
  const receipts={},attempts=[],extra=[]
  const used=new Set(),scans=[]
  for(const [name,run,options] of groups){
    const set=await run({...options,verify:true})
    const wins=set.rows.filter(t=>t.actual.result.win).map(t=>t.link)
    if(set.parent){
      assert.equal(digest(set.summary),set.parent)
      assert.deepEqual(read(join(set.db.dir,'verified.json')),{parent:set.parent,wins})
    }
    receipts[name]={key:set.db.key,parent:digest(set.summary),n:set.rows.length,wins}
    for(const [index,t] of set.all.entries()){
      const mode=name+'-'+t.task.arm
      const {job,file,key}=t,{seat,config}=job.proof.row
      const {id,actual,link}=set.rows[index]
      assert.ok(prior.remaining.includes(id))
      assert.equal(job.id,id)
      assert.deepEqual(job.proof,jobs.get(id).proof)
      assert.ok(!used.has(key))
      used.add(key)
      const {data,log,first}=packed(file)
      assert.equal(link,digest(name==='crossing'?[key,data,log,first]:[key,data,log]))
      const source={mode,link,key,file:relative(root,file).replaceAll('\\','/')}
      if(!data){
        assert.equal(name,'crossing')
        assert.equal(first,null)
        assert.equal(actual.result.win,false)
        scans.push({id,...source})
        continue
      }
      const record={id,j:prior.ids.indexOf(id),seat,players:config.races.length,terrain:job.base.terrain,
        combat:job.base.combat,base:job.base.hash,...source,
        first:data.events[0]?.offset??null,round:data.events[0]?.round??null,
        orders:data.events.length,result:actual.result}
      attempts.push(record)
      if(!record.result.win)continue
      if(!set.parent)assert.deepEqual(read(join(set.db.dir,'proof-'+t.task.arm+'-'+id+'.json')),{key,link})
      const w=witness(job,mode,data,record.result,{mode,key,source:link},verify)
      audit(w)
      extra.push(w)
    }
  }
  assert.equal(used.size,attempts.length+scans.length)
  const union=combine(prior,extra)
  assert.ok(union.added.every(id=>prior.remaining.includes(id)))
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const body={revision,previous,ids:prior.ids,receipts,attempts,scans,extra,...union,cumulative}
  const key=digest(body),dir=join(home,'recovery',key)
  write(dir,'summary',{key,...body},verify)
  history(load(key),load)
  console.log(JSON.stringify({key,attempts:attempts.length,scans:scans.length,witnesses:extra.length,training:union.training,
    remaining:union.remaining.length,winning:union.best.filter(w=>union.added.includes(w.id)).map(w=>[w.id,w.mode,w.file])}))
  return {key,dir,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
