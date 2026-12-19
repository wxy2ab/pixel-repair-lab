// Selected training positions only. Validate projected timed statuses against
// an actual engine cast. Keep public model inputs and continuations separate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {rollout,validate} from './mistvale-evolution-fork-play.mjs'
import {dir} from './mistvale-evolution-role-study.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {roleEffect,activeEffects,effectMenu} from './mistvale-evolution-role-effects.mjs'

const points=[[4,1177],[34,908],[89,921],[84,618],[38,1170],[58,935],[4,1647],[4,1831],[4,1237]]
export const home=join(dir,'effects',version([import.meta.url,'mistvale-evolution-role-effects.mjs']))
function observe(M,record,i,offset){
  const {base,proof}=record
  const [seat,round,original]=base.trace[offset]
  assert.equal(seat,proof.row.seat)
  const game=open(proof.row.config)
  function snapshot(){
    const s=game.view()
    if(s.wild?.length)M.wildUnits(s)
    s.config.seed=0
    return s
  }
  try{
    for(const [k,n,a] of base.trace.slice(0,offset)){
      assert.equal(game.side,k)
      assert.equal(game.s.round,n)
      game.act(a)
    }
    assert.equal(game.side,seat)
    const v=snapshot()
    const t=roleEffect(M,v,original)
    assert.ok(t)
    const options={cast:[original]}
    const best=t.before.matrix.pairs.filter(p=>p.a===original.id&&p.forward.legal&&
      p.forward.action.kind==='attack').sort((a,b)=>b.forward.net-a.forward.net)[0]
    if(best)options.strike=[best.forward.action]
    const point={offset,round,original,context:{gold:v.gold[0]},options}
    const menu=effectMenu(M,v,t.caster)
    const option=menu.find(m=>m.action?.skill===t.skill&&m.action.target===t.target)
    assert.equal(option.delta,t.total.net)
    game.act(original)
    const actual=snapshot()
    assert.equal(digest(matrix(M,actual)),digest(t.after.matrix),'Projection mismatch '+i+'/'+offset)
    const marginal=activeEffects(M,actual)
    const added=marginal.filter(e=>e.source===t.caster&&e.skill===t.skill&&t.affected.includes(e.target))
    assert.equal(added.length,t.affected.length)
    if(added.length===1&&!t.healed&&!t.cleansed)assert.ok(Math.abs(added[0].net-t.gain.net)<1e-8)
    const id='7-'+i
    const data={id,source:id+' · 第 '+round+' 回合 · 第 '+(offset+1)+' 条指令',...t,marginal}
    return {i,offset,seat,point,menu,data,link:digest(data)}
  }finally{game.dispose()}
}
const file=(p,arm)=>join(home,'games',p.i+'-'+p.offset+'-'+arm+'.json.gz')
export function study({verify=false,repeat=false,prepare=false}={}){
  const locked=verify||repeat||existsSync(join(home,'summary.json'))
  const db=source('7',{worker:true}),M=runtime(),restore=installKnownForts(M)
  try{
    const cases=points.map(([i,offset])=>observe(M,db.load(db.tasks[i]),i,offset))
    const plan={source:db.key,cases:cases.map(({data,...t})=>t)}
    write(home,'plan',plan,locked)
    const path=join(home,'tables.json.gz')
    if(!existsSync(path)&&!locked)compress(path,cases.map(c=>c.data))
    assert.deepEqual(packed(path).map(c=>digest(c)),plan.cases.map(t=>t.link))
    if(prepare)return
    const rows=[]
    for(const t of plan.cases){
      const {i,offset,point,seat}=t,record=db.load(db.tasks[i])
      const outcomes={}
      for(const arm of Object.keys(point.options)){
        const path=file(t,arm)
        if(!existsSync(path))assert.ok(!locked)
        if(repeat||!existsSync(path)){
          const data=rollout(M,record,point,arm)
          if(!existsSync(path))compress(path,data)
          else assert.equal(digest(data),digest(packed(path)))
        }
        const game=packed(path),outcome=validate(record.base,seat,point,arm,game)
        assert.ok(outcome.complete)
        outcomes[arm]={...outcome,proof:digest(game)}
      }
      rows.push({i,offset,outcomes})
      console.log(i,offset,...Object.values(outcomes).map(o=>[o.win,o.timeout,o.rounds,o.losses]))
    }
    write(home,'summary',{plan:digest(plan),rows},locked)
  }finally{restore()}
}
export function report(){
  const plan=read(join(home,'plan.json')),summary=read(join(home,'summary.json'))
  assert.equal(digest(plan),summary.plan)
  const cases=packed(join(home,'tables.json.gz'))
  assert.deepEqual(cases.map(t=>digest(t)),plan.cases.map(t=>t.link))
  for(const [j,c] of cases.entries()){
    const t=plan.cases[j],r=summary.rows[j]
    assert.deepEqual([r.i,r.offset],[t.i,t.offset])
    const {cast,strike}=r.outcomes
    for(const [arm,o] of Object.entries(r.outcomes))assert.equal(digest(packed(file(t,arm))),o.proof)
    const result=o=>o.rounds+' 回合'+(o.win?'胜':o.timeout?'超时':'负')+'，损失 '+o.losses+' 支部队'
    c.resultText='强制施法后重新规划，'+result(cast)+'。'+(strike?
      '改为直接攻击 #'+t.point.options.strike[0].target+'，'+result(strike)+'。':'施法者没有可对照的原地普通攻击。')
  }
  return {cases}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},prepare:{type:'boolean'}}})
  console.log(home)
  study(values)
  if(!values.prepare)report()
}
