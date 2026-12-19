// One selected training win, replayed against its immediate parent.
// Stream zero is evidence of reproduction only, not an independent trial.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {compileFunction} from 'node:vm'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {dir as source,sequence,search,verifyPrefix} from './mistvale-evolution-duty-relay-search.mjs'
import {offsetCombat,commonTurn} from './mistvale-evolution-duty-flank-check.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {compress,packed,version,root} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const id='8-90',receipt='e45c67c69620a85c6cde156e4d32cb158100721b2c09f3ef735c794efbe44560'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['duty-relay-search',
  'duty-flank-check','duty-flank','duty-first','rendezvous-play','adaptive-driver','known-forts']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(home,'relay-check',id,revision)

async function witness(){
  // Deliberately stop at the first sealed pass, even if later passes exist.
  const {book,summary}=await search({passes:1,threads:1,verify:true})
  assert.equal(digest(summary),receipt)
  const rows=read(join(source,'pass-1','rows.json'))
  assert.equal(digest(rows),summary.rows)
  const child=rows.find(t=>t.id===id)
  const {job,history}=book.find(t=>t.job.id===id)
  const parent=history[child.parent]
  assert.equal(parent.k,child.parent)
  assert.equal(history[child.k].link,child.link)
  assert.deepEqual(child.script.slice(0,-1),parent.script)
  assert.ok(child.result.win&&!parent.result.win)
  const archived=[parent,child].map(t=>{
    const {data,link}=packed(join(root,t.file))
    assert.equal(link,t.link)
    assert.deepEqual(check(job,data),t.result)
    return data
  })
  const scripts=[parent.script,child.script]
  const {row:{seat,rival,terrain}}=job.proof
  const {model,seal}=teamModel()
  const plan={revision,id,receipt,proof:digest(job.proof),model:seal,seat,rival,terrain,
    combat:job.base.combat,parent:child.parent,links:[parent.link,child.link],scripts,
    round:child.script.at(-1).start,streams:Array.from({length:9},(_,i)=>i)}
  return {plan,archived,proof:job.proof,model}
}

// Keep match intact, injecting only an opener which shifts combat RNG
// after terrain, skills, units and starting inventory have been generated.
const create=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
function simulate(M,{plan,model,proof},stream){
  const setup=config=>{
    const game=open(config)
    assert.equal(game.s.rng>>>0,plan.combat)
    game.s.rng=offsetCombat(plan.combat,stream)
    return game
  }
  const run=create(setup,play,digest,assert,adaptiveDriver,traceHash)
  return plan.scripts.map(script=>run(M,proof,c=>sequence(M,c,model,script)))
}

export function contrast(pair,round,seat){
  const [parent,relay]=pair
  const start=t=>t.trace.findIndex(([k,r])=>k===seat&&r>=round)
  const cut=start(parent)
  assert.equal(cut,start(relay))
  if(cut<0)assert.deepEqual(parent.trace,relay.trace)
  else verifyPrefix(parent,relay,round,seat)
  const previous=t=>t.events.filter(e=>e.round<round)
  assert.deepEqual(previous(parent),previous(relay))
  let offset=0
  while(offset<parent.trace.length&&isDeepStrictEqual(parent.trace[offset],relay.trace[offset]))offset++
  const changed=offset!==parent.trace.length||offset!==relay.trace.length
  if(!changed)assert.deepEqual(parent.result,relay.result)
  else assert.ok(cut>=0&&offset>=cut)
  const first=changed?{offset,parent:parent.trace[offset]??null,relay:relay.trace[offset]??null}:null
  const stages=t=>t.events.filter(e=>e.round>=round).map(e=>({offset:e.offset,stage:e.stage}))
  return {cut:cut<0?null:cut,first,parentStages:stages(parent),relayStages:stages(relay)}
}

function validate({plan,proof,archived},pair,stream){
  assert.equal(pair.length,2)
  const [parent,relay]=pair.map((data,j)=>{
    assert.equal(data.combat,offsetCombat(plan.combat,stream))
    assert.equal(data.terrain,plan.terrain)
    for(const e of data.events){
      assert.equal(e.phase,plan.scripts[j].findLastIndex(t=>e.round>=t.start))
    }
    if(stream===0){
      // The original single-role trial predates phase tags. No command,
      // event payload, outcome or other metadata is allowed to change.
      const old=archived[j]
      assert.deepEqual(data,j?old:{...old,events:old.events.map(e=>({...e,phase:0}))})
    }
    return check({proof,base:data},data)
  })
  return {stream,combat:pair[0].combat,parent,relay,...contrast(pair,plan.round,plan.seat)}
}

export function counts(rows){
  const fresh=rows.filter(r=>r.stream!==0)
  const n=f=>fresh.filter(f).length
  return {pairs:fresh.length,parent:n(r=>r.parent.win),relay:n(r=>r.relay.win),
    gained:n(r=>!r.parent.win&&r.relay.win),lost:n(r=>r.parent.win&&!r.relay.win),
    both:n(r=>r.parent.win&&r.relay.win),neither:n(r=>!r.parent.win&&!r.relay.win),
    reached:n(r=>r.cut!==null),changed:n(r=>r.first!==null),
    newRoleOrders:n(r=>r.relayStages.length>0)}
}

// Post-game inspection only. Track the actual attacks and remaining HP,
// separately from the role notifications, which can be empty after a switch.
function evidence({plan,proof},pair){
  const {round,seat}=plan
  const {same,firstDifferent,turns}=commonTurn(pair,round,seat)
  const [parent,relay]=pair.map((data,j)=>{
    const g=open(proof.row.config)
    try{
      assert.equal(g.s.rng>>>0,data.combat)
      const unit=id=>g.s.units.find(u=>u.id===id)
      const point=u=>u?{id:u.id,type:u.type,x:u.x,y:u.y,z:u.z??0,hp:u.hp}:null
      const attacks=[]
      for(const [offset,[k,r,a]] of data.trace.entries()){
        assert.equal(g.side,k)
        assert.equal(g.s.round,r)
        const hit=r>=round&&a.kind==='attack'
        const before=hit&&{offset,seat:k,round:r,attacker:point(unit(a.id)),target:point(unit(a.target))}
        g.act(a)
        if(hit)attacks.push({...before,attackerHP:unit(a.id)?.hp??0,targetHP:unit(a.target)?.hp??0})
      }
      assert.deepEqual(g.result(),data.result)
      return {turn:turns[j],attacks}
    }finally{g.dispose()}
  })
  return {round,seat,same,firstDifferent,parent,relay}
}

export async function run({verify=false}={}){
  const input=await witness(),{plan}=input
  const hash=digest(plan),locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  const M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,locked)
    let mechanism
    const rows=plan.streams.map(stream=>{
      const file=join(dir,'games',stream+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!locked)
        const pair=JSON.parse(JSON.stringify(simulate(M,input,stream)))
        validate(input,pair,stream)
        compress(file,{pair,link:digest([hash,stream,pair])})
        console.log('Completed stream '+stream)
      }
      const {pair,link}=packed(file)
      assert.equal(link,digest([hash,stream,pair]))
      const row=validate(input,pair,stream)
      if(stream===0)mechanism=evidence(input,pair)
      return {...row,link}
    })
    assert.equal(new Set(rows.map(t=>t.combat)).size,rows.length)
    const summary={plan:hash,hash:digest(rows),selected:rows[0],shifted:counts(rows),
      mechanism:digest(mechanism)}
    write(dir,'rows',rows,locked)
    write(dir,'mechanism',mechanism,locked)
    write(dir,'summary',summary,locked)
    return {dir,plan,summary,rows,mechanism}
  }finally{restore();release()}
}

if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const {dir,summary}=await run(values)
  console.log(JSON.stringify({dir,summary}))
}
