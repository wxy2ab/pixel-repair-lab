// Train on blocks 1..b-2, then seal the policy for b before waiting for
// b-1. This leaves the upstream worker a full block of lead time.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as pivot,checked} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {root as source} from './mistvale-evolution-inlet-supply-flow.mjs'
import {distinct} from './mistvale-evolution-inlet-portfolio-fit.mjs'
import * as area from './mistvale-evolution-inlet-avenue-data.mjs'
import * as audit from './mistvale-evolution-inlet-avenue-audit.mjs'
import {train} from './mistvale-evolution-inlet-avenue-train.mjs'
import {saveBlock,select} from './mistvale-evolution-inlet-avenue-evaluate.mjs'

const revision=version([...sources('mistvale-evolution-inlet-avenue-flow.mjs')])
export const root=join(home,'avenue-flow',revision)
const exists=(dir,k)=>existsSync(join(dir,k+'.json'))
function add(t,r){
  for(const [k,v] of Object.entries(r)){
    if(typeof v==='object')add(t[k]??={},v)
    else t[k]=(t[k]??0)+v
  }
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=60)
  assert.ok(['--verify','--run','--follow'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const history=audit.load(),stream=inputs(),parent=get(source,'plan'),index=get(pivot,'plan')
    assert.deepEqual([parent.split,parent.seed,parent.source,index.provenance,index.size,index.positions.length],
      ['search',history.source,digest(index),stream.provenance,12,720])
    const plan={revision,split:'search',source:digest(parent),usage:'shadow',input:history.seal,lag:2}
    console.log(root)
    save(root,'plan',plan,verify)
    const past=[],training=history.block(184,210),totals={retrospective:{},forward:{}}
    let chain=digest(plan),upstream=plan.source
    const folder=b=>join(root,'block-'+b)
    function freeze(b){
      if(b>60)return
      const dir=folder(b),prior=exists(dir,'plan'),check=prior||verify||exists(root,'closed-'+b)
      const jobs=index.positions.slice(12*(b-1),12*b),models=train(training),selection=select(past)
      save(dir,'heads',models,check)
      const ticket={b,jobs,through:past.length,chain,selection,heads:digest(models),training:training.length}
      save(dir,'plan',ticket,check)
      // A restart without a receipt gets a fresh conservative classification.
      const key=digest(ticket),recorded=exists(dir,'panel')
      const panel=recorded?get(dir,'panel').panel:jobs.some(j=>stream.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(totals,panel))
      save(dir,'panel',{key,panel},recorded||verify)
      if(!prior)console.log(JSON.stringify({b,selection,panel,frozen:key}))
    }
    freeze(1)
    for(let b=1;b<=limit;b++){
      freeze(b+1)
      const dir=folder(b),name='closed-'+b,check=verify||exists(root,name)
      const from=join(source,'block-'+b),ticket=get(dir,'plan'),{selection,jobs}=ticket
      const {panel}=get(dir,'panel'),models=get(dir,'heads')
      assert.deepEqual([digest(models),ticket.through],[ticket.heads,Math.max(0,b-2)])
      while(!exists(source,name)){
        assert.ok(!check)
        if(mode!=='--follow'||!alive(source)||existsSync(join(root,'STOP')))return
        await wait(20000)
      }
      const receipt=get(source,name),src=get(from,'plan'),data=checked(get(from,'rows'))
      assert.deepEqual([src.jobs,src.split,src.b,src.chain,receipt.key,receipt.rows,receipt.errors],
        [jobs,'search',b,upstream,digest(src),digest(data),[]])
      assert.deepEqual(data.map(t=>[t.i,t.terrain,t.seat]),jobs.flatMap(j=>{
        const m=stream.queue[j]
        return m.seats.map(s=>[m.i,m.terrain,s])
      }))
      distinct(training,data)
      const cached=check&&!verify
      const field=cached?get(dir,'area'):area.fromStream(M,mask,stream,jobs,data)
      const observed=area.attach(data,field)
      const labels=cached?get(dir,'audit'):audit.fromStream(M,mask,stream,jobs,observed)
      save(dir,'area',field,check);save(dir,'audit',labels,check)
      const rows=audit.attach(observed,labels)
      const result=saveBlock(dir,rows,models,selection,check)
      add(totals[panel],result.summary)
      upstream=digest(receipt)
      const page={chain,key:digest(ticket),panel,upstream,rows:digest(rows),result:digest(result),totals}
      save(root,name,page,check)
      chain=digest(page);training.push(...rows);past.push(result.stats)
      if(!check||b===limit)console.log(JSON.stringify({b,totals,chain}))
      if(!verify&&existsSync(join(root,'STOP')))return
    }
    if(limit===60)save(root,'summary',{chain,totals},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??60),process.argv[3]??'--run')
