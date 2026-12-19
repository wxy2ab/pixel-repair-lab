// Read only archived instructions. Inspect each prefix once, through the
// last candidate strike, without executing a player's decision procedure.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup} from './mistvale-evolution-expedition-games.mjs'
const revision=version([import.meta.url,'mistvale-evolution-expedition-games.mjs','mistvale-v138-ffa.mjs'])
export function evaluateAttack(M,s,u,v,a){
  const attacks=[]
  for(const [index,w] of M.stats(u).attacks.entries()){
    const odds=M.preview(s,u.id,v.id,index)
    if(!odds)continue
    const damage=M.expected(odds.attacker),back=M.expected(odds.defender)
    attacks.push({index,strikes:w.strikes,damage,back,value:damage-.25*back})
  }
  const chosen=attacks.find(t=>t.index===(a.attack??attacks[0].index))
  assert.ok(chosen)
  const flurry=u.training?.skill==='flurry'
  const upgrade=M.v11Orders.lesson(s,u,'flurry')
  return {attacks,chosen:chosen.index,flurry,flurrySlot:!!u.training?.skill,
    trained:M.economy.has(s,0,'academy',1),lesson:upgrade?.op??null,
    direct:chosen.index===0,alternative:attacks.some(t=>t.value>chosen.value+1e-8)}
}
export function afterAttack(M,s,id,target){
  const u=s.units.find(t=>t.id===id),v=s.units.find(t=>t.id===target)
  if(!u?.acted||!v?.hp||!u.hp||s.phase!=='playing'||!M.inReach(s,u,v,M.stats(u).reach))return null
  const hourglass=M.usable(s,u,'hourglass'),skyhorn=M.usable(s,u,'skyhorn')
  const shop=M.economy.has(s,0,'sanctum',1,4)
  const craft=shop&&M.v11Orders.craft(s,'skyhorn')
  return {hourglass,skyhorn,shop,available:craft?.op??null}
}
function review(M,job,row,record){
  const {config,seat}=job.proof.row,{data}=record
  const fights=new Map(row.visits.map(v=>[v.offset,v]))
  const last=row.visits.at(-1)?.offset??-1
  const hit=new Set(data.events.filter(e=>e.stage==='chief'&&e.action.kind==='attack').map(t=>t.offset))
  const g=open(config),{s}=g,seen=new Set(),out=[]
  try{
    for(const [i,[k,r,a]] of data.trace.entries()){
      if(i>last)break
      assert.equal(g.side,k)
      assert.equal(s.round,r)
      if(!seen.has(k)){
        const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)
      }
      const visit=fights.get(i)
      if(!visit||a.kind!=='attack'){
        g.act(a)
        continue
      }
      assert.equal(seat,k)
      const u=s.units.find(t=>t.id===a.id),v=s.units.find(t=>t.id===a.target)
      assert.equal(v.type,'leader')
      assert.equal(v.hp,visit.hp)
      const assessment=evaluateAttack(M,s,u,v,a)
      const fromPolicy=hit.has(i)
      g.act(a)
      const reload=afterAttack(M,s,a.id,a.target)
      out.push({...visit,fromPolicy,assessment,reload})
    }
    return {id:row.id,arm:row.arm,won:row.actual.result.win,link:row.link,attacks:out,
      flurry:data.trace.filter(([k,,a])=>k===seat&&a.kind==='economy'&&a.op==='train'&&a.type==='flurry').length,
      horn:data.trace.filter(([k,,a])=>k===seat&&a.kind==='use'&&['skyhorn','hourglass'].includes(a.item)).length}
  }finally{g.dispose()}
}
export function tally(rows){
  const strikes=rows.flatMap(t=>t.attacks).filter(t=>t.fromPolicy)
  const n=f=>strikes.filter(f).length
  return {trials:rows.length,wins:rows.filter(r=>r.won).length,
    wholeFlurry:rows.reduce((a,b)=>a+b.flurry,0),wholeHorn:rows.reduce((a,b)=>a+b.horn,0),
    attacks:strikes.length,first:n(t=>t.assessment.direct),multiple:n(t=>t.assessment.attacks.length>1),
    alternative:n(t=>t.assessment.alternative),flurry:n(t=>t.assessment.flurry),
    level:n(t=>t.assessment.trained),slot:n(t=>t.assessment.flurrySlot),
    lesson:n(t=>t.assessment.lesson),stillInRange:n(t=>t.reload),
    canRepeat:n(t=>t.reload?.hourglass||t.reload?.skyhorn),
    shopLevel:n(t=>t.reload?.shop),canBuy:n(t=>t.reload?.available)}
}
export function audit({until,verify=false}={}){
  const db=setup(),dir=join(db.dir,'diagnostics',revision)
  until??=[4,3,2,1].find(i=>existsSync(join(db.dir,'step-'+i+'.json')))
  assert.ok(Number.isInteger(until)&&until>=1&&until<=4)
  const ledger=read(join(db.dir,'step-'+until+'.json'))
  assert.equal(ledger.summary.key,db.key)
  assert.equal(ledger.summary.hash,digest(ledger.rows))
  const M=runtime(),undo=installKnownForts(M),rows=[]
  try{
    for(const row of ledger.rows){
      const task=db.jobs.find(t=>t.id===row.id)
      const saved=packed(join(db.dir,row.arm,row.id+'.json.gz'))
      assert.equal(digest([row.key,saved.data,saved.log]),row.link)
      const file=join(dir,row.link+'.json')
      if(!existsSync(file)){
        assert.ok(!verify)
        const trial=review(M,task,row,saved)
        write(dir,row.link,{hash:digest(trial),trial},false)
      }
      const {hash,trial}=read(file)
      assert.equal(digest(trial),hash)
      assert.equal(trial.link,row.link)
      rows.push(trial)
    }
    const summary={revision,parent:ledger.summary.hash,hash:digest(rows),all:tally(rows),wins:tally(rows.filter(r=>r.won))}
    write(dir,'summary-'+until,summary,verify)
    console.log(JSON.stringify({dir,all:summary.all,wins:summary.wins}))
    return {dir,summary,rows}
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},verify:{type:'boolean'}}})
  audit({...v,until:v.until?Number(v.until):undefined})
}
