// Sensitivity of the *strategic* observation, isolated from the tactical
// driver. Hold the previous turns fixed and compare two legal destinations
// for the very same unit in the first turn with a strategy ballot.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'

const folder=join(root,'training/mistvale/evolution/board')
function observe(M,v,history){
  const memory={seat:v.seat,chapter:v.chapter,round:v.round-1,until:0,name:'base',hot:false,
    history:structuredClone(history)}
  let x,choice
  M.v138Turn(v,{...M.v138Model,memory,decision:t=>{x=t.x;choice=t.choice}})
  assert.ok(x&&choice)
  const w=M.v138Weights
  const scores=Object.fromEntries(M.v138Options(x).map(name=>[name,name==='reserve'?0:
    w.trees[name]?M.v138Value(x,w.trees[name])+(w.bias?.[name]??0):null]))
  return {x,scores,choice,rules:M.evolutionContext(v)}
}
export function auditOne(M,record){
  const {proof:{row},base}=record,{seat}=row
  const game=open(row.config),history=[]
  const view=()=>{const v=game.view();v.config.seed=0;return v}
  try{
    game.s.rng=game.s.rng>>>0
    assert.equal(base.combat,game.s.rng)
    let turn=0
    for(const [offset,[actor,round,original]] of base.trace.entries()){
      if(actor===seat&&round>turn){
        turn=round
        const v=view()
        if(!v.units.some(u=>!u.side&&u.type==='leader'))return null
        if(turn===5){
          const s=M.v4Visible(v),pairs=[]
          for(const u of s.units){
            if(u.side||u.guard||u.acted||!u.mp||u.type==='leader')continue
            const safe=p=>(!s.fog||M.explored(s,p))&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
            const cells=M.moves(v,u.id,false).filter(p=>safe(p)&&p.path.every(safe))
            const rated=cells.map(p=>({p,d:M.terrainInfo(s,p.x,p.y,u,p.z??0).defense}))
            for(const a of rated)for(const b of rated){
              if(a.d>=b.d||a.p.cost!==b.p.cost||M.distance(a.p,b.p)!==1)continue
              pairs.push({u,a,b,gap:b.d-a.d})
            }
          }
          if(!pairs.length)return null
          // Select by terrain contrast only, never by agreement of the
          // two model outputs. One pair per map.
          const {u,a,b}=pairs.sort((l,r)=>r.gap-l.gap)[0]
          const checkpoint=game.snapshot()
          function apply({p,d}){
            game.restore(checkpoint)
            const action={kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0}
            game.act(action)
            const v=view(),s=M.v4Visible(v)
            const actor=s.units.find(t=>t.id===u.id)
            assert.ok(actor&&M.distance(actor,action)===0)
            const layer=M.mapOf(s).layers?.[p.z??0]??M.mapOf(s)
            const terrain=layer.tiles[p.y][p.x]
            const evade=M.evasion(s,actor)
            return {action,terrain,defense:d,remaining:actor.mp,evade,...observe(M,v,history)}
          }
          const low=apply(a),high=apply(b)
          assert.equal(low.remaining,high.remaining)
          const changed=Object.keys(low.x).filter(k=>low.x[k]!==high.x[k])
          return {i:row.i,seat,round,offset,players:s.gold.length,fog:!!s.fog,unit:u.type,cost:a.p.cost,
            low,high,changed,evadeChanged:low.evade!==high.evade,
            scoresChanged:digest(low.scores)!==digest(high.scores),choiceChanged:low.choice!==high.choice}
        }
        history.push(M.v136Frame(v))
      }
      game.act(original)
    }
    return null
  }finally{game.dispose()}
}

export function audit({verify=false,count=32}={}){
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=128)
  const M=runtime(),db=source('7'),restore=installKnownForts(M)
  try{
    const pairs=[],skipped=[]
    for(const t of db.tasks.slice(0,count)){
      const row=auditOne(M,db.load(t))
      if(row)pairs.push(row)
      else skipped.push(t.i)
    }
    const changed=pairs.filter(r=>r.evadeChanged)
    const total={maps:count,pairs:pairs.length,evadeChanged:changed.length,
      sameFeatures:changed.filter(r=>!r.changed.length).length,
      sameScores:changed.filter(r=>!r.scoresChanged).length,
      sameChoice:changed.filter(r=>!r.choiceChanged).length,
      sameRules:changed.filter(r=>digest(r.high.rules)===digest(r.low.rules)).length}
    const result={source:db.key,revision:version([import.meta.url]),total,skipped,pairs}
    write(folder,'adjacent-'+count,result,verify)
    return result
  }finally{restore()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  const result=audit({...v,count:Number(v.count??32)})
  console.log(JSON.stringify(result.total))
}
