// Test a predicted approach before a unit has been assigned a strike.
// Compare the same frontliner occupying the pass and standing beside it.
// Both branches make one move and replan. Forecasts never read later orders.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {scan,source} from './mistvale-evolution-fork-source.mjs'
import {rollout,validate,terminal} from './mistvale-evolution-fork-play.mjs'

const revision=version([import.meta.url,'mistvale-evolution-fork-source.mjs','mistvale-evolution-fork-play.mjs'])
const dir=join(root,'training/mistvale/evolution/board/pass',revision)
export function passage(M,live){
  const s=M.v4Visible(live),d=M.distance
  const chief=s.units.find(u=>!u.side&&u.type==='leader')
  if(!chief||s.round+2>=M.mapOf(s).limit)return
  const ready=s.units.filter(u=>!u.side&&u!==chief&&!u.guard&&!u.acted&&u.mp>0&&u.hp>0&&
    ['line','armor'].includes(M.formation(u)))
  if(!ready.length)return
  const field=M.v132Field(s,{maxFoes:5,maxSteps:8})
  const steps=field.routes.flatMap(r=>r.steps.filter(t=>t.choke>0).map(t=>({...t,foe:r.foe.id,goal:r.goal.id})))
  if(!steps.length)return
  const before=field.score()
  let best
  for(const u of ready){
    if(!steps.some(t=>d(t,u)<=u.mp))continue
    const safe=p=>(!s.fog||M.explored(s,p))&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
    const moves=M.moves(live,u.id,false).filter(p=>safe(p)&&p.path.every(safe))
    const memo=new Map()
    function assess(p){
      if(!memo.has(p)){
        const a={kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0}
        const terrain=M.atLayer(s,a.z).tiles[a.y][a.x]
        const defence=M.terrainInfo(s,p.x,p.y,u,a.z).defense
        const affinity=M.groundPower(u,terrain)
        memo.set(p,{a,cost:p.cost,terrain,defence,affinity,field:field.score([a])})
      }
      return memo.get(p)
    }
    for(const step of steps){
      const p=moves.find(h=>d(h,step)===0)
      if(!p)continue
      const hold=assess(p)
      if(hold.field.denial<=before.denial||hold.affinity<0)continue
      // Prefer a comparable movement budget, then the strongest adjacent
      // alternative that does not occupy another predicted choke.
      const adjacent=moves.filter(h=>d(p,h)===1&&!steps.some(t=>!d(h,t)))
      const diff=Math.min(...adjacent.map(h=>Math.abs(h.cost-p.cost)))
      if(diff>2)continue
      const side=adjacent.filter(h=>Math.abs(h.cost-p.cost)===diff).map(assess)
        .sort((a,b)=>b.field.value-a.field.value)[0]
      const score=hold.field.value-before.value+step.choke*step.weight*5+
        (hold.defence-side.defence)*.06+(hold.affinity-side.affinity)*.1
      if(score<=0||best&&score<=best.score)continue
      best={score,unit:u.type,step,before,hold,side,options:{side:[side.a],hold:[hold.a]}}
    }
  }
  return best
}

export function plan(M,record){
  let best
  scan(record,({offset,round,action:original,view})=>{
    if(round<5)return
    const p=passage(M,view)
    if(!p||best&&best.score>=p.score)return
    best={...p,round,offset,original,context:{gold:view.gold[0]}}
  },['turn'])
  return best??null
}

function run(M,db,task,verify){
  const record=db.load(task),{base}=record
  const point=plan(M,record)
  const row={task,original:terminal(base,task.seat),point}
  if(point){
    const restore=installKnownForts(M)
    try{
      for(const arm of ['side','hold']){
        const id=digest([revision,db.key,base.hash,point,arm])
        const file=join(dir,id+'.json.gz')
        if(verify)assert.ok(existsSync(file))
        if(!existsSync(file)){
          const data=rollout(M,record,point,arm)
          compress(file,{id,data,hash:digest(data)})
        }
        const saved=packed(file)
        assert.equal(saved.id,id)
        assert.equal(saved.hash,digest(saved.data))
        if(verify)assert.equal(saved.hash,digest(rollout(M,record,point,arm)))
        row[arm]={id,...validate(base,task.seat,point,arm,saved.data)}
        assert.ok(row[arm].complete)
      }
    }finally{restore()}
  }
  write(dir,'7-'+task.i,{revision,source:db.key,...row},verify)
  return row
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{ids:{type:'string'},verify:{type:'boolean'}}})
  const ids=(v.ids??'4').split(',').map(Number),M=runtime(),db=source()
  assert.ok(new Set(ids).size===ids.length&&ids.every(i=>db.tasks[i]?.i===i))
  const rows=ids.map(i=>{
    const row=run(M,db,db.tasks[i],v.verify)
    console.log(JSON.stringify({i,round:row.point?.round,side:row.side?.win,hold:row.hold?.win}))
    return row
  })
  const paired=rows.filter(r=>r.point)
  const total={maps:ids.length,paired:paired.length,
    ...Object.fromEntries(['original','side','hold'].map(k=>[k,paired.filter(r=>r[k].win).length]))}
  write(dir,'batch-'+digest(ids),{revision,source:db.key,ids,total,rows},v.verify)
  console.log(JSON.stringify(total))
}
