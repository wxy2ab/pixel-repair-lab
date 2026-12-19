// Retrospective accounting only. No player, critic or action selector runs.
// One exposure = (seat, round, enemy seat, actor, target) before that enemy's
// first command. Multiple legal attack indices count once. Each real attack
// is recorded separately so moved or repeated fire is never a denominator.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {owner} from './mistvale-evolution-frontier-autopsy.mjs'
import {folder,prepare} from './mistvale-evolution-frontier-arena.mjs'
import {load} from './mistvale-evolution-frontier-arena-control.mjs'
import {screening} from './mistvale-evolution-frontier-screen.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['frontier-autopsy','frontier-arena',
  'frontier-diagnosis','frontier-screen','frontier-arena-control','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const home=join(root,'training/mistvale/evolution')
const source='555c4a1a0825b9bc801a8e835470758fc5760367ad00394f7baa33a43b893ce1'
const pair=(a,b)=>a+'/'+b
const xy=u=>[u.x,u.y,u.z??0]

export function opportunities(M,s,observer,active,players,moves=new Map()){
  const members=seat=>s.units.filter(t=>t.hp>0&&owner(t,active,players)===seat)
  const exposed=members(observer),rows=[]
  for(const u of members(active)){
    const r=M.stats(u)
    if(r.reach<2)continue
    for(const t of exposed){
      const d=M.distance(u,t)
      if(d<2||d>r.reach)continue
      const indices=[]
      for(const [index,w] of r.attacks.entries()){
        if(w.magic||w.reach<d)continue
        const odds=M.preview(s,u.id,t.id,index)
        if(!odds||odds.attacker.magic||odds.distance<2)continue
        const guards=s.units.filter(g=>M.canScreen(u,t,g))
        assert.equal(odds.attacker.tactics.some(k=>k.label.en==='Screen'),guards.length>0)
        indices.push(index)
      }
      if(!indices.length)continue
      const hit=screening(M,s,{id:u.id,target:t.id,attack:indices[0]},moves)
      assert.ok(hit.physical)
      rows.push({...hit,indices,from:xy(u),to:xy(t),moved:moves.has(t.id),shots:[],stationary:[]})
    }
  }
  return rows
}

// Can also be attached to an existing command replay. Invoke before act(),
// including pre-window commands, so the last own movements stay available.
export function observer(M,seat,players,start){
  const windows=[],moves=new Map(),visited=new Set(),moved=new Set()
  let current=null,list=new Map(),prior=null,incoming=0,skills=0
  function before(s,k,r,a,offset){
    if(k===seat){
      if(prior!==r){moves.clear();prior=r}
      if(a.kind==='move')moves.set(a.id,offset)
      return
    }
    if(r<start||r>=start+3)return
    const key=r+'/'+k
    if(!visited.has(key)){
      visited.add(key)
      moved.clear()
      const options=opportunities(M,s,seat,k,players,moves)
      list=new Map(options.map(t=>[pair(t.actor,t.target),t]))
      assert.equal(list.size,options.length)
      current={round:r,side:k,offset,options,actual:[]}
      windows.push(current)
    }
    assert.equal(current.side,k)
    assert.equal(current.round,r)
    if(a.kind==='move')moved.add(a.id)
    if(!(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'))return
    if(owner(s.units.find(t=>t.id===a.target),k,players)!==seat)return
    incoming++
    if(a.kind==='skill'){skills++;return}
    const hit=screening(M,s,a,moves)
    if(!hit.physical)return
    const option=list.get(pair(a.id,a.target))
    const stationary=!!option&&!moved.has(a.id)
    if(option){
      option.shots.push(offset)
      if(stationary)option.stationary.push(offset)
    }
    current.actual.push({...hit,offset,offered:!!option,stationary,moved:moved.has(a.id)})
  }
  return {before,finish:()=>({windows,incoming,skills})}
}

function audit(M,proof,data,measure){
  const {config,seat}=proof.row,g=open(config),{s}=g,seen=new Set()
  const start=measure.first.round,meter=observer(M,seat,config.races.length,start)
  try{
    for(const [offset,[k,round,a]] of data.trace.entries()){
      if(round>=start+3)break
      assert.equal(g.side,k)
      assert.equal(s.round,round)
      if(!seen.has(k)){
        const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)
      }
      meter.before(s,k,round,a,offset)
      g.act(a)
    }
    const result=meter.finish()
    assert.equal(result.incoming,measure.early.incoming)
    return result
  }finally{g.dispose()}
}
const count=(list,f)=>list.filter(f).length
export function summarize(rows){
  const n=rows.length
  const describe=k=>{
    const series=rows.map(t=>t[k]),windows=series.flatMap(t=>t.windows)
    const options=windows.flatMap(t=>t.options),actual=windows.flatMap(t=>t.actual)
    const rate=items=>({offered:items.length,used:count(items,t=>t.stationary.length),
      any:count(items,t=>t.shots.length),movedVictim:count(items,t=>t.moved)})
    const split=f=>{
      const a=options.filter(f),b=actual.filter(f)
      return {all:rate(a),clear:rate(a.filter(t=>!t.covered)),screen:rate(a.filter(t=>t.covered)),
        after:rate(a.filter(t=>t.after)),actual:b.length,actualScreen:count(b,t=>t.covered),
        actualAfter:count(b,t=>t.after),unavailable:count(b,t=>!t.offered),
        moved:count(b,t=>t.moved),stationary:count(b,t=>t.stationary)}
    }
    const choices=windows.flatMap(w=>[...Map.groupBy(w.options,t=>t.actor).values()])
    const mixed=choices.filter(a=>a.some(t=>t.covered)&&a.some(t=>!t.covered)).flat()
    return {windows:windows.length,nonempty:count(windows,w=>w.options.length),
      actors:choices.length,incoming:series.reduce((x,t)=>x+t.incoming,0),
      physical:split(()=>true),ranged:split(t=>t.ranged),other:split(t=>!t.ranged),
      mixed:{clear:rate(mixed.filter(t=>!t.covered)),screen:rate(mixed.filter(t=>t.covered))}}
  }
  return {n,base:describe('base'),alt:describe('alt')}
}

export function report({verify=false,flips=false}={}){
  const input=join(home,'frontier-diagnosis',source)
  const info=read(join(input,'summary.json')),map=read(join(input,'rows.json'))
  assert.equal(digest(info),source)
  assert.equal(digest(map),info.hash)
  const results=read(join(folder,'rows.json'))
  assert.equal(digest(results),info.source)
  const db=prepare(),M=runtime(),undo=installKnownForts(M),rows=[]
  const key=digest([revision,source]),dir=join(home,'frontier-opportunity',key)
  const lookup=new Map(map.map(r=>[r.id,r]))
  const select=group=>['gained','lost'].includes(group)
  console.log(JSON.stringify({dir,flips}))
  try{
    for(const [j,t] of db.jobs.entries()){
      if(!t.applied)continue
      const id=results[j].i+'/'+results[j].seat,r=lookup.get(id)
      assert.ok(r)
      if(flips&&!select(r.group))continue
      const env=db.envs.find(e=>e.index===t.index)
      const {proof,data:base,row}=load(env,env.jobs[t.j]),{data,link}=packed(t.file)
      assert.equal(results[j].base,row.link)
      assert.equal(results[j].trace,link)
      assert.equal(link,digest([t.key,proof,data]))
      const path=join(dir,'seats'),name=id.replace('/','-'),file=join(path,name+'.json')
      const subject=digest([key,r,row.link,link])
      if(!existsSync(file)){
        assert.ok(!verify)
        const trial={id,group:r.group,base:audit(M,proof,base,r.base),alt:audit(M,proof,data,r.alt)}
        write(path,name,{subject,hash:digest([subject,trial]),trial})
      }
      const receipt=read(file)
      assert.equal(receipt.subject,subject)
      assert.equal(receipt.hash,digest([subject,receipt.trial]))
      rows.push(receipt.trial)
    }
    const expected=map.filter(r=>!flips||select(r.group))
    assert.deepEqual(rows.map(t=>t.id),expected.map(t=>t.id))
    const groups={all:summarize(rows),...Object.fromEntries([...Map.groupBy(rows,t=>t.group)].map(([k,a])=>[k,summarize(a)]))}
    const summary={revision,source,key,flips,hash:digest(rows),groups}
    write(dir,flips?'flips':'summary',summary,verify)
    console.log(JSON.stringify({n:rows.length,base:groups.all.base.physical,alt:groups.all.alt.physical}))
    return {dir,summary,rows}
  }finally{undo()}
}
if(import.meta.main)report({verify:process.argv.includes('--verify'),flips:process.argv.includes('--flips')})
