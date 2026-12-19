// Append both diagnostics to the hard-training archive. The menu replay
// stores every choice. Convert its overrides to ordinary action evidence
// and check each one against the original board before accepting a win.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {history,sameAssignment} from './mistvale-evolution-entry-sector-archive.mjs'
import {checkedBook,verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {previous,run as opening} from './mistvale-evolution-mandate-opening.mjs'
import {run as unpruned} from './mistvale-evolution-mandate-unpruned.mjs'

const revision=version([import.meta.url,...['entry-archive','entry-sector-archive','march-recover','joint-recover',
  'mandate-chain','mandate-unpruned','mandate-stalled','mandate-opening'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const folder=key=>join(home,'recovery',key)
const load=key=>checkedBook(key,read(join(folder(key),'summary.json')))
export function evidence(data,seat){
  const events=data.menus.filter(m=>m.choice).map(m=>{
    const [who,round,action]=data.trace[m.offset]
    assert.deepEqual([who,round],[seat,m.round])
    return {offset:m.offset,round,action,stage:m.kind,proposal:m.plans[m.choice].name}
  })
  assert.ok(events.length)
  return {...data,events}
}
export async function archive({verify=false}={}){
  const prior=load(previous),past=history(prior,load)
  const wide=await unpruned({verify:true}),early=await opening({verify:true})
  const all=hard()
  assert.deepEqual(all.rows.map(t=>t.id),prior.ids)
  assert.deepEqual(wide.jobs.map(t=>t.arm.task.id),prior.attempts.filter(t=>!t.formation).map(t=>t.id))
  const jobs=new Map(all.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)
  const attempts=[],extra=[]
  function add(id,mode,path,link,result,origin){
    const job=jobs.get(id),{seat,config}=job.proof.row
    const item=packed(path)
    assert.equal(link,item.link)
    const data=mode==='opening'?evidence(item.data,seat):item.data
    assert.deepEqual(check(job,data),result)
    const attempt={id,j:prior.ids.indexOf(id),seat,players:config.races.length,mode,
      terrain:job.base.terrain,base:job.base.hash,combat:job.base.combat,link,result,
      first:data.events[0].offset,orders:data.events.length,origin,file:relative(root,path).replaceAll('\\','/')}
    sameAssignment(prior.attempts.find(t=>t.id===id),attempt)
    attempts.push(attempt)
    if(result.win){
      const w=witness(job,mode,data,result,{...origin,source:link},verify)
      audit(w)
      extra.push(w)
    }
  }
  for(const [i,r] of wide.rows.entries()){
    const t=prior.attempts.find(t=>t.link===r.prior)
    assert.ok(t&&!t.formation&&t.id===r.id)
    add(r.id,'unpruned',wide.jobs[i].file,r.link,r.result,{key:wide.key,prior:r.prior})
  }
  for(const r of early.rows)for(const [i,a] of r.attempts.entries()){
    const file=join(early.dir,'games',r.id+'-'+i+'.json.gz')
    add(r.id,'opening',file,a.link,a.result,{key:early.key,baseline:r.link,parent:a.parent,i})
  }
  assert.equal(new Set(attempts.map(t=>t.link)).size,attempts.length)
  const union=combine(prior,extra),full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(union.best,full.best)
  assert.deepEqual(union.remaining,full.remaining)
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const receipts={unpruned:wide.summary,opening:early.summary}
  const body={revision,previous,ids:prior.ids,extra,receipts,attempts,...union,cumulative}
  const key=digest(body)
  write(folder(key),'summary',{key,...body},verify)
  history(load(key),load)
  console.log(JSON.stringify({key,attempts:attempts.length,added:union.added,files:extra.map(t=>t.file),
    training:union.training,remaining:union.remaining.length}))
  return {key,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values)
