// Training evidence for one retained win. Stream 0 is the selected win,
// so the sensitivity totals below exclude it. Each side replans from turn 1.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {compileFunction} from 'node:vm'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {compress,packed,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trials} from './mistvale-evolution-duty-flank-games.mjs'
import {flank} from './mistvale-evolution-duty-flank.mjs'

const id='8-11',parent='7a941813ec089e815c5031e2904fd3f13a1556337f7ef3dab2dad26112ac52f1'
const revision=version([import.meta.url,'mistvale-evolution-rendezvous-play.mjs',
  'mistvale-evolution-duty-flank.mjs','mistvale-evolution-adaptive-driver.mjs',
  'mistvale-evolution-known-forts.mjs','mistvale-v138-ffa.mjs'])
export const dir=join(trials.dir,'sensitivity',id,revision)

export function offsetCombat(initial,stream){
  assert.ok(Number.isSafeInteger(initial)&&initial>=0&&initial<=0xffffffff)
  assert.ok(Number.isSafeInteger(stream)&&stream>=0&&stream<=8)
  return (initial+Math.imul(0x9e3779b9,stream))>>>0
}

// As in duty-consistency, replace only the arena constructor in the frozen
// runner. The map and all non-combat state have already been generated.
const instantiate=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
export function simulate(M,proof,model,stream,useFlank){
  const setup=config=>{
    const game=open(config)
    game.s.rng=offsetCombat(game.s.rng>>>0,stream)
    return game
  }
  const run=instantiate(setup,play,digest,assert,adaptiveDriver,traceHash)
  return run(M,proof,ctx=>{
    const fallback=v=>ctx.fallback(v,()=>0)
    return useFlank?flank(M,{...ctx,fallback},model):fallback
  })
}

export function counts(rows){
  const fresh=rows.filter(r=>r.stream>0)
  const n=f=>fresh.filter(f).length
  return {pairs:fresh.length,control:n(r=>r.control.win),flank:n(r=>r.flank.win),
    gained:n(r=>!r.control.win&&r.flank.win),lost:n(r=>r.control.win&&!r.flank.win),
    both:n(r=>r.control.win&&r.flank.win),neither:n(r=>!r.control.win&&!r.flank.win),
    changed:n(r=>r.control.hash!==r.flank.hash)}
}

// Align a single opposing turn by local order index, never by global
// offset. Our extra moves/recruits can shift all subsequent trace offsets.
export function commonTurn(pair,round,seat){
  const turns=pair.map(data=>data.trace.flatMap(([k,r,action],offset)=>
    r===round&&k===seat?[{action,offset}]:[]))
  let same=0
  while(same<Math.min(...turns.map(a=>a.length))&&
    isDeepStrictEqual(turns[0][same].action,turns[1][same].action))same++
  return {same,firstDifferent:turns.map(a=>a[same]??null),turns}
}

// Trace-only diagnostic. A wing can be attacked without having diverted an
// enemy's route. Inspect the attacker's public view BEFORE and AFTER the
// last common move, then record actual HP changes and subsequent orders.
export function evidence(M,proof,pair){
  const {seat,config}=proof.row,trial=pair[1]
  const scouts=trial.events.filter(e=>e.plan?.x.scout)
  const hits=trial.trace.findIndex(([k,r,a],i)=>k!==seat&&a.kind==='attack'&&
    scouts.some(e=>e.offset<i&&e.plan.wing===a.target))
  assert.ok(hits>=0)
  const [rival,round,hit]=trial.trace[hits]
  const launch=scouts.findLast(e=>e.offset<hits&&e.plan.wing===hit.target)
  const {wing,main}=launch.plan
  const {same,firstDifferent,turns}=commonTurn(pair,round,rival)
  const index=turns[1].slice(0,same).findLastIndex(t=>t.action.id===hit.id&&t.action.kind==='move')
  assert.ok(index>=0&&turns[1][index].offset<hits)
  const move=turns[1][index].action
  const details=pair.map((data,j)=>{
    const game=open(config)
    try{
      const {s}=game
      assert.equal(s.rng>>>0,data.combat)
      const unit=id=>s.units.find(t=>t.id===id)
      const point=u=>u?{id:u.id,type:u.type,x:u.x,y:u.y,z:u.z??0,hp:u.hp}:null
      const view=()=>{
        assert.equal(game.side,rival)
        const v=M.v4Visible(game.view()),a=v.units.find(t=>t.id===hit.id)
        const b=v.units.find(t=>t.id===wing)
        assert.ok(a&&!a.side)
        // actualWing is post hoc evidence only. Preview is attempted only
        // when the acting side actually has the target in its public view.
        return {attacker:point(a),actualWing:point(unit(wing)),visible:!!b,
          canAttack:!!b&&!!M.preview(v,a.id,b.id,hit.attack)}
      }
      const anchor=turns[j][index].offset
      let before,after
      const actions=[],recruits=[],positions=[]
      for(const [i,[k,r,a]] of data.trace.entries()){
        if(r>round+1)break
        assert.equal(game.side,k)
        assert.equal(s.round,r)
        if(i===anchor)before=view()
        if(r>=scouts[0].round&&r<round&&k===seat){
          if(a.kind==='recruit'||a.kind==='hireHero')recruits.push({offset:i,round:r,action:a})
          if(a.kind==='end')positions.push({round:r,wing:point(unit(wing)),main:point(unit(main))})
        }
        const involved=r>=round&&a.kind==='attack'&&(
          a.target===wing||a.target===main||a.target===hit.id||a.id===hit.id)
        const attacker=involved&&point(unit(a.id)),target=involved&&point(unit(a.target))
        game.act(a)
        if(i===anchor)after=view()
        if(involved)actions.push({offset:i,round:r,seat:k,attacker,target,
          attackerHP:unit(a.id)?.hp??0,targetHP:unit(a.target)?.hp??0})
      }
      return {offset:anchor,before,after,recruits,positions,actions,
        moves:turns[j].filter(t=>t.action.kind==='move').length,
        orders:turns[j].filter(t=>t.action.kind==='order').map(t=>t.action.order)}
    }finally{game.dispose()}
  })
  const [control,changed]=details
  assert.deepEqual(control.before.attacker,changed.before.attacker)
  assert.deepEqual(control.after.attacker,changed.after.attacker)
  assert.ok(changed.after.canAttack)
  assert.ok(changed.actions.some(t=>t.offset===hits))
  return {round,rival,wing,main,hit,hitOffset:hits,common:same,move,firstDifferent,
    control,flank:changed}
}

export function validate(job,original,pair,stream){
  const [base,trial]=pair
  for(const t of pair){
    assert.equal(t.hash,traceHash(t.trace))
    assert.equal(t.terrain,job.proof.row.terrain)
    assert.equal(t.combat,offsetCombat(job.base.combat,stream))
  }
  assert.deepEqual(base.events,[])
  const ref={proof:job.proof,base}
  const control=check(ref,base),flank=check(ref,trial)
  if(stream===0){
    assert.deepEqual(base.trace,job.base.trace)
    assert.deepEqual(base.result,job.base.result)
    assert.equal(control.hash,job.base.hash)
    assert.deepEqual(trial,original)
    assert.ok(flank.win&&!control.win)
  }
  return {stream,combat:base.combat,control,flank,events:trial.events.length,
    first:trial.events[0]?.offset??null}
}

export function run({verify=false}={}){
  const db=trials.readTrial('hard','flank'),job=db.jobs.find(t=>t.id===id)
  const {row,data:original}=trials.unpack(job)
  assert.deepEqual(row,db.rows[job.j])
  assert.ok(row.results.trial.win&&!row.results.control.win)
  const {key,...body}=read(join(trials.dir,'..','..','recovery',parent,'summary.json'))
  assert.equal(key,parent)
  assert.equal(key,digest(body))
  assert.equal(body.previous,db.plan.source)
  assert.ok(body.remaining.includes(id))
  const {model,seal}=teamModel()
  assert.deepEqual(seal,db.plan.model)
  const plan={revision,id,parent,source:db.key,proof:digest(job.proof),witness:row.link,
    seat:row.seat,rival:job.proof.row.rival,terrain:job.base.terrain,base:job.base.hash,
    streams:Array.from({length:9},(_,i)=>i),policy:['control','flank']}
  const hash=digest(plan),locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  const M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,locked)
    let mechanism
    const rows=plan.streams.map(stream=>{
      const token=digest([hash,stream]),file=join(dir,'games',stream+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!locked)
        const pair=[false,true].map(use=>simulate(M,job.proof,model,stream,use))
        validate(job,original,JSON.parse(JSON.stringify(pair)),stream)
        compress(file,{pair,link:digest([token,pair])})
        console.log('Completed stream '+stream)
      }
      const {pair,link}=packed(file)
      assert.equal(link,digest([token,pair]))
      const row=validate(job,original,pair,stream)
      if(stream===0)mechanism=evidence(M,job.proof,pair)
      return {...row,link}
    })
    assert.equal(new Set(rows.map(t=>t.combat)).size,rows.length)
    const summary={plan:hash,hash:digest(rows),selected:rows[0],shifted:counts(rows),
      mechanism:digest(mechanism)}
    write(dir,'rows',rows,locked)
    write(dir,'mechanism',mechanism,locked)
    write(dir,'summary',summary,locked)
    return {dir,summary,rows,mechanism}
  }finally{restore();release()}
}

if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const {dir,summary}=run(values)
  console.log(JSON.stringify({dir,summary}))
}
