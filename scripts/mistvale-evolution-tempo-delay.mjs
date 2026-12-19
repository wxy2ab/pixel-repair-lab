// Compare immediate restocking with continuing the battery strategy
// until the next ordinary strategy decision. No commands are suppressed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {original,setup} from './mistvale-evolution-compass-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {levy} from './mistvale-evolution-tempo-levy.mjs'
import {dir as source,compare,indices} from './mistvale-evolution-tempo-economy.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
const revision=version([import.meta.url,'mistvale-evolution-tempo-economy.mjs',
  'mistvale-evolution-tempo-levy.mjs','../games/mistvale/v138-policy.js'])
export function extend(memory,round){
  assert.equal(memory.round,round)
  assert.equal(round,5)
  const prior=memory.name
  memory.name='battery'
  return {prior,until:memory.until}
}
function play(M,src,intent){
  let edit,decision
  const data=match(M,src.proof,ctx=>levy(M,parent(ctx,src.env.config.policy),intent,d=>{
    decision=d
    edit=extend(ctx.memory,d.round)
  }))
  return {data,decision,edit}
}
export function run(index=12,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(indices.includes(index))
  const base=join(source,String(index),'2'),entries=read(join(base,'rows.json'))
  const origin=read(join(base,'summary.json')),p=read(join(base,'plan.json'))
  assert.equal(origin.hash,digest(entries))
  assert.equal(origin.key,digest(p))
  assert.equal(digest(origin),read(join(base,'seal.json')).hash)
  const stage=frozen(),db=setup(index),get=input()
  assert.equal(p.stage,stage.seal.key)
  assert.equal(db.key,p.origin)
  const plan={revision,index,origin:digest(origin),tasks:entries.filter(t=>t.decision).map(t=>t.id)}
  const dir=join(source,'delay',digest(plan))
  const sealed=verify||existsSync(join(dir,'seal.json'))
  const release=verify?()=>{}:lock(dir),M=runtime(),undo=installKnownForts(M)
  try{
    console.log(dir)
    write(dir,'plan',plan,sealed)
    const rows=[]
    for(const a of entries){
      if(!a.decision)continue
      const [i,seat]=a.id.split('/').map(Number)
      const task=db.tasks.find(t=>t.t.i===i&&t.t.seat===seat)
      const src=get(task.t),parent=original(task,src)
      const old=packed(join(base,i+'-'+seat+'.json.gz'))
      assert.equal(old.link,digest([old.request,old.game]))
      assert.equal(old.link,a.link)
      assert.deepEqual(terminal(old.game.data,seat),a.result)
      const request=digest([plan,a,src.proof]),file=join(dir,i+'-'+seat+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!sealed)
        const game=play(M,src,stage.model.x)
        compare(parent,game,seat,a.offset)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {game,link,request:stamp}=packed(file)
      assert.equal(request,stamp)
      assert.equal(link,digest([request,game]))
      compare(parent,game,seat,a.offset)
      assert.deepEqual(game.decision,a.decision)
      const {data}=game,result=terminal(data,seat)
      scan({proof:src.proof,base:{...data,win:result.win}},undefined,[])
      const hall=data.trace.find(([k,,x])=>k===seat&&x.kind==='economy'&&x.op==='build'&&x.type==='hall')
      const row={id:a.id,link,edit:game.edit,decision:a.decision,base:a.base,once:a.result,result,
        firstHall:a.nextHall,nextHall:hall?.[1]??null,
        orders:data.trace.filter(([k,r,x])=>k===seat&&r>=5&&r<=8&&['economy','recruit','hireHero'].includes(x.kind))}
      rows.push(row)
      console.log(a.id,a.nextHall,row.nextHall,a.base.win,a.result.win,result.win)
    }
    const wins=k=>rows.filter(t=>t[k].win).length
    const summary={plan:digest(plan),hash:digest(rows),changed:rows.length,base:wins('base'),once:wins('once'),
      extended:wins('result'),delayed:rows.filter(t=>t.firstHall===5&&t.nextHall!==5).length}
    for(const [k,t] of Object.entries({rows,summary,seal:{hash:digest(summary)}}))write(dir,k,t,sealed)
    console.log(JSON.stringify(summary))
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  run(Number(v.index??12),v.verify)
}
