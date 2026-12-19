// Hindsight geometry only. Replay saved commands up to each observed
// ranged attack. No counterfactual is played, and no controller is called.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {source,verify} from './mistvale-evolution-escort-games.mjs'
import {incoming} from './mistvale-evolution-escort-audit.mjs'
import {file} from './mistvale-evolution-lineup-games.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-escort-audit.mjs',
  'mistvale-evolution-escort-games.mjs','mistvale-evolution-contact-field.mjs'])
const audit='0fb8b5af43294001da0f2b71c1ff5274cf402a6eb15cc6d502f4434c4ab3ed5a'
const pos=p=>p?[p.x,p.y,p.z??0]:null
const vec=([x,y,z])=>({x,y,z})
const code=p=>pos(p).join(',')
const get=(s,id)=>s.units.find(u=>u.id===id&&u.hp>0)
const count=(a,f)=>a.filter(f).length

export function options(M,game,p){
  const view=game.view(),guard=get(view,p.guard),rear=get(view,p.rear)
  assert.ok(guard&&!guard.side&&!guard.acted&&!guard.guard&&guard.mp>0)
  assert.ok(rear&&!rear.side)
  assert.deepEqual(pos(rear),p.back)
  const ring=t=>M.distance(t,rear)===1
  const cell=vec(p.front)
  const publicMoves=M.moves(view,guard.id,false).filter(ring)
  const engineMoves=M.moves(game.s,guard.id,false).filter(ring)
  assert.deepEqual(publicMoves.map(code).sort(),engineMoves.map(code).sort())
  assert.ok(publicMoves.some(t=>code(t)===code(cell)))
  const legal=landings(M,view,guard.id,{root:true})
  const board=M.mapOf(view)
  const candidates=publicMoves.map(t=>{
    const path=legal.find(q=>code(q)===code(t))
    return {at:pos(t),cost:t.cost,wasChosen:code(t)===code(cell),known:!!path,
      plain:!!path&&!path.special&&!path.z&&(board.layers?.[0]??board).tiles[t.y][t.x]!=='w'}
  })
  if(ring(guard))candidates.push({at:pos(guard),cost:0,hold:true,wasChosen:false,known:true,plain:true})
  return {view,guard,rear,candidates}
}

export function analyze(M,record,data,evidence){
  const {seat,config}=record.job.proof.row
  const hits=evidence.trial.shots.filter(s=>s.aimed)
  const pairs=evidence.trial.pairs.filter(p=>hits.some(h=>h.turn===p.round))
  const game=open(config),groups=[]
  try{
    assert.equal(game.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),data.terrain)
    game.s.rng=game.s.rng>>>0
    for(const [i,[k,r,a]] of data.trace.entries()){
      assert.equal(game.side,k)
      assert.equal(game.s.round,r)
      const p=pairs.find(t=>t.offset===i)
      if(p){
        assert.equal(k,seat)
        assert.equal(a.id,p.guard)
        assert.deepEqual(pos(a),p.front)
        if(p.moved!==null){
          const [owner,round,m]=data.trace[p.moved]
          assert.deepEqual([owner,round,m.kind,m.id,pos(m),p.moved+1],[k,r,'move',p.rear,p.back,i])
        }
        const {view,guard,rear,candidates}=options(M,game,p)
        const shots=hits.filter(t=>t.turn===r).map(h=>{
          assert.deepEqual(h.to,p.back,'Rear changed position')
          const shooter=get(view,h.enemy)
          const axis=vec(h.from)
          const eligible=candidates.filter(c=>M.canScreen(axis,rear,{...guard,...vec(c.at)}))
          const extra=eligible.filter(c=>!c.wasChosen)
          return {attack:h.i,enemy:h.enemy,from:h.from,visible:!!shooter,
            then:pos(shooter),originExplored:!view.fog||M.explored(view,axis),
            reason:h.rearReason,chosenFaces:eligible.some(t=>t.wasChosen),
            alternatives:extra.map(c=>c.at),moves:extra.filter(c=>!c.hold).map(c=>c.at),
            plain:extra.filter(c=>!c.hold&&c.plain).map(c=>c.at),
            visibleThen:shooter?candidates.filter(c=>M.canScreen(shooter,rear,
              {...guard,...vec(c.at)})).map(c=>c.at):[]}
        })
        for(const c of candidates)c.covers=shots.filter(h=>M.canScreen(vec(h.from),rear,
          {...guard,...vec(c.at)})).map(h=>h.attack)
        const best=Math.max(...candidates.map(c=>c.covers.length))
        groups.push({id:record.job.id,mode:record.opening.mode,seat,r,i,kind:p.mode,
          moveBefore:p.moved,guard:p.guard,guardFrom:pos(guard),mp:guard.mp,
          rear:p.rear,back:p.back,chosen:p.front,held:p.held,candidates,shots,best})
      }
      const h=hits.find(t=>t.i===i)
      if(h){
        const actual=incoming(M,game.s,seat,k,a)
        assert.ok(actual)
        for(const key of ['from','to','enemy','target','guards','screened'])assert.deepEqual(actual[key],h[key])
        const group=groups.find(g=>g.r===h.turn)
        const shot=group.shots.find(t=>t.attack===i)
        shot.guardAtFire=pos(get(game.s,group.guard))
        shot.guardStayed=code(vec(group.chosen))===code(vec(shot.guardAtFire))
        if(shot.guardStayed)assert.equal(shot.chosenFaces,h.paired)
        if(i===hits.at(-1).i)break
      }
      game.act(a)
    }
    assert.equal(groups.length,pairs.length)
    assert.ok(groups.every(g=>g.shots.every(h=>h.guardAtFire)))
    return groups
  }finally{game.dispose()}
}

export function report(groups){
  const hits=groups.flatMap(g=>g.shots),missed=hits.filter(h=>h.reason==='direction')
  const actual=count(hits,h=>h.reason==='screened')
  return {positions:groups.length,shots:hits.length,actual,
    visible:count(hits,h=>h.visible),missed:missed.length,missedVisible:count(missed,h=>h.visible),
    missedAlternate:count(missed,h=>h.alternatives.length),missedMove:count(missed,h=>h.moves.length),
    missedPlain:count(missed,h=>h.plain.length),missedVisibleMove:count(missed,h=>h.moves.length&&h.visible),
    missedVisibleSameDirection:count(missed,h=>h.moves.some(t=>h.visibleThen.some(v=>v.join()===t.join()))),
    missedChosenFaced:count(missed,h=>h.chosenFaces),missedDrift:count(missed,h=>!h.guardStayed),
    bestSimultaneous:groups.reduce((n,g)=>n+g.best,0)}
}
export function auditAngles({verify:locked=false}={}){
  const dir=join(root,'training/mistvale/evolution/escort-audit',audit)
  const fixed=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  const db=source()
  const plan=read(join(dir,'plan.json'))
  assert.equal(digest(plan),audit)
  assert.equal(fixed.key,audit)
  assert.equal(fixed.hash,digest(rows))
  assert.equal(db.key,plan.source)
  assert.equal(rows.length,db.records.length)
  const M=runtime(),groups=[]
  for(const [j,row] of rows.entries()){
    if(!row.trial.shots.some(t=>t.aimed))continue
    const t=db.plan.tasks[j],record=db.records[j]
    const {data,link}=packed(file(db.dir,t))
    assert.equal(link,digest([digest([db.key,t]),data]))
    assert.deepEqual(row.evidence,{...verify(record,data),link})
    groups.push(...analyze(M,record,data,row))
  }
  const stats=report(groups)
  assert.equal(stats.shots,fixed.totals.all.trial.atRear)
  assert.equal(stats.missed,fixed.totals.all.trial.rearReasons.direction)
  const body={revision,audit,hash:fixed.hash,source:db.key,stats,groups}
  const key=digest(body),out=join(root,'training/mistvale/evolution/escort-angles',key,'stats.json.gz')
  if(!locked&&!existsSync(out))compress(out,body)
  assert.equal(digest(packed(out)),key)
  console.log(JSON.stringify({key,out,stats,groups}))
  return {key,out,body}
}
if(import.meta.main)auditAngles(parseArgs({options:{verify:{type:'boolean'}}}).values)
