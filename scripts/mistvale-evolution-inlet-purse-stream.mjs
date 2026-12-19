// Follow the scene-diversity queue, not development games or selected
// wins. Lock the opening for the next 12 limited maps before reading rows.
// All five routes are observed here. The scheduler is a budget simulation.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,digest,save,home,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as source,revision as parent} from './mistvale-evolution-inlet-purse.mjs'
import {readModel,terms,predict} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {head} from './mistvale-evolution-inlet-purse-fit.mjs'
import {routes} from './mistvale-evolution-inlet-purse-policy.mjs'
import {fitExtra,schedule,context} from './mistvale-evolution-inlet-purse-pool.mjs'

const origin='07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc'
const raw=join(home,'variety',origin)
const queueKey='a4cd740172463ff7d3617e9d158724dd3191932350a8332f4c955869c66ed732'
const revision=digest([parent,origin,queueKey,...['stream','frozen','pool'].map(k=>readFileSync(
  new URL('./mistvale-evolution-inlet-purse-'+k+'.mjs',import.meta.url),'utf8'))])
export const root=join(home,'purse-stream',revision)
const blockSize=12
function inputs(){
  const q=get(join(home,'..','inlet-variety-bank'),'manifest')
  const bank=get(join(home,'..','inlet-continuation-bank'),'manifest'),header=get(raw,'plan')
  assert.deepEqual([digest(q),digest(bank),q.split,bank.split,header.bank,header.split,header.revision],
    [queueKey,q.source,'search','search',queueKey,'search',origin])
  const all=new Map(bank.maps.map(m=>[m.i,m]))
  const maps=q.queue.map(({i,index},j)=>{
    const m=all.get(i)
    assert.equal(m.index,index)
    all.delete(i)
    return {m,j}
  })
  const limited=maps.filter(({m})=>m.config.townLimits?.actions)
  assert.deepEqual([all.size,maps.length,limited.length,limited.reduce((n,{m})=>n+m.seats.length,0)],
    [0,1080,720,2160])
  return {maps,limited,header}
}
function seed(){
  const history=[]
  let chain=parent
  for(let i=184;i<=199;i++){
    const b=get(source,'batch-'+i),d=join(source,String(i),b.key),p=get(d,'plan'),rows=get(d,'rows')
    assert.deepEqual([digest(p),p.chain,p.split,p.index,digest(rows),rows.length],[b.key,chain,'search',i,b.hash,72])
    history.push(...rows)
    chain=digest(b)
  }
  assert.equal(get(source,'ready-200').chain,chain)
  return {history,chain}
}
export function train(history,index){
  assert.ok(history.every(t=>t.index<index))
  const heads={}
  for(const k of ['quota','army']){
    const open=head(history,'invest',k,routes.slice(1),()=> 'base')
    heads[k]={open,defer:false,margin:.012}
  }
  return {heads,search:fitExtra(history,index)}
}
export function commit(m,models,frozen,index){
  const x=terms(m.config),{victory:rule,races}=m.config
  assert.ok(x.actions>0)
  return m.seats.map(seat=>{
    const race=races[seat]
    return {index,i:m.i,seat,invest:x,rule,race,a:{mixed:predict(models,x,rule,race),
      frozen:predict(frozen,x,rule,race),base:'base'}}
  })
}
export function compare(rows){
  const wins=k=>rows.filter(r=>r.results[r.a[k]].win).length
  const count=f=>rows.filter(f).length
  return {maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,base:wins('base'),
    existing:wins('existing'),frozen:wins('frozen'),online:wins('mixed'),
    gain:count(r=>r.results[r.a.mixed].win&&!r.results[r.a.frozen].win),
    lost:count(r=>!r.results[r.a.mixed].win&&r.results[r.a.frozen].win),
    timeout:count(r=>r.results[r.a.mixed].timeout),any:count(r=>routes.some(a=>r.results[a].win))}
}
function budget(rows,model){
  const results=new Map(rows.map(t=>[t.i+'/'+t.seat,t.results]))
  const value=(i,s,a)=>results.get(i+'/'+s)[a]
  return Object.fromEntries(['balanced','rotate'].map(style=>[style,
    schedule(rows.map(context),model,style,(i,seats)=>seats.map(s=>value(i,s,'base')),value)]))
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=1080&&['follow','run','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    const {maps,limited,header}=inputs(),{history,chain}=seed(),frozen=readModel(),observed=[]
    let upstream=digest(header),previous=chain,block,version,dir,decisions
    console.log(JSON.stringify({revision,mode,limit}))
    for(const {m,j} of maps.slice(0,limit)){
      if(!block){
        const epoch=Math.floor(new Set(observed.map(t=>t.i)).size/blockSize)
        const index=211+epoch
        block=train(history,index)
        if(!epoch)assert.deepEqual(block.heads,frozen)
        const batch=limited.slice(epoch*blockSize,(epoch+1)*blockSize)
        decisions=batch.flatMap(({m})=>commit(m,block.heads,frozen,index))
        const plan={revision,previous,epoch,model:digest(block),decisions,split:'search'}
        version=digest(plan)
        dir=join(root,String(epoch),version)
        save(dir,'plan',plan,verify)
        save(dir,'model',block,verify)
        save(root,'ready-'+epoch,{version,previous},verify)
      }
      const name='map-'+(j+1),file=join(raw,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(raw))await wait(30000)
      if(mode==='follow'&&!existsSync(file))break
      const stamp=get(raw,name)
      assert.deepEqual([j,m.i,upstream],[stamp.j,stamp.i,stamp.chain])
      upstream=digest(stamp)
      if(!m.config.townLimits?.actions)continue
      const folder=join(raw,String(m.i)),plan=get(folder,'plan'),original=get(folder,'rows')
      assert.deepEqual([plan.split,plan.chain,digest(plan),plan.map,digest(original),original.map(t=>t.seat)],
        ['search',stamp.chain,stamp.key,m,stamp.hash,m.seats])
      const rows=decisions.filter(t=>t.i===m.i).map((t,i)=>{
        const {seat,results}=original[i]
        assert.deepEqual([seat,Object.keys(results).sort()],[t.seat,[...routes].sort()])
        assert.ok(routes.includes(plan.model.player))
        return {...t,a:{...t.a,existing:plan.model.player},results}
      })
      observed.push(...rows)
      history.push(...rows)
      const report={version,upstream,previous,j,i:m.i,rows,stats:compare(rows),total:compare(observed),
        forward:compare(observed.filter(t=>t.index>211))}
      save(root,name,report,verify)
      previous=digest(report)
      console.log(JSON.stringify({j,i:m.i,total:report.total}))
      if(m.i===decisions.at(-1).i){
        const tail=observed.slice(-decisions.length)
        assert.deepEqual(tail.map(context),decisions.map(context))
        const schedules=budget(tail,block.search)
        save(dir,'closed',{version,previous,schedules,stats:compare(tail)},verify)
        block=null
      }
    }
  }finally{done()}
}
if(import.meta.main)await run(Number(process.argv[2]??1080),process.argv[3]?.replace(/^--/,'')??'run')
