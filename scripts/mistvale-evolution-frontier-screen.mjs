// Read only the actual battle preview at command time. Whole FFA board is
// visible to retrospective accounting, never to a policy or proposal.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {owner} from './mistvale-evolution-frontier-autopsy.mjs'
import {folder,prepare} from './mistvale-evolution-frontier-arena.mjs'
import {load} from './mistvale-evolution-frontier-arena-control.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['frontier-autopsy',
  'frontier-arena','frontier-diagnosis'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const home=join(root,'training/mistvale/evolution')
const source='555c4a1a0825b9bc801a8e835470758fc5760367ad00394f7baa33a43b893ce1'
export function screening(M,s,a,moves){
  const actor=s.units.find(t=>t.id===a.id),victim=s.units.find(t=>t.id===a.target)
  const odds=M.preview(s,a.id,a.target,a.attack)
  assert.ok(odds)
  const physical=odds.distance>=2&&!odds.attacker.magic
  const guards=physical?s.units.filter(t=>M.canScreen(actor,victim,t)):[]
  const covered=odds.attacker.tactics.some(t=>t.label.en==='Screen')
  assert.equal(covered,guards.length>0)
  const after=guards.some(t=>moves.has(victim.id)&&moves.get(t.id)>moves.get(victim.id))
  const ranged=M.stats(victim).reach>=3
  return {physical,covered,after,ranged,guard:guards.map(t=>t.id),target:victim.id,actor:actor.id,
    lord:victim.type==='leader',type:victim.type}
}
function inspect(M,proof,data,measure){
  const {config,seat}=proof.row,g=open(config),{s}=g,seen=new Set(),moves=new Map()
  let incoming=0,skills=0
  const shots=[]
  try{
    const start=measure.first.round
    for(const [offset,[k,round,a]] of data.trace.entries()){
      if(round>=start+3)break
      assert.equal(g.side,k)
      assert.equal(s.round,round)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat){
        if(a.kind==='move')moves.set(a.id,offset)
      }else if(round>=start&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const target=s.units.find(t=>t.id===a.target)
        if(owner(target,k,config.races.length)===seat){
          incoming++
          if(a.kind==='skill')skills++
          else shots.push({round,offset,...screening(M,s,a,moves)})
        }
      }
      g.act(a)
      if(k!==seat&&g.side===seat)moves.clear()
    }
    assert.equal(measure.early.incoming,incoming)
    return {shots,skills}
  }finally{g.dispose()}
}
export function report(verify=false){
  const input=join(home,'frontier-diagnosis',source)
  const info=read(join(input,'summary.json')),map=read(join(input,'rows.json'))
  assert.equal(digest(info),source)
  assert.equal(digest(map),info.hash)
  const results=read(join(folder,'rows.json'))
  assert.equal(digest(results),info.source)
  const db=prepare(),M=runtime(),undo=installKnownForts(M),rows=[]
  try{
    for(const [j,t] of db.jobs.entries()){
      if(!t.applied)continue
      const env=db.envs.find(e=>e.index===t.index)
      const {proof,data:base,row}=load(env,env.jobs[t.j]),{data,link}=packed(t.file)
      assert.equal(results[j].base,row.link)
      assert.equal(results[j].trace,link)
      assert.equal(link,digest([t.key,proof,data]))
      const r=map[rows.length]
      assert.equal(r.id,results[j].i+'/'+results[j].seat)
      rows.push({id:r.id,group:r.group,base:inspect(M,proof,base,r.base),alt:inspect(M,proof,data,r.alt)})
    }
    const stats=list=>Object.fromEntries(['base','alt'].map(k=>{
      const shots=list.flatMap(t=>t[k].shots),n=f=>shots.filter(f).length
      return [k,{incoming:shots.length,skills:list.reduce((s,t)=>s+t[k].skills,0),
        physical:n(t=>t.physical),covered:n(t=>t.covered),after:n(t=>t.after),
        ranged:n(t=>t.ranged&&t.physical),protectedRanged:n(t=>t.ranged&&t.covered),
        lord:n(t=>t.lord),coveredLord:n(t=>t.lord&&t.covered)}]
    }))
    const groups={all:stats(rows),...Object.fromEntries([...Map.groupBy(rows,t=>t.group)].map(([k,a])=>[k,stats(a)]))}
    const summary={revision,source,hash:digest(rows),groups}
    const key=digest(summary),dir=join(home,'frontier-screen',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({dir,overall:groups.all}))
  }finally{undo()}
}
if(import.meta.main)report(process.argv.includes('--verify'))
