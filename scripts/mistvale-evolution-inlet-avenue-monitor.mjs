// Score *where* separately from *whether*. Position error is evaluated
// only on physical seats with a recorded attack, across all held maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,get,save,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as flow} from './mistvale-evolution-inlet-avenue-flow.mjs'
import {root as supply} from './mistvale-evolution-inlet-supply-flow.mjs'
import {root as pivot} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {attach as joinArea} from './mistvale-evolution-inlet-avenue-data.mjs'
import {attach as joinAudit} from './mistvale-evolution-inlet-avenue-audit.mjs'
import {root as aim,evaluate,propose} from './mistvale-evolution-inlet-avenue-aim.mjs'
import {starts} from './mistvale-evolution-inlet-avenue-sites.mjs'
const revision=version([...sources('mistvale-evolution-inlet-avenue-monitor.mjs')])
export const root=join(home,'avenue-monitor',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
function read(M,stream,b,jobs,previous){
  const folder=join(flow,'block-'+b),receipt=get(flow,'closed-'+b)
  const ticket=get(folder,'plan'),parent=get(supply,'closed-'+b),raw=get(join(supply,'block-'+b),'rows')
  assert.deepEqual([ticket.jobs,receipt.key,receipt.chain,receipt.upstream,parent.rows],
    [jobs,digest(ticket),previous,digest(parent),digest(raw)])
  const audit=get(folder,'audit'),area=get(folder,'area')
  const rows=joinAudit(joinArea(raw,area),audit)
  assert.equal(digest(rows),receipt.rows)
  const fields=[]
  for(const j of jobs){
    const m=stream.queue[j],g=open(m.config)
    try{
      const board=M.mapOf(g.view())
      assert.deepEqual([g.side,digest(board.tiles)],[0,m.terrain])
      for(const k of m.seats){
        const t=rows[fields.length]
        assert.deepEqual([m.i,k,m.terrain],[t.i,t.seat,t.terrain])
        fields.push(starts(M,board,k))
      }
    }finally{g.dispose()}
  }
  assert.equal(rows.length,fields.length)
  return {rows:rows.map((t,j)=>({...t,zone:audit[j]?.zone??[],field:fields[j]})),key:digest(receipt)}
}
function add(target,stats){
  for(const [k,v] of Object.entries(stats)){
    if(typeof v==='number')target[k]=(target[k]??0)+v
    else add(target[k]??={},v)
  }
}
export async function run(limit,mode){
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=60)
  assert.ok(['--verify','--run','--follow'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  try{
    const M=native(),stream=inputs(),model=get(aim,'model'),index=get(pivot,'plan')
    const upstream=get(flow,'plan'),initial=digest(upstream),panel=get(aim,'summary')
    assert.deepEqual([index.provenance,index.positions.length,digest(model),upstream.split,upstream.source],
      [stream.provenance,720,panel.model,'search',digest(get(supply,'plan'))])
    const schema={revision,split:'search',source:initial,model:digest(model),usage:'contact only'}
    save(root,'schema',schema,verify)
    const existsPlan=exists(root,'plan')
    const known=existsPlan?get(root,'plan').known:index.positions.filter(j=>stream.started(j))
    assert.ok(known.every(j=>index.positions.includes(j)&&stream.started(j)))
    const plan={schema:digest(schema),known}
    save(root,'plan',plan,verify)
    console.log(root)
    const totals={retrospective:{},forward:{}}
    let chain=digest(plan),prior=initial
    for(let b=1;b<=limit;b++){
      const name='closed-'+b,done=verify||exists(root,name)
      while(!exists(flow,name)){
        assert.ok(!done)
        if(mode!=='--follow'||!alive(flow)||existsSync(join(root,'STOP')))return
        await wait(30000)
      }
      const jobs=index.positions.slice((b-1)*12,b*12)
      const kind=jobs.some(j=>known.includes(j))?'retrospective':'forward'
      const {rows,key}=read(M,stream,b,jobs,prior)
      const samples=rows.filter(t=>t.enlist)
      const choices=samples.map(t=>({i:t.i,seat:t.seat,...propose(M,model,t)}))
      save(root,'choices-'+b,choices,done)
      const stats=evaluate(M,samples,choices)
      const page={b,kind,chain,source:key,choices:digest(choices),stats,missing:rows.length-samples.length}
      save(root,name,page,done)
      add(totals[kind],stats)
      if(!done||b===limit)console.log(JSON.stringify({b,totals}))
      chain=digest(page);prior=key
      if(!verify&&existsSync(join(root,'STOP')))return
    }
    if(limit===60)save(root,'summary',{chain,totals},verify)
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??60),process.argv[3]??'--run')
