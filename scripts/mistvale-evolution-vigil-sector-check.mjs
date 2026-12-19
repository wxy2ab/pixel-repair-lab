// Post-diagnostic comparison on the very same three training streams.
// Not a fresh sample. Reuse the exact unchanged controls and angle traces.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {compileFunction} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {initial} from './mistvale-evolution-duty-tandem-check.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {inspect} from './mistvale-evolution-vigil-angle-check.mjs'
import {trials} from './mistvale-evolution-vigil-sector-games.mjs'
import {sector} from './mistvale-evolution-vigil-sector.mjs'

const bind=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
const revision=version([import.meta.url,'mistvale-evolution-vigil-angle-check.mjs'])
function run(M,proof,stream,origin){
  const create=config=>{
    const g=open(config)
    try{
      assert.deepEqual(initial(g.s),origin)
      g.s.rng=offsetCombat(origin.combat,stream)
      assert.deepEqual(initial(g.s),{...origin,combat:g.s.rng})
      return g
    }catch(e){g.dispose();throw e}
  }
  const playMatch=bind(create,play,digest,assert,adaptiveDriver,traceHash)
  return playMatch(M,proof,c=>sector(M,{...c,fallback:v=>c.fallback(v,()=>0)}))
}
function evidence(M,proof,data,angle){
  const {config,seat}=proof.row
  const g=open(config),seen=new Set()
  const point=u=>({id:u.id,x:u.x,y:u.y,z:u.z??0})
  const diff=data.trace.findIndex((t,i)=>!isDeepStrictEqual(t,angle.trace[i]))
  const change=diff<0?null:{offset:diff,before:angle.trace[diff],after:data.trace[diff]}
  const attacks=[]
  try{
    g.s.rng=data.combat
    const lord=g.s.units.find(t=>t.side===seat&&t.type==='leader').id
    for(const [k,r,a] of data.trace){
      assert.equal(k,g.side)
      assert.equal(r,g.s.round)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      const units=g.s.units
      const hit=k!==seat&&a.kind==='attack'&&a.target===lord
      const target=hit&&units.find(t=>t.id===lord)
      if(hit){
        const actor=units.find(t=>t.id===a.id)
        const nearby=units.filter(u=>u.side===target.side&&M.distance(u,target)===1)
        attacks.push({round:r,actor:point(actor),target:point(target),before:target.hp,
          allies:nearby.map(point),screens:nearby.filter(u=>M.canScreen(actor,target,u)).map(point),
          tactics:M.preview(g.s,a.id,lord,a.attack).attacker.tactics})
      }
      g.act(a)
      if(hit)attacks.at(-1).after=target.hp
    }
    assert.deepEqual(g.result(),data.result)
    return {change,attacks}
  }finally{g.dispose()}
}
export function review({verify=false,repeat=false}={}){
  const source=inspect({verify:true})
  const db=trials.setup('hard','vigil-sector')
  const job=db.jobs.find(t=>t.id==='4-24'),{proof}=job
  const g=open(proof.row.config)
  let origin
  try{origin=initial(g.s)}finally{g.dispose()}
  assert.equal(origin.combat,job.base.combat)
  const plan={revision,book:db.key,proof:digest(proof),origin,source:source.summary,streams:[1,2,3]}
  const key=digest(plan),dir=join(trials.dir,'sensitivity',job.id,key)
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,locked)
    const rows=source.rows.map(({stream,results})=>{
      const old=arm=>{
        const {data,link}=packed(join(source.dir,'games',stream+'-'+arm+'.json.gz'))
        assert.equal(link,results[arm].link)
        return data
      }
      const base=old('base'),angle=old('angle')
      const file=join(dir,'games',stream+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!locked)
        const data=run(M,proof,stream,origin)
        compress(file,{data,link:digest([key,stream,data])})
      }
      const {data,link}=packed(file)
      assert.equal(link,digest([key,stream,data]))
      assert.equal(data.combat,offsetCombat(origin.combat,stream))
      const result=check({base,proof},data)
      if(repeat&&result.win)assert.equal(link,digest([key,stream,run(M,proof,stream,origin)]))
      return {stream,link,result,...evidence(M,proof,data,angle)}
    })
    const summary={key,hash:digest(rows),wins:rows.filter(t=>t.result.win).map(t=>t.stream)}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(dir)
    console.log(JSON.stringify(summary))
    return {rows,summary,dir}
  }finally{restore()}
}
if(import.meta.main)review(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
