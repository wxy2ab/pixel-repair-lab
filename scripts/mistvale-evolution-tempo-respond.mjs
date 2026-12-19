// Learn the sign of a change relative to leaving the soldier where the
// original planner puts it. Update only after a whole map has closed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {stats} from './mistvale-evolution-tempo-lanes.mjs'
import {home} from './mistvale-evolution-tempo-data.mjs'

const source='eaec40777932cf9a7d819e259333c00bfef449f27a205afe41065b9b474af5f8',arms=['intercept','reserve']
const revision=version([import.meta.url,'mistvale-evolution-tempo-lanes.mjs','mistvale-evolution-tempo-reserve.mjs'])
const spec={source,revision,arms,initial:12,index:12,step:12,minimum:.04}
export const folder=join(home,'respond',digest(spec))
function features(x,arm){
  const p=x.choice[arm],delta=k=>Math.sign(p[k]-x.old[k])
  return ['role/'+x.role,'mode/'+x.mode,'split/'+Number(x.split),
    'together/'+x.role+'/'+x.mode,'support/'+delta('support'),'arrival/'+delta('a'),'cover/'+delta('cover')]
}
const same=(p,q)=>p.x===q.x&&p.y===q.y
export function decide(model,x){
  if(!x)return 'base'
  let best=spec.minimum,pick='base'
  for(const arm of arms){
    if(same(x.prior,x.choice[arm]))continue
    const table=model[arm],prior=(table.all?.net??0)/((table.all?.n??0)+12)
    let net=prior,weight=1
    for(const k of features(x,arm)){
      const t=table[k]
      if(!t)continue
      const w=t.n/(t.n+6)
      net+=w*(t.net+4*prior)/(t.n+4)
      weight+=w
    }
    if(net/weight>best){pick=arm;best=net/weight}
  }
  return pick
}
export function learn(rows){
  const model={intercept:{},reserve:{}}
  const groups=Map.groupBy(rows,t=>t.id.split('/')[0])
  for(const a of groups.values()){
    const size=a[0].players
    assert.ok(a.every(t=>t.players===size))
    const sides=new Set(a.map(t=>Number(t.id.split('/')[1])))
    assert.ok(sides.size===a.length&&[...sides].every(s=>Number.isInteger(s)&&s>=0&&s<size))
    if(a.length!==size)continue
    for(const t of a){
      const x=t.offer?.proposal
      if(!x)continue
      for(const arm of arms){
        if(same(x.prior,x.choice[arm]))continue
        for(const k of ['all',...features(x,arm)]){
          const c=model[arm][k]??={n:0,net:0}
          c.n++;c.net+=Number(t[arm].win)-Number(t.base.win)
        }
      }
    }
  }
  return model
}
export function score(rows){
  const wins=k=>rows.filter(t=>t[k]).length
  return {n:rows.length,base:wins('base'),switched:rows.filter(t=>t.pick!=='base').length,
    rule:wins('intent'),intercept:wins('intercept'),reserve:wins('reserve'),learned:wins('win'),
    gained:rows.filter(t=>!t.base&&t.win).length,lost:rows.filter(t=>t.base&&!t.win).length}
}
export async function run({through=12,verify=false,follow=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=12&&through<=108&&!(through%12)&&!(verify&&follow))
  const release=verify?()=>{}:lock(folder)
  try{
    const root=join(home,'lanes',source)
    assert.equal(digest(read(join(root,'plan.json'))),source)
    const origin=read(join(root,'12','plan.json'))
    assert.equal(origin.spec,source)
    write(folder,'plan',spec,verify)
    let model=learn([]),prior=digest(spec),previous=[]
    const votes=[]
    console.log(folder)
    for(let n=12;n<=through;n+=12){
      const dir=join(folder,String(n)),path=join(root,'12',String(n))
      const before={n,prior,model:digest(model)}
      write(dir,'plan',before,verify)
      if(follow){
        const end=Date.now()+86400000
        while(!existsSync(join(path,'summary.json'))){
          assert.ok(Date.now()<end,'Waiting for deployment pair')
          await wait(20000)
        }
      }
      const summary=read(join(path,'summary.json')),rows=read(join(path,'rows.json'))
      assert.equal(summary.plan,digest(origin))
      assert.equal(summary.hash,digest(rows))
      assert.equal(rows.length,n)
      assert.deepEqual(rows.slice(0,n-12),previous)
      for(const [k,v] of Object.entries(stats(rows)))assert.deepEqual(summary[k],v)
      if(n>12)for(const t of rows.slice(n-12)){
        const pick=decide(model,t.offer?.proposal)
        votes.push({id:t.id,pick,win:t[pick].win,base:t.base.win,intent:t.intent.win,
          intercept:t.intercept.win,reserve:t.reserve.win})
      }
      previous=rows
      model=learn(rows)
      const report={before:digest(before),source:digest(summary),hash:digest(votes),model:digest(model),...score(votes)}
      prior=digest(report)
      for(const [k,v] of Object.entries({model,votes,summary:report,seal:{key:prior}}))write(dir,k,v,verify)
      console.log(JSON.stringify({through:n,...score(votes)}))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await run({...v,through:Number(v.through??12)})
}
