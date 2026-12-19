// Referee comparison of the same turn on a parent and its winning child.
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,inspect} from './mistvale-evolution-circuit-flank.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import assert from 'node:assert/strict'

const revision=version([import.meta.url,'mistvale-evolution-circuit-flank.mjs','mistvale-v138-ffa.mjs',
  'mistvale-evolution-known-forts.mjs','mistvale-evolution-runtime.mjs'])
export function compare(verify=false){
  const db=setup(),summary=read(join(db.dir,'summary.json'))
  const stat=db.all.map(inspect)
  assert.equal(summary.hash,digest(stat))
  const task=db.all.find((_,i)=>stat[i].actual.result.win)
  const {job,spec,file}=task,{seat,config}=job.proof.row
  const source=load('d3a10513ae047c0aa5ae6d9ab16c5bf71f5344b376ac608e60a732ef6554c1ff')
  const before=source.attempts.find(t=>t.link===spec.parent)
  const newer=packed(file),older=packed(join(root,before.file)).results[before.index]
  assert.equal(digest([before.key,older.data,older.log]),spec.parent)
  const counted=newer.log.filter(t=>t.action.kind==='attack')
  const actors=[...new Set(counted.map(t=>t.action.id))]
  const {target,point}=newer.log[0]
  const release=newer.log.find(t=>t.go).round
  const M=runtime(),undo=installKnownForts(M)
  function replay({data,link},child){
    const g=open(config),seen=new Set(),remnant=new Map(),frames=[],attacks=[]
    try{
      assert.equal(data.combat,g.s.rng>>>0)
      assert.equal(digest(data.trace.slice(0,spec.prefix.n)),spec.prefix.hash)
      for(const [j,[k,r,a]] of data.trace.entries()){
        assert.equal(k,g.side);assert.equal(g.s.round,r)
        if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
        if(remnant.get(k)!==r&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
          g.remnantTurns[k]++;remnant.set(k,r)
        }
        if(k===seat&&r>=spec.from&&frames.at(-1)?.round!==r){
          const v=M.v4Visible(g.view()),foe=v.units.find(u=>u.id===target&&(!v.fog||M.explored(v,u)))
          const own=v.units.filter(u=>!u.side&&u.hp)
          const crew=child?newer.log.filter(t=>t.round===r-1).at(-1)?.crew:null
          const gathered=crew?own.filter(u=>crew.includes(u.id)&&M.distance(point,u)<=4).length:null
          frames.push({round:r,offset:j,targetHp:foe?.hp??null,crew:crew?.length??null,gathered,
            actors:own.filter(u=>actors.includes(u.id)).map(({id,type,x,y,hp})=>({id,type,x,y,hp}))})
        }
        g.act(a)
        if(k===seat&&r>=spec.from&&a.kind==='attack'&&a.target===target)
          attacks.push({round:r,id:a.id,hp:g.s.units.find(t=>t.id===target)?.hp??0})
      }
      assert.deepEqual(g.result(),data.result)
      return {link,frames,attacks,result:data.result}
    }finally{g.dispose()}
  }
  try{
    const parent=replay(older,false),child=replay(newer,true)
    assert.deepEqual(parent.frames[0],child.frames[0])
    const proof={revision,source:digest(summary),id:job.id,arm:spec.arm,seat,actors,point,target,
      release,from:spec.from,prefix:spec.prefix,parent,child}
    const dir=join(db.dir,'review',revision)
    write(dir,'comparison',proof,verify||existsSync(join(dir,'comparison.json')))
    console.log(JSON.stringify({dir,release,attacks:child.attacks,sha:digest(proof)}))
  }finally{undo()}
}
if(import.meta.main)compare(process.argv.includes('--verify'))
