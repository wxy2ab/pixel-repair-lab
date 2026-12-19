// Freeze the four historical comparisons together. No access to DEV.
// A second pair of heads is refitted after each 72 new complete maps.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as pivot,checked} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {root as policy,panel,picks,evaluate,trainPair} from './mistvale-evolution-inlet-bastion-fit.mjs'
import {root as alert,fit} from './mistvale-evolution-inlet-bastion-stable.mjs'
import {panel as history,measure} from './mistvale-evolution-inlet-bastion-alert.mjs'
import {predict} from './mistvale-evolution-inlet-bastion-sense.mjs'
import {readModel} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {extract as early} from './mistvale-evolution-inlet-bastion-see.mjs'
import {extract as contact} from './mistvale-evolution-inlet-bastion-contact.mjs'

const revision=version([...sources('mistvale-evolution-inlet-bastion-forward.mjs')])
export const root=join(home,'bastion-forward',revision)
const exists=(dir,k)=>existsSync(join(dir,k+'.json'))
const eq=assert.deepEqual
function readHeads(dir){
  const models=get(dir,'models'),ticket=get(dir,'ticket')
  eq([digest(models),digest(ticket),get(dir,'plan').split],[ticket.models,get(dir,'summary').ticket,'search'])
  return models
}
function replay(M,mask,feed,raw,jobs,rows){
  const views=[],battles=[]
  for(const j of jobs){
    const map=feed.queue[j],dir=join(raw,''+map.i),{key}=get(raw,'map-'+(j+1))
    const data=verified(dir,key,map,null,'base').one.data
    const snaps=early(M,mask,map,data)
    for(const s of snaps){
      const t=rows[views.length]
      eq([s.i,s.seat,map.terrain,terminal(data,s.seat)],[t.i,t.seat,t.terrain,t.results.base])
      if(t.enlist)eq([s.draft.offset,s.draft.prefix],[t.enlist.offset,t.enlist.prefix])
      views.push(s)
    }
    if(map.config.victory==='leaders'){
      const {i,points}=contact(M,mask,map,data)
      battles.push({i,obs:points.map(t=>({i,...t}))})
    }
  }
  eq(views.length,rows.length)
  return {views,battles}
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=60&&['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let M,undo,mask
  try{
    const feed=inputs(),index=get(pivot,'plan'),raw=join(home,'variety',feed.provenance.variety)
    eq([index.provenance,index.size,index.positions.length],[feed.provenance,12,720])
    const old=panel(),risk=history(),purse=readModel(),fixed={policy:readHeads(policy),risk:readHeads(alert)}
    const baseline=[...old.train,...old.cal,...old.test]
    const plan={revision,split:'search',usage:'shadow',policy:old.source,risk:risk.source,
      pivot:digest(index),fixed:digest(fixed),purse:digest(purse),period:6}
    save(root,'plan',plan,verify)
    console.log(root)
    const totals={retrospective:{},forward:{}},all={retrospective:[],forward:[]}
    let chain=digest(plan),upstream=plan.pivot,models
    const ids=new Set(baseline.map(t=>t.i)),terrain=new Set(baseline.map(t=>t.terrain))
    for(let b=1;b<=limit;b++){
      const dir=join(root,'block-'+b),from=join(pivot,'block-'+b),name='closed-'+b
      const check=verify||exists(root,name),ticketed=exists(dir,'plan')
      const jobs=index.positions.slice(12*(b-1),12*b)
      if((b-1)%plan.period===0){
        models={policy:{...fixed.policy,updated:trainPair(baseline,'matrix')},
          risk:{...fixed.risk,updated:fit(risk.groups,'matrix').model}}
        save(dir,'heads',models,ticketed||check)
      }
      const tag=ticketed?get(dir,'plan').tag:jobs.some(j=>feed.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(totals,tag))
      const ticket={b,chain,upstream,jobs,tag,heads:digest(models),fitThrough:b-1-(b-1)%plan.period}
      save(dir,'plan',ticket,ticketed||check)
      if(!check)console.log(JSON.stringify({b,tag,key:digest(ticket)}))
      while(!exists(pivot,name)){
        assert.ok(!check)
        if(mode!=='--follow'||!alive(pivot)||existsSync(join(root,'STOP')))return
        await wait(20000)
      }
      const receipt=get(pivot,name),src=get(from,'plan'),rows=checked(get(from,'rows'))
      eq([src.b,src.jobs,src.chain,src.split,receipt.key,receipt.rows],[b,jobs,upstream,'search',digest(src),digest(rows)])
      eq(rows.map(t=>[t.i,t.seat,t.terrain]),jobs.flatMap(j=>{
        const m=feed.queue[j]
        assert.ok(!ids.has(m.i)&&!terrain.has(m.terrain))
        ids.add(m.i);terrain.add(m.terrain)
        return m.seats.map(s=>[m.i,s,m.terrain])
      }))
      const cached=exists(dir,'observations')
      if(!cached&&!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      const obs=cached?get(dir,'observations'):replay(M,mask,feed,raw,jobs,rows)
      save(dir,'observations',obs,check)
      eq(obs.views.map(t=>[t.i,t.seat]),rows.map(t=>[t.i,t.seat]))
      for(const [j,t] of rows.entries())Object.assign(t,obs.views[j])
      const choices=picks(rows,models.policy,purse),score=evaluate(rows,choices)
      const warnings=obs.battles.flatMap(g=>g.obs.map(({x,...t})=>({...t,
        scores:Object.fromEntries(Object.entries(models.risk).map(([k,m])=>[k,predict(m,x)]))})))
      save(dir,'predictions',{choices,warnings},check)
      const pool=totals[tag]
      for(const [k,v] of Object.entries(score)){
        const s=pool[k]??={n:0,wins:0,timeouts:0,saved:0,lost:0}
        for(const j in s)s[j]+=v[j]
      }
      all[tag].push(...warnings)
      const alerts=Object.fromEntries(Object.entries(all).map(([k,a])=>[k,a.length?
        Object.fromEntries(Object.keys(models.risk).map(m=>[m,measure(a,m)])):{}]))
      upstream=digest(receipt)
      const page={key:digest(ticket),upstream,observations:digest(obs),predictions:digest({choices,warnings}),score,totals,alerts}
      save(root,name,page,check)
      chain=digest(page);baseline.push(...rows);risk.groups.push(...obs.battles)
      if(!check||b===limit)console.log(JSON.stringify({b,tag,base:pool.base,updated:pool.updated,chain}))
    }
    if(limit===60)save(root,'summary',{chain,totals},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??60),process.argv[3]??'--run')
