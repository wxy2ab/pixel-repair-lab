// Add witnesses to the same fixed seats, keeping only a strict improvement.
// Never add results from a different opponent to this coverage count.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {dir as economy,indices,tally} from './mistvale-evolution-tempo-economy.mjs'
import {home} from './mistvale-evolution-tempo-data.mjs'

const revision=version([import.meta.url,...['tempo-economy','tempo-delay','tempo-levy','sentry-atlas','beacon-atlas',
  'council-games','fork-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const seed='246407326c518ec08ce6c0ddf6b9c982c3f2b51738200a4b83f70f305c6ad358'
const extra=[
  'b48abc291bf56058c896a5ee28bfd8feeb22e699dbec20356ca0333f98152560',
  'e8c06e1393857a297d19ad9aef144b1a81e68c31847f10f88242ae92c373c6d1',
  '9e5ee66dc2609f92db2505386f13e2b2bbdc45a6f9e2ee73b80768f51bf19441'
]
function batch(folder,key){
  const load=k=>read(join(folder,k+'.json'))
  const plan=load('plan'),meta=load('summary'),rows=load('rows')
  assert.equal(load('seal').hash,digest(meta))
  assert.equal(meta.hash,digest(rows))
  assert.equal(meta[key],digest(plan))
  return {plan,meta,rows}
}
function options(all){
  const changes=all.filter(t=>t.decision&&t.delay)
  const wins=k=>changes.filter(t=>t[k].win).length
  const won=changes.filter(t=>t.base.win||t.result.win||t.delay.win).length
  const unique=k=>changes.filter(t=>t[k].win&&[t.base,t.result,t.delay].filter(r=>r.win).length===1).length
  const prior=all.filter(t=>t.decision)
  const hired=k=>prior.filter(t=>t[k].some(([r,action])=>r===5&&action==='hireHero')).length
  return {all:tally(all),heroesAtFive:{n:prior.length,base:hired('parentOrders'),once:hired('orders')},
    triple:{n:changes.length,base:wins('base'),once:wins('result'),extended:wins('delay'),any:won,
      baseOnly:unique('base'),onceOnly:unique('result'),extendedOnly:unique('delay')}}
}
export async function run({count=3,verify=false,follow=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=18&&!(follow&&verify))
  const atlas=join(home,'..','sentry','atlas',seed)
  const prior=read(join(atlas,'summary.json')),rows=read(join(atlas,'rows.json'))
  assert.equal(digest(read(join(atlas,'plan.json'))),seed)
  assert.equal(prior.key,seed)
  assert.equal(prior.hash,digest(rows))
  const order=read(join(economy,'plan.json')).order
  assert.deepEqual(order,[2,3,4].flatMap(p=>indices.map(i=>[i,p])))
  const byId=new Map(rows.map(t=>[t.i+'/'+t.seat,t]))
  assert.equal(byId.size,648)
  const blocks=[],all=[],added=[],get=input()
  for(const [n,[index,players]] of order.slice(0,count).entries()){
    const dir=join(economy,String(index),String(players)),delay=n<extra.length?join(economy,'delay',extra[n]):null
    if(follow){
      const end=Date.now()+86400000
      while(!existsSync(join(dir,'seal.json'))||delay&&!existsSync(join(delay,'seal.json'))){
        assert.ok(Date.now()<end,'Waiting for paired results')
        await wait(20000)
      }
    }
    const b=batch(dir,'key')
    assert.deepEqual([b.plan.current,b.plan.players],[index,players])
    assert.deepEqual(b.meta.all,tally(b.rows))
    assert.equal(b.rows.length,12*players)
    const d=delay?batch(delay,'plan'):null
    if(d){
      assert.equal(d.meta.plan,extra[n])
      assert.equal(d.plan.origin,digest(b.meta))
      assert.deepEqual(d.rows.map(t=>t.id),b.rows.filter(t=>t.decision).map(t=>t.id))
    }
    blocks.push({index,players,once:digest(b.meta),extended:d&&digest(d.meta)})
    for(const a of b.rows){
      const {id}=a,old=byId.get(id)
      assert.equal(old.index,index)
      assert.equal(old.players,players)
      const v=d?.rows.find(t=>t.id===id)
      if(v){
        assert.deepEqual(v.base,a.base)
        assert.deepEqual(v.once,a.result)
        assert.deepEqual(v.decision,a.decision)
      }
      all.push({...a,index,delay:v?.result??null})
      if(!a.decision)continue
      const arm=v&&better(a.result,v.result)?'battery':'levy'
      const candidate=arm==='battery'?v:a
      if(!better(old.score,candidate.result))continue
      const {proof,env}=get(old),{i,seat}=old
      const file=join(arm==='battery'?delay:dir,i+'-'+seat+'.json.gz')
      const {game,link,request}=packed(file)
      assert.equal(request,arm==='battery'?digest([d.plan,a,proof]):
        digest([b.meta.key,id,b.plan.tasks.find(t=>t[0]===i&&t[1]===seat)[2],proof,env.config.policy]))
      assert.equal(link,digest([request,game]))
      assert.equal(link,candidate.link)
      assert.deepEqual(game.decision,a.decision)
      const enriched=evidence(old,proof,arm,file,link,game.data,candidate.result)
      added.push({id,arm,previous:old.score,score:candidate.result})
      Object.assign(old,enriched)
    }
    const plan={revision,seed,source:digest(prior),blocks:[...blocks]}
    const key=digest(plan),path=join(home,'vault',key)
    const report={key,hash:digest(rows),samples:digest(all),prior:prior.won,...summary(rows),added:[...added],...options(all)}
    assert.equal(report.won,prior.won+added.filter(t=>!t.previous.win).length)
    assert.equal(new Set(all.map(t=>t.id)).size,all.length)
    for(const [k,v] of Object.entries({plan,rows,samples:all,summary:report}))write(path,k,v,verify)
    console.log(JSON.stringify({key,n:n+1,won:report.won,complete:report.complete,
      hiring:report.heroesAtFive,triple:report.triple,new:added.filter(t=>!t.previous.win).map(t=>t.id)}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await run({...v,count:Number(v.count??3)})
}
