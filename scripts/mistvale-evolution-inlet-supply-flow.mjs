// Forward-only shadow learner. Results come from already scheduled
// physical games. Neither preview failed branches nor evaluation data
// are substituted for an actual outcome.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as parent,checked} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {purchases} from './mistvale-evolution-inlet-pivot-audit.mjs'
import {forecast} from './mistvale-evolution-inlet-supply-data.mjs'
import {match} from './mistvale-evolution-inlet-supply-check.mjs'
import {select} from './mistvale-evolution-inlet-supply-train.mjs'
import {read,train,score} from './mistvale-evolution-inlet-supply-fit.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-flow.mjs')])
export const root=join(home,'supply-flow',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function adapt(history){
  if(history.length<3)return {player:'base',challenger:'quote',reason:'collect',
    search:{rescue:'public',polish:'replay'},control:{rescue:'guild/caravan',polish:'guild/caravan'}}
  const recent=history.slice(-6),picked=select(recent)
  const log=[]
  for(const group of ['rescue','polish']){
    const total=k=>recent.reduce((s,t)=>{
      const p=t.offline[group][k]
      return s+p.two+.5*p.one-.06*p.timeouts-.03*p.repeat
    },0)
    if(total(picked.control[group])>total(picked.search[group])+1){
      log.push(group+':fixed')
      picked.search[group]=picked.control[group]
    }
  }
  if(picked.player==='base')log.push('live:baseline')
  return {...picked,reason:log.join(',')||'challenger'}
}
function observe(M,mask,source,raw,block,jobs,parentChain){
  const dir=join(parent,'block-'+block),ticket=get(dir,'plan'),receipt=get(parent,'closed-'+block)
  const rows=get(dir,'rows')
  assert.deepEqual([digest(ticket),ticket.b,ticket.jobs,ticket.split,ticket.chain,digest(rows)],
    [receipt.key,block,jobs,'search',parentChain,receipt.rows])
  const by=Map.groupBy(rows,t=>t.i)
  const data=[],errors=[]
  assert.equal(by.size,jobs.length)
  for(const j of jobs){
    const map=source.queue[j],rs=by.get(map.i),path=join(raw,''+map.i)
    const stamp=get(raw,'map-'+(j+1)),plan=get(path,'plan'),baseline=get(path,'rows')
    assert.deepEqual([digest(plan),plan.split,plan.map,digest(baseline),rs.map(t=>t.results)],
      [stamp.key,'search',map,stamp.hash,baseline.map(t=>t.results)])
    const item=(s,a)=>verified(path,stamp.key,map,s,a)
    const ref=item(null,'base')
    const forecasts=forecast(M,mask,map,ref,rs)
    for(const [z,t] of rs.entries()){
      const offers=forecasts[z]
      if(offers)for(const k of ['guild','line']){
        const a=item(z,k)
        assert.equal(a.link,baseline[z].links[k])
        const check=match(a.one,t,k,offers[k])
        if(!check.same)errors.push({i:t.i,seat:z,k,check})
      }
      data.push({...t,offers,paid:purchases(ref.one,z)})
    }
  }
  return {rows:checked(data),errors,upstream:digest(receipt)}
}
function add(t,report,mistakes){
  const {maps,seats,comparison,base,selected,challenger}=report
  const v={maps,seats,mistakes,wins:selected.wins,timeout:selected.timeout,
    base:base.wins,referenceTimeout:base.timeout,challenger:challenger.wins,challengerTimeout:challenger.timeout}
  for(const [k,d] of Object.entries(comparison))for(const branch of ['search','control'])
    for(const field of ['one','two','commands','tries'])v[[k,branch,field].join('_')]=d[branch][field]
  for(const [k,x] of Object.entries(v))t[k]=(t[k]??0)+x
}
export async function run(limit,mode){
  const verify=mode==='--verify',follow=mode==='--follow'
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=60)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const original=read(),history=original.block(184,210),past=[]
    const source=inputs(),spec=get(parent,'plan'),raw=join(home,'variety',source.provenance.variety)
    assert.deepEqual([spec.split,spec.provenance,spec.size,spec.positions.length],
      ['search',source.provenance,12,720])
    const plan={revision,split:'search',source:digest(spec),seed:original.seal}
    save(root,'plan',plan,verify)
    let chain=digest(plan),parentChain=plan.source
    const totals={forward:{},retrospective:{}}
    console.log(root)
    for(let b=1;b<=limit;b++){
      const jobs=spec.positions.slice(12*(b-1),12*b)
      const name='closed-'+b,dir=join(root,'block-'+b),check=verify||exists(root,name)
      const prior=exists(dir,'plan'),heads=train(history),selection=adapt(past)
      save(dir,'heads',heads,prior||check)
      save(dir,'strategy',selection,prior||check)
      const panel=prior?get(dir,'plan').panel:jobs.some(j=>source.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(totals,panel))
      const ticket={b,jobs,split:'search',chain,parentChain,panel,training:history.length,heads:digest(heads),strategy:digest(selection)}
      save(dir,'plan',ticket,prior||check)
      console.log(JSON.stringify({b,panel,selection,frozen:digest(ticket)}))
      while(!exists(parent,name)){
        assert.ok(!check)
        if(!follow||!alive(parent))return
        await wait(20000)
      }
      const {rows,errors,upstream}=observe(M,mask,source,raw,b,jobs,parentChain)
      const {choices,result,report}=score(rows,heads,selection)
      add(totals[panel],report,errors.length)
      const receipt={key:digest(ticket),rows:digest(rows),choices:digest(choices),upstream,result,report,totals,errors}
      save(dir,'rows',rows,check)
      save(dir,'choices',choices,check)
      save(root,name,receipt,check)
      parentChain=upstream
      chain=digest(receipt)
      console.log(JSON.stringify({b,panel,totals,chain}))
      history.push(...rows)
      past.push(result)
    }
    if(limit===60)save(root,'summary',{chain,totals},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??60),process.argv[3])
