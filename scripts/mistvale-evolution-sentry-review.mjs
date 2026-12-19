// Read only sealed generations, in order. Keep development games out
// of diagnosis and do not mix the training opponents in coverage totals.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,setup} from './mistvale-evolution-sentry-lab.mjs'
import {folder,sequence,checkpoint} from './mistvale-evolution-sentry-cycle.mjs'
import {run as replies} from './mistvale-evolution-sentry-response.mjs'
import {run as costs,location as prices} from './mistvale-evolution-sentry-cost.mjs'
import {run as atlas} from './mistvale-evolution-sentry-atlas.mjs'

const revision=version([import.meta.url,...['sentry-cycle','sentry-lab','sentry-atlas','sentry-cost',
  'sentry-response','sentry-fit','sentry-strike','sentry-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const location=join(home,'review',revision)
export function combine(history){
  assert.ok(history.length&&new Set(history.map(h=>h.index)).size===history.length)
  const sum=f=>history.reduce((n,h)=>n+f(h),0)
  const wins={base:sum(h=>h.full.base),joint:sum(h=>h.full.joint.wins),solo:sum(h=>h.full.solo.wins),
    armed:sum(h=>h.cost.armed.wins),net:sum(h=>h.cost.net.wins),adaptive:sum(h=>h.forward.wins)}
  const routes={earlier:sum(h=>h.options.earlier),full:sum(h=>h.options.expanded),
    jointOnly:sum(h=>h.options.jointOnly),soloOnly:sum(h=>h.options.soloOnly),both:sum(h=>h.options.both)}
  assert.equal(routes.full,routes.earlier+routes.jointOnly+routes.soloOnly+routes.both)
  return {indices:history.map(h=>h.index),n:sum(h=>h.full.n),wins,routes,
    attempts:sum(h=>h.full.opportunities),placed:sum(h=>h.full.cover),screen:sum(h=>h.replies.joint.screen),
    guardAttackChange:sum(h=>h.replies.joint.attacked-h.replies.base.attacked),
    lossesChange:sum(h=>h.replies.joint.replyLoss-h.replies.base.replyLoss)}
}
async function waitFor(n){
  const until=Date.now()+86400000
  while(!existsSync(join(folder,String(n),'seal.json'))){
    const pid=Number(readFileSync(join(folder,'trainer.pid'),'utf8'))
    assert.ok(Number.isInteger(pid)&&pid>0)
    process.kill(pid,0)
    assert.ok(Date.now()<until,'Still waiting for cycle producer')
    await delay(30000)
  }
}
export async function review({count=6,follow=false,verify=false}={}){
  assert.ok(Number.isInteger(count)&&count>=1&&count<=sequence.length&&!(follow&&verify))
  const release=verify?()=>{}:lock(location)
  const history=[]
  try{
    for(let n=1;n<=count;n++){
      if(follow)await waitFor(n)
      const {key,summary:s}=checkpoint(n)
      const dir=join(location,String(n)),index=sequence[n-1]
      const cached=existsSync(join(dir,'seal.json'))
      if(cached&&!verify){
        const report=read(join(dir,'summary.json'))
        assert.equal(read(join(dir,'seal.json')).hash,digest(report))
        assert.equal(report.key,key)
        history.push(report.entry)
        continue
      }
      const db=setup(index)
      assert.deepEqual(read(join(db.dir,'summary.json')),s.origin)
      const check=join(prices,String(index),'verified.json')
      const a=replies(index,verify).summary,b=costs(index,{verify,repeat:index<=13&&!verify&&!existsSync(check)})
      if(index<=13)assert.equal(read(check).source,digest(b))
      assert.equal(a.source,digest(s.origin))
      assert.equal(b.source,digest(s.origin))
      const entry={index,full:s.origin.all,forward:s.selected,options:s.potential,replies:a.all,cost:b.rules}
      history.push(entry)
      const group=history.filter(t=>(t.index<14)===(index<14))
      const coverage=index<=13?atlas({through:180,count:n,verify}):null
      const report={key,entry,revision,archive:coverage&&{key:coverage.key,won:coverage.won,complete:coverage.complete},
        opponent:index<14?'v1312':'shared',running:combine(group)}
      write(dir,'summary',report,verify)
      write(dir,'seal',{hash:digest(report)},verify)
      console.log(JSON.stringify({n,index,archive:report.archive,running:report.running}))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  console.log(JSON.stringify({location}))
  await review({...v,count:Number(v.count??6)})
}
