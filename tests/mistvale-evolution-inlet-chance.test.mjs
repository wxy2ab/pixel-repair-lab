import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {decide} from '../scripts/mistvale-evolution-inlet-watchtower-policy.mjs'
import {width} from '../scripts/mistvale-evolution-inlet-splice-student.mjs'
import {assess,fit} from '../scripts/mistvale-evolution-inlet-chance-learn.mjs'

// Limit each redirection to this fixture's direct dependencies. In
// particular no training directory is read and no real engine is opened.
const code=source=>'data:text/javascript,'+encodeURIComponent(source)
async function fixture(name,imports){
  const url=new URL('../scripts/mistvale-evolution-inlet-chance-'+name+'.mjs?synthetic',import.meta.url)
  const hook=registerHooks({resolve(id,ctx,next){
    const mock=ctx.parentURL===url.href&&imports[id]
    return mock?{shortCircuit:true,url:mock}:next(id,ctx)
  }})
  try{return await import(url.href)}finally{hook.deregister()}
}
const {prepare,stream}=await fixture('branch',{
  './mistvale-v138-ffa.mjs':code('export const open=c=>c.open(),play=(g,p,_,emit)=>g.play(p,emit)')
})
const eq=assert.deepEqual,v=[1,...Array(width-1).fill(0)]
const win={winner:1,win:true,losses:6,actions:100,rounds:10,timeout:false}
const loss={...win,winner:0,win:false}
const pair=(seed,b=loss,y=win)=>({seed,b,y})
const check=(...pairs)=>assess(70,1,v,pairs,pairs.length-1)

test('combat draws are unsigned, deterministic and separated by board, seat, decision and trial',()=>{
  const seed=stream('tile',1,17,1)
  eq(seed,2950579005)
  eq(stream('tile',1,17,1),seed)
  const draws=[seed,stream('field',1,17,1),stream('tile',0,17,1),stream('tile',1,18,1),stream('tile',1,17,2)]
  eq(new Set(draws).size,5)
  for(const trial of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1,NaN])assert.throws(()=>stream('tile',1,17,trial))
})

test('the discovery outcome is reported but cannot change the fresh paired labels or fitted model',()=>{
  const fresh=[pair(1),pair(2,win,loss),pair(3,loss,loss),pair(4,win,{...win,rounds:9})]
  const a=check(pair(0),...fresh),b=check(pair(0,win,loss),...fresh)
  eq(a,{i:70,seat:1,v,original:1,draws:4,won:1,lost:1,delta:0,quality:.25})
  eq(b,{...a,original:-1})
  eq(fit([a]),fit([b]))
  eq(check(pair(0),pair(1,win,{...win,losses:7})).quality,-1)
  eq(check(pair(0),pair(1,win,{...win,losses:7,rounds:8})).quality,0)
  eq(check(pair(0),pair(1,loss,{...loss,rounds:1,losses:0})).quality,0)
})

test('downside reduces the live score while either direction trains exploration, with one weight per map',()=>{
  const positive=check(pair(0),pair(1)),negative={...check(pair(0),pair(1,win,loss)),i:71}
  const model=fit([positive,negative])
  eq([model.maps,model.live.weights[0]],[2,0])
  assert.ok(model.explore[0]>0&&fit([negative]).live.weights[0]<0)
  eq(fit([positive,positive,negative]),model)
  assert.throws(()=>fit([]))
})

test('reject incomplete pairs, nonfinite features, duplicate streams, contradictory winners and invalid counters',()=>{
  const p=pair(0),q=pair(0xffffffff)
  eq(check(p,q).won,1)
  for(const seed of [0,-1,2**32,.5,NaN])assert.throws(()=>check(p,pair(seed)))
  for(const patch of [{winner:2},{timeout:true},{actions:0},{rounds:0},{losses:-1},{losses:2.1}]){
    assert.throws(()=>check(p,pair(1,loss,{...win,...patch})))
    assert.throws(()=>check(pair(0,loss,{...win,...patch}),q))
  }
  for(const bad of [v.slice(1),v.with(1,NaN)])assert.throws(()=>assess(70,1,bad,[p,q],1))
  for(const draws of [0,2,1.5])assert.throws(()=>assess(70,1,v,[p,q],draws))
})

const prior={kind:'attack',id:1,target:2,attack:0},edit={...prior,target:3}
const move={kind:'move',id:1,x:1,y:0},end={kind:'end'}
const units=[{id:1,type:'leader',side:0,x:1,y:0,hp:20},{id:2,side:1,x:0,y:0,hp:8},{id:3,side:1,x:2,y:0,hp:8}]
const result=winner=>({winner,commands:[1,3],losses:[0,0],rounds:1})
const terrain=digest(['...'])
function history(a,winner){
  const trace=[[0,1,end],[1,1,move],[1,1,a],[1,1,end]]
  return {trace,terrain,combat:13,repairs:[],hash:traceHash(trace),result:result(winner)}
}
const parent=history(prior,0),child=history(edit,1)
const visible={phase:'playing',seat:1,side:0,round:1,config:{victory:'leaders',seed:0},units}
const M={mapOf:()=>({w:3,h:1,tiles:['...']}),v4Visible:s=>s,
  stats:()=>({reach:1,attacks:[{reach:1}]}),distance:(a,b)=>Math.abs(a.x-b.x),
  formation:()=> 'line',sight:()=>true,preview:()=>({}),forecast:()=>null,
  exchangeOdds:(_,t)=>({kill:+(t.id===3),loss:0,taken:0,dealt:t.id===3?8:1,enemyRevive:0,revive:0})}
const event=decide(M,visible,prior)
const job={seat:1,offset:2,k:'trade',event,a:edit,b:terminal(parent,1),y:terminal(child,1)}
const mask={wrap:start=>start}
test('paired runs restore the turn, regenerate its prefix and switch streams only after selecting the strike',()=>{
  const calls=[],seeds=[],closed=[]
  function open(){
    const g={s:{step:0,rng:13,round:1,units,phase:'playing'},remnantTurns:[0,0],
      get side(){return g.s.step?1:0},
      view:()=>({...visible,seat:g.side,step:g.s.step,config:{...visible.config,seed:33}}),
      snapshot:()=>structuredClone(g.s),restore:x=>{g.s=structuredClone(x)},
      dispose:()=>closed.push(true),result:()=>result(g.s.winner),
      act:a=>{
        const s=g.s
        if(s.step===1)s.rng=23
        if(s.step===2){
          seeds.push(s.rng)
          s.winner=+(a.target===3)
        }
        if(++s.step===4)s.phase='done'
        return true
      },
      play:(players,emit)=>{
        const turn=players[1](g.view())
        while(g.s.step<4){
          const view=g.view(),a=turn.next(view)
          emit(view,1,a)
          g.act(a)
        }
        return g.result()
      }}
    return g
  }
  const engine={...M,v138Turn:v=>{eq(v.config.seed,0);return {}},v1312Turn:v=>{
    calls.push(v.step)
    return {next:view=>{
      eq(view.config.seed,0)
      return [end,move,prior,end][view.step]
    }}
  }}
  const m={config:{seed:33,open},terrain,seats:[0,1]}
  const branch=prepare(engine,mask,m,parent,job)
  try{
    const base=branch.run(0,false),changed=branch.run(0,true)
    eq([base.y,changed.y,base.seed,changed.seed],[job.b,job.y,23,23])
    eq(calls,[1,1,3])
    const x=branch.run(1,false),y=branch.run(1,true),random=stream(terrain,1,2,1)
    eq([x.natural,y.natural,x.seed,y.seed],[23,23,random,random])
    eq(seeds,[23,23,random,random])
    eq([x.suffix[0],y.suffix[0]],[[1,1,prior],[1,1,edit]])
    eq(branch.run(1,true),y)
    branch.verify(x)
    branch.verify(y,true)
    for(const patch of [{seed:23},{trial:2},{natural:13},{change:false},{result:base.result},{y:base.y}]){
      assert.throws(()=>branch.verify({...y,...patch}))
    }
    eq(branch.run(0,false),base)
  }finally{branch.close()}
  eq(closed.length,2)
  for(const seed of [0,0x80000000])assert.throws(()=>prepare(engine,mask,{...m,config:{seed,open}},parent,job))
  assert.throws(()=>prepare(engine,mask,m,parent,{...job,offset:1}))
})

const archive=code('export const files=new Map(),get=(d,k)=>files.get(d+"|"+k);'+
  'export {digest} from '+JSON.stringify(new URL('../scripts/mistvale-evolution-inlet-purse-data.mjs',import.meta.url).href))
const source=code('export const initial=()=>"start",sample={},read=()=>sample')
const {files}=await import(archive),{sample}=await import(source)
const {targets,jobAt}=await fixture('jobs',{
  './mistvale-evolution-inlet-selfplay-loop.mjs':code('export const root="teacher"'),
  './mistvale-evolution-inlet-splice-lab.mjs':code('export const root="lab"'),
  './mistvale-evolution-inlet-purse-data.mjs':archive,
  './mistvale-evolution-inlet-ladder-source.mjs':source,
  './mistvale-evolution-cairn-arena.mjs':code('export const verified=()=>{throw Error("unexpected rollout read")}'),
  './mistvale-evolution-inlet-watchtower-trial.mjs':code('export const verifyPrefix=()=>{throw Error("unexpected prefix read")}')
})
const save=(dir,key,t)=>files.set(dir+'|'+key,t)
test('diagnostic jobs deduplicate styles, keep all flip directions, and include only live ties',()=>{
  let chain='start'
  const trials=[
    {offset:8,k:'trade',route:'probe',y:win},{offset:8,k:'protect',route:'live',y:win},
    {offset:9,k:'trade',route:'live',y:loss},{offset:10,k:'trade',route:'probe',y:loss}]
  for(let j=0;j<60;j++){
    const rows=j?[]:[{seat:0,b:loss,trials},{seat:1,b:win,trials:[{offset:8,k:'trade',y:loss}]}]
    const seal={j,chain,rows:digest(rows)}
    save(join('teacher','map-'+j),'rows',rows)
    save('teacher','closed-'+j,seal)
    chain=digest(seal)
  }
  const out=targets()
  eq(out.source,chain)
  eq(out.jobs.filter(t=>t.j===0).map(t=>[t.seat,t.offset]),[[0,8],[1,8],[0,9]])
  trials.pop()
  assert.throws(()=>targets())
})

test('job lookup requires the recorded action and excludes truncated or multi-intervention lab samples',()=>{
  const t={offset:2,k:'trade',a:edit,y:job.y,link:'direct'}
  const row={events:[{offset:2,...event}],trials:[t],baseline:'base',b:job.b}
  const m={i:70},spec={j:0,seat:1,offset:2,k:'trade'}
  Object.assign(sample,{rows:[null,row],m,source:'seal',ref:{one:{data:parent}}})
  save('teacher','plan',{split:'dev'})
  assert.throws(()=>jobAt(spec))
  save('teacher','plan',{split:'search'})
  eq(jobAt(spec).job,{...spec,i:70,seal:'seal',event,a:edit,b:job.b,y:job.y,link:'direct'})
  t.a=prior
  assert.throws(()=>jobAt(spec))
  row.trials=[]
  const block=join('lab','block-0'),dir=join(block,'70-1')
  for(const plan of [[],[prior]]){
    const ticket={chain:'block',job:{link:'base',plan},m}
    const attempt={pick:{edit:spec},...(plan.length?{y:job.y}:{reason:'budget'})}
    const r={i:m.i,seat:1,key:digest(ticket),attempts:[attempt]}
    save(dir,'row',r);save(dir,'ticket',ticket);save(block,'rows',[r])
    save('lab','closed-5',{ticket:'block',rows:digest([r])})
    assert.throws(()=>jobAt(spec),{code:'ERR_ASSERTION'})
  }
})
