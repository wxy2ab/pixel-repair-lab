// Isolate the first versus the second supply decision in 6-4.
// Rebuild all controllers and measure actual potion use in the game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {stagePath,digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'
import {dir as rescue} from './mistvale-evolution-horizon-rescue.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'

const home=join(root,'training/mistvale/evolution'),id='6-4'
const revision=version([import.meta.url,'mistvale-evolution-horizon-rescue.mjs','mistvale-evolution-horizon-games.mjs'])
export const dir=join(home,'horizon-prefix',id,revision)
function source(){
  const river=join(home,'river'),settings=read(join(river,'config.json'))
  assert.equal(digest(settings),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const {row,hash}=packed(join(stagePath(river,6),'search/4.json.gz'))
  assert.equal(hash,digest(row))
  assert.equal(hash,read(join(rescue,'plan.json')).ids.find(t=>t[0]===id)[1])
  assert.deepEqual([row.i,row.rival,row.seat],[4,'champion',2])
  const parent=read(join(rescue,'step-4-6.json')).results.find(t=>t?.id===id)
  const book=read(join(rescue,'step-5-6.json')),win=book.results.find(t=>t?.id===id)
  assert.ok(book.confirmed.includes(win.link)&&book.newWins.includes(id))
  assert.deepEqual(parent.steps,[{arm:'growth',from:1},{arm:'hire',from:19}])
  assert.deepEqual(win.steps,[...parent.steps,{arm:'reserve',from:22}])
  const load=t=>{
    const {data,link}=packed(join(rescue,'games',t.input+'.json.gz'))
    assert.equal(link,t.link)
    assert.equal(digest([t.input,data]),link)
    assert.deepEqual(terminal(data,row.seat),t.result)
    return data
  }
  return {row,champion:settings.baseline,a:load(parent),b:load(win),
    plan:{id,hash,revision,champion:digest(settings.baseline),parent:parent.link,win:win.link,steps:win.steps}}
}
function one(M,{row,champion,plan}){
  const game=open(row.config)
  try{
    const combat=game.s.rng=game.s.rng>>>0,view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),row.terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],edits=[]
    let at=-1
    const players=row.config.races.map((_,k)=>{
      const model={memory:{},weights:champion}
      if(k!==row.seat)return v=>M.v1313Turn(v,model)
      return v=>{
        if(v.round===plan.steps[at+1]?.from){
          at++
          delete model.memory.horizon
        }
        return horizonTurn(M,M.v1313Turn,v,model,{version:4,tree:{arm:plan.steps[at].arm}},e=>{
          if(e.kind!=='edit')return
          edits.push({...e,at,offset:trace.length})
          if(at===2)model.memory.horizon.arm='keep'
        })
      }
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,terrain:row.terrain,trace,edits,result,hash:traceHash(trace)}
  }finally{game.dispose()}
}
function inspect(M,row,data){
  const game=open(row.config)
  try{
    const uses=[],sales=[]
    assert.equal(game.s.rng>>>0,data.combat)
    assert.equal(traceHash(data.trace),data.hash)
    for(const [k,r,a] of data.trace){
      assert.equal(k,game.side)
      assert.equal(r,game.s.round)
      if(k===row.seat&&r>=22&&a.kind==='economy'&&a.op==='sell')sales.push([r,a.type,a.amount])
      const use=k===row.seat&&r>=22&&a.kind==='use'&&a.item==='potion'
      const unit=()=>game.view().units.find(t=>t.id===a.id)
      const before=use&&unit().hp
      game.act(a)
      if(use)uses.push([r,unit().type,before,unit().hp])
    }
    assert.equal(game.result().winner,data.result.winner)
    return {...terminal(data,row.seat),uses,sales}
  }finally{game.dispose()}
}
export function study(verify=false){
  const s=source(),{row,plan,a,b}=s
  const release=verify?()=>{}:lock(dir),M=runtime(),restore=installKnownForts(M)
  try{
    const path=join(dir,'one.json.gz'),fresh=!existsSync(path)
    if(fresh)assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
    const mid=fresh?one(M,s):packed(path).data
    const link=digest([plan,mid])
    if(!fresh)assert.equal(link,packed(path).link)
    for(const [before,after] of [[a,mid],[mid,b]]){
      assert.deepEqual(before.edits,after.edits.slice(0,-1))
      const e=after.edits.at(-1)
      assert.equal(e.action.type,'potion')
      assert.deepEqual(before.trace.slice(0,e.offset),after.trace.slice(0,e.offset))
      assert.deepEqual(before.trace[e.offset],[row.seat,e.round,e.original])
      assert.deepEqual(after.trace[e.offset],[row.seat,e.round,e.action])
    }
    const runs=[a,mid,b].map(data=>inspect(M,row,data))
    if(fresh)compress(path,{link,data:mid})
    write(dir,'summary',{plan,link,runs},verify)
    return {dir,runs}
  }finally{restore();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(study(v.verify)))
}
