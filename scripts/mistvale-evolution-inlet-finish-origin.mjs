import {join} from 'node:path'
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {drive as brief,source} from './mistvale-evolution-inlet-retry-brief.mjs'
import {drive as school,previous as five} from './mistvale-evolution-inlet-retry-school.mjs'
import {drive as town,previous as six} from './mistvale-evolution-inlet-retry-town.mjs'
import {advance} from './mistvale-evolution-inlet-column.mjs'
import {last} from './mistvale-evolution-inlet-block.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'

export const out=join(home,'../inlet-finish')
export const prior='02fa2e7a8ae4b5eb701ba61b87681b3e626232ad39785e023b392977bcc1c06c',arm='plan-8-column'
const drivers=new Map([...source,[five,brief],[six,school],[last,town]])
const revision=version([...sources('mistvale-evolution-inlet-finish-origin.mjs')])
export function opening(M,ctx,base,note,risk,entry){
  const {old,q}=entry
  return advance(M,ctx,base,drivers.get(old.key)(M,ctx,base,note,risk,old.q),q)
}
export function original(){
  const root=join(home,'../inlet-march',prior),p=get(root,'plan'),rows=get(root,'rows')
  assert.deepEqual([digest(p),p.split,p.engine,p.opponent,digest(rows)],
    [prior,'search',environment(),opponent,'0c7bbab5620e5804581f82fa76ad14ceb7807d6dcbb165ebab3809cbe6302974'])
  const task=p.tasks.find(t=>t.map.i===4271&&t.seat===3)
  const {map,seat,combat,menu}=task
  assert.ok(map.config.seed<0x80000000&&map.config.fog==='all'&&map.players===4)
  const row=rows.find(t=>t.i===map.i&&t.seat===seat),a=row.paid.find(t=>t.arm===arm),entry=menu[row.paid.indexOf(a)]
  const archive=verified(root,prior,map,seat,arm)
  assert.deepEqual([archive.link,archive.one.data.combat,entry.q,a.prior],[a.link,combat,a.q,entry.old.link])
  assert.ok(drivers.has(entry.old.key))
  const riskDir=join(home,'../cairn/fit',p.risk),risk=get(riskDir,'model')
  assert.equal(digest(risk),get(riskDir,'summary').model)
  const plan={revision,prior,arm,split:p.split,engine:p.engine,opponent,risk:p.risk,map,seat,combat,entry,link:a.link}
  const key=digest(plan),dir=join(out,key)
  return {key,dir,plan,archive,risk}
}
export function prefix(a,b){
  const n=Math.min(a.length,b.length)
  for(let k=0;k<n;k++)if(digest(a[k])!==digest(b[k]))return k
  return n
}
export function replay(verify=false){
  const {key,dir,plan,archive,risk}=original(),{map,seat,entry}=plan
  write(dir,'plan',plan,verify)
  const M=native()
  installKnownForts(M)
  const summary={key,prior,arm}
  for(const [kind,make] of [['legacy',observer],['public',protectedView]]){
    const mask=make(M)
    try{
      const driver=(M,ctx,base,note)=>opening(M,ctx,base,note,risk,entry)
      const {one,receipt,link}=runOne(M,mask,map,seat,kind,dir,key,driver,verify,verify)
      if(kind==='legacy')assert.equal(digest(one),digest(archive.one))
      const d=one.data,report=metrics(M,map,d,seat,kind)
      assert.deepEqual([report.hash,receipt.n,d.combat,d.repairs],[d.hash,d.trace.length,plan.combat,[]])
      const same=prefix(archive.one.data.trace,d.trace)
      summary[kind]={link,report,prefix:same,commands:d.trace.length,
        identical:digest(one)===digest(archive.one),matches:d.hash===archive.one.data.hash}
    }finally{mask.close()}
  }
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,legacy:summary.legacy.matches,public:summary.public}))
}
if(import.meta.main)replay(process.argv.includes('--verify'))
