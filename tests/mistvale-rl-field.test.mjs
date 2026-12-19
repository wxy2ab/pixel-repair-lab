import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {field} from '../scripts/mistvale-rl-field.mjs'

const eq=assert.deepEqual
const blocked=()=>assert.fail('private data was read')
test('the policy only gets public coordinates and visible targets',()=>{
  const u={side:0,id:1,type:'infantry',mp:5,hp:10}
  const v={phase:'playing',side:0,units:[u,{side:1,id:2,hp:10}],
    get rng(){return blocked()},config:{get seed(){return blocked()}}}
  const cell=x=>({x,y:5,get path(){return blocked()},get cost(){return blocked()}})
  const M={moves:(s,id,avoid)=>{
    assert.equal(s,v)
    eq([id,avoid],[1,false])
    return [cell(3),cell(1)]
  },targets:()=>[2,77],distance:()=>2,stats:()=>({attacks:[{reach:1},{reach:2},{reach:3}]}),
    abilities:()=>['blast','blast'],skillTargets:()=>[2,77],promotable:()=>false}
  eq(field(M,v),[
    {kind:'move',id:1,x:1,y:5,z:0},{kind:'move',id:1,x:3,y:5,z:0},
    {kind:'attack',id:1,target:2,attack:1},{kind:'attack',id:1,target:2,attack:2},
    {kind:'skill',id:1,skill:'blast',target:2}
  ])
  u.acted=true
  eq(field(M,v),[])
  v.phase='lost'
  eq(field({},v),[])
})

// The fixtures are SEARCH controls only. Use a prefix of one existing
// midgame and undo every single trial before trying another candidate.
const archive=new URL('../training/mistvale/evolution/inlet/lance-control/',import.meta.url)
test('every field command executes on a fog opening and a rotated SEARCH midgame',
  {skip:existsSync(archive)?false:'SEARCH archive absent'},async t=>{
    const {runtime}=await import('../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs')
    const {source,control}=await import('../scripts/mistvale-evolution-inlet-lance-control.mjs')
    const {open}=await import('../scripts/mistvale-v138-ffa.mjs')
    const {M,mask,close}=runtime()
    const kinds=new Set()
    const driver=mask.wrap(()=>({next(v){
      const a=field(M,v)
      const key=x=>JSON.stringify(x)
      const commands=new Set(a.map(key))
      eq(commands.size,a.length)
      const includes=x=>assert.ok(commands.has(key(x)),key(x))
      for(const u of v.units.filter(u=>!u.side)){
        const {id}=u
        for(const {x,y,z} of M.moves(v,id))includes({kind:'move',id,x,y,z})
        for(const enemy of v.units.filter(t=>t.side)){
          const target=enemy.id
          for(const attack of M.stats(u).attacks.keys()){
            if(M.preview(v,id,target,attack))includes({kind:'attack',id,target,attack})
          }
        }
        for(const skill of M.abilities(u)){
          for(const target of M.skillTargets(v,id,skill))includes({kind:'skill',id,skill,target})
        }
      }
      return a
    }}))
    try{
      for(const [j,offset] of [[48,0],[61,637]]){
        const src=source(j),g=open(src.m.config)
        try{
          if(offset){
            const {trace}=control(src).data
            for(let i=0;i<offset;i++)g.act(trace[i][2])
            eq([g.side,g.s.round],[2,18])
          }
          const v=g.view()
          v.config.seed=0
          const before=structuredClone(v),point=g.snapshot()
          const actions=driver(v).next(v)
          eq(v,before)
          eq(g.snapshot(),point)
          const counts={}
          if(!offset)assert.ok(actions.some(a=>a.kind==='move'&&!M.explored(v,a)))
          else{
            assert.ok(actions.some(a=>a.kind==='attack'))
            for(const branch of [1,2]){
              assert.ok(actions.some(a=>a.kind==='promote'&&a.id===63&&a.branch===branch))
            }
            assert.ok(actions.some(a=>a.kind==='talent'&&a.id===63))
          }
          for(const a of actions){
            kinds.add(a.kind)
            counts[a.kind]=(counts[a.kind]??0)+1
            assert.ok(v.units.some(u=>!u.side&&u.id===a.id))
            assert.ok(g.act(a),JSON.stringify(a))
            g.restore(point)
          }
          eq(g.snapshot(),point)
          t.diagnostic(JSON.stringify({j,offset,n:actions.length,counts}))
        }finally{g.dispose()}
      }
      eq(kinds,new Set(['move','skill','attack','order','levelHero','promote','talent','learn','bond']))
    }finally{close()}
  })
