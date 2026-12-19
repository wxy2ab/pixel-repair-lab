// SEARCH only. The two citadel hypotheses run inside the same masked
// observer as the original prediction, before any offline labels are read.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {root as input,outcome} from './mistvale-rl-impact-data.mjs'
import {root as truth} from './mistvale-rl-impact-labels.mjs'

const eq=assert.deepEqual
export const root=join(home,'../rl/impact-cities-v1')
const offline=join(root,'offline')
const find=(s,id)=>s.units.find(u=>u.id===id)
const project=({dealt,taken,kill,loss})=>({dealt,taken,kill,loss})
function odds(M,s,a){
  const p=M.preview(s,a.id,a.target,a.attack)
  assert.ok(p)
  const x=project(M.exchangeOdds(find(s,a.id),find(s,a.target),p))
  assert.ok(Object.values(x).every(Number.isFinite))
  return x
}

// Only M, the protected player view and the current command are passed here.
export function candidates(M,v,a){
  const s=M.v4Visible(v),side=find(s,a.target).side
  const spawn=M.mapOf(s).spawns.find(u=>u.type==='leader'&&u.side===side)
  assert.ok(spawn&&side>0)
  const known=!s.fog||!!M.explored(s,spawn),capitals=s.eco.capitals??[]
  const own=capitals[0]?.level??1,ownType=capitals[0]?.type??null
  const visible=known?(capitals[side]?.level??1):null
  const visibleType=known?(capitals[side]?.type??null):null
  const baseline=odds(M,s,a)
  function hypothesis(level){
    if(known)return baseline
    assert.ok(!capitals[side])
    const copy=capitals.slice()
    copy[side]={type:'citadel',level}
    const eco=Object.create(s.eco,{capitals:{value:copy}})
    return odds(M,Object.create(s,{eco:{value:eco}}),a)
  }
  return {baseline,row:{side,enemy:(s.seat+side)%s.config.sides,known,visible,visibleType,own,ownType,
    c3:hypothesis(3),c4:hypothesis(4)}}
}

function audit({M,mask},m,data,batch,targets){
  const g=open(m.config),rows=[],labels=[]
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles)],[data.combat,m.terrain])
    let last,orphan
    for(const [i,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round,g.s.phase],[k,r,'playing'])
      const tick=m.players*r+k
      if(last!==tick){orphan=false;last=tick}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
        g.remnantTurns[k]++
        orphan=true
      }
      const t=batch.rows[rows.length]
      if(t?.i!==i){assert.ok(g.act(a));continue}
      eq([t.a,t.tick,t.k,t.r,orphan],[a,tick,k,r,false])
      const v=g.view()
      v.config.seed=0
      const p=mask.wrap(view=>({next:()=>candidates(M,view,a)}))(v).next(v)
      eq(p.baseline,project(t.x))
      const row={i,k,r,...p.row}
      rows.push(row)

      // Everything below this boundary is offline verification or labelling.
      const s=g.s,foe=find(s,a.target),target=targets.labels[labels.length]
      const spawn=M.mapOf(s).spawns.find(u=>u.type==='leader'&&u.side===foe.side)
      const cap=s.eco.capitals?.[foe.side],level=cap?.level??1,type=cap?.type??null
      const known=!s.fog||!!M.explored(s,spawn)
      eq([target.i,project(target),foe.side,known,known?level:null,known?type:null,
        s.eco.capitals?.[0]?.level??1,s.eco.capitals?.[0]?.type??null],
        [i,odds(M,s,a),row.side,row.known,row.visible,row.visibleType,row.own,row.ownType])
      labels.push({i,level,type})
      eq(outcome(g.act(a),a),t.y)
    }
    eq([g.result(),rows.length,labels.length],[data.result,batch.rows.length,targets.labels.length])
    return {rows,labels}
  }finally{g.dispose()}
}

export function run(verify=false){
  const plan=get(input,'plan'),claim=get(truth,'plan')
  eq([plan.split,plan.engine,plan.release,claim.split,claim.input,claim.offlineOnly],
    ['search',environment(),release,'search',digest(plan),true])
  const spec={split:'search',maps:180,input:digest(plan),release,engine:plan.engine,
    revision:version(['mistvale-rl-impact-cities.mjs']),
    protocol:'Each protected view previews only its current public state and hypothetical level 3 / 4 citadel. Known capital keeps the original preview. Level 1 = foundation, null visible level = unknown.'}
  save(root,'plan',spec,verify)
  const labelSpec={split:'search',offlineOnly:true,truth:digest(claim),plan:digest(spec)}
  save(offline,'plan',labelSpec,verify)
  console.log(root)
  let chain=digest(spec),labelChain=digest(labelSpec),inputChain=digest(plan),truthChain=digest(claim)
  let n=0,unknown=0
  const rt=runtime()
  try{
    for(let j=0;j<180;j++){
      const name='case-'+j,batch=get(input,name),targets=get(truth,name)
      const src=source(j),{m}=src,{data}=control(src)
      eq([batch.j,batch.chain,batch.source,batch.terrain,batch.trace,batch.n,targets.j,targets.prev,
        targets.parent,targets.labels.length,traceHash(data.trace),data.repairs],
        [j,inputChain,src.stamp,m.terrain,data.hash,m.players,j,truthChain,digest(batch),batch.rows.length,data.hash,[]])
      inputChain=digest(batch)
      truthChain=digest(targets)
      const {rows,labels}=audit(rt,m,data,batch,targets)
      const item={j,parent:inputChain,source:src.stamp,trace:data.hash,chain,rows}
      save(root,name,item,verify)
      chain=digest(item)
      const label={j,parent:chain,truth:truthChain,chain:labelChain,labels}
      save(offline,name,label,verify)
      labelChain=digest(label)
      n+=rows.length
      unknown+=rows.filter(x=>!x.known).length
      if(j%12===11){
        const through=j+1,key='through-'+through
        const seal=get(input,key)
        eq([seal.chain,seal.used,get(truth,key)],[inputChain,n,{prev:truthChain,parent:inputChain,n:through}])
        save(root,key,{through,n,unknown,chain,input:inputChain},verify)
        save(offline,key,{through,n,chain:labelChain,public:chain,truth:truthChain},verify)
        console.log(JSON.stringify({through,n,unknown,chain,labelChain}))
      }
    }
  }finally{rt.close()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
