// A training batch is committed before any of its challengers play.
// Keep the sampled shadow experts and the actual previous decision separate.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,game} from './mistvale-evolution-toll-eval-control.mjs'
import {home,run,design} from './mistvale-evolution-harbor-river-games.mjs'
import {signals} from './mistvale-evolution-harbor-river-signals.mjs'
import {stream,deployment,player} from './mistvale-evolution-harbor-river-stream.mjs'
import {paired} from './mistvale-evolution-harbor-river-cycle.mjs'

const revision=version([import.meta.url,'mistvale-evolution-harbor-river-signals.mjs',
  'mistvale-evolution-harbor-river-stream.mjs'])
const root=join(home,'forward',revision)
const seed='6de7bae4c7739b4f3fa864d24c4eafee2c064a77ceac793c44abc40441ec56dc'
const counts=[2,3,4]
const get=(dir,name)=>read(join(dir,name+'.json'))
export function commit(plan,pack){
  assert.equal(plan.split,'search')
  assert.equal(plan.index,pack.forBatch)
  assert.equal(plan.domain,pack.domain)
  assert.equal(plan.weights,pack.weights)
  assert.equal(digest(plan.base),pack.base)
  const chosen=[],pilots=[]
  for(const n of counts){
    const maps=plan.maps.filter(t=>t.config.sides===n)
    const arm=pack.routes[n]
    assert.equal(maps.length,6)
    assert.ok(['base','staged','shared'].includes(arm))
    for(const m of maps){
      assert.ok(m.config.victory==='leaders'&&m.config.seed>0&&m.config.seed<0x80000000)
      for(let seat=0;seat<n;seat++)chosen.push({i:m.i,seat,players:n,arm})
    }
    // The same pilot must be run before sampling any outcomes. Rotate the
    // chair each batch instead of checking the first player exclusively.
    const k=plan.index-44
    pilots.push({i:maps[k%maps.length].i,seat:k%n,players:n,arm})
  }
  assert.equal(new Set(chosen.map(t=>t.i+'/'+t.seat)).size,54)
  assert.equal(plan.maps.length,18)
  return {chosen,pilots}
}
export function compare(expected,actual){
  const {trace,hash,result,combat,terrain}=expected.data
  assert.equal(actual.data.combat,combat)
  assert.equal(actual.data.terrain,terrain)
  assert.equal(actual.data.hash,hash)
  assert.deepEqual(actual.data.trace,trace)
  assert.deepEqual(actual.data.result,result)
  assert.deepEqual(actual.orders,expected.orders)
}
function pilot(M,db,binding,dir,seal,t,verify){
  const {i,seat}=t,map=db.plan.maps.find(m=>m.i===i)
  const file=join(dir,'pilot-'+i+'-'+seat+'.json.gz'),request=digest([seal,t])
  if(!existsSync(file)){
    assert.ok(!verify)
    const one=game(M,db.weights,map,seat,(api,ctx)=>player(api,binding.pack,binding.context,ctx.notify))
    const receipt=check(M,map,one,seat)
    compress(file,{one,receipt,link:digest([request,one,receipt])})
  }
  const {one,receipt,link}=packed(file)
  assert.equal(link,digest([request,one,receipt]))
  assert.deepEqual(check(M,map,one,seat),receipt)
  return {one,link}
}
function reconcile(db,t,p,labels){
  const {i,arm}=t,seat=arm==='staged'?null:t.seat
  const job=labels.find(e=>e.i===i&&e.seat===seat&&e.arm===arm)
  const file=join(db.dir,'games',[i,seat??'all',arm].join('-')+'.json.gz')
  const {one,receipt,request,link}=packed(file)
  assert.equal(link,digest([request,one,receipt]))
  assert.equal(link,job.link)
  compare(one,p.one)
  return {...t,pilot:p.link,expert:link,hash:one.data.hash,commands:one.data.trace.length}
}
export function score(plan,rows){
  const choices=new Map(plan.chosen.map(t=>[t.i+'/'+t.seat,t]))
  assert.equal(rows.length,choices.size)
  const data=rows.map(r=>{
    const k=r.i+'/'+r.seat,choice=choices.get(k)
    assert.ok(choice&&choice.players===r.players)
    choices.delete(k)
    assert.ok(r[choice.arm])
    return {...r,deployed:r[choice.arm]}
  })
  const report=rs=>Object.fromEntries(['deployed','shared','staged'].map(k=>[k,paired(rs,k)]))
  return {all:report(data),byPlayers:Object.fromEntries(counts.map(n=>[n,report(data.filter(r=>r.players===n))]))}
}
export async function forward({through=44,threads=2,verify=false,nativeCheck=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=44&&through<8191)
  assert.ok(threads===1||threads===2)
  const M=native()
  installKnownForts(M)
  const release=verify?()=>{}:lock(root)
  try{
    let id=seed,prev=null
    assert.equal((await stream({through:43,verify:true})).id,seed)
    for(let index=44;index<=through;index++){
      const db=design(index),dir=join(root,String(index)),binding=deployment(id,index)
      const plan={revision,index,prev,stream:id,input:db.key,...commit(db.plan,binding.pack)}
      const seal=digest(plan),closed=existsSync(join(dir,'result.json'))
      const ready=existsSync(join(db.dir,'summary.json'))
      if(!existsSync(join(dir,'plan.json')))assert.ok(!existsSync(join(db.dir,'plan.json')),
        'A panel with prior results cannot count as a new forward batch')
      write(dir,'plan',plan,verify||closed)
      console.log(JSON.stringify({index,dir,seal,input:db.key,pid:process.pid,chosen:binding.pack.routes}))
      const pilots=plan.pilots.map(t=>pilot(M,db,binding,dir,seal,t,verify||closed||ready))
      // The frozen sampler owns its own lock and command receipts. A
      // completed run is never repeated just because this wrapper resumed.
      if(!ready||nativeCheck)await run({index,threads,verify:verify||closed||ready})
      const signal=signals({index,verify:verify||closed})
      const next=await stream({through:index,verify:verify||closed})
      const labels=get(db.dir,'scores'),rows=get(db.dir,'rows')
      const sample=plan.pilots.map((t,k)=>reconcile(db,t,pilots[k],labels))
      const report=score(plan,rows)
      const checked=get(join(home,'stream',next.id),'result')
      assert.equal(digest(checked),next.id)
      const history=checked.history.at(-1)
      assert.equal(history.index,index)
      assert.deepEqual(history.policy.routes,binding.pack.routes)
      for(const k of history.records){
        const r=report.byPlayers[k.players].deployed
        assert.deepEqual([k.seats,k.base,k.wins,k.timeouts],[r.seats,r.base,r.wins,r.timeouts])
      }
      const result={seal,input:get(db.dir,'summary'),sample,report,signals:signal.key,next}
      write(dir,'result',result,verify||closed)
      id=next.id
      prev=digest(result)
      console.log(JSON.stringify({index,prev,id,active:next.pack.routes,all:report.all}))
    }
    return {revision,through,prev,id}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string',default:'44'},threads:{type:'string',default:'2'},
    verify:{type:'boolean'},nativeCheck:{type:'boolean'}}})
  console.log(JSON.stringify(await forward({...v,through:Number(v.through),threads:Number(v.threads)})))
}
