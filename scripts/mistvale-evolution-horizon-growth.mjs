// Same map, opponents and initial conditions. Truncate the growth
// program after each accepted offer. Pair combat streams from turn one.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'
import {dir as rescue} from './mistvale-evolution-horizon-rescue.mjs'
import {adjacent,summarize} from './mistvale-evolution-horizon-prefix.mjs'

const revision=version([import.meta.url,'mistvale-evolution-horizon-prefix.mjs',
  'mistvale-evolution-horizon-games.mjs'])
const home=join(root,'training/mistvale/evolution')
export function directory(id){
  assert.ok(id==='6-34'||id==='8-86')
  return join(home,'horizon-prefix',id,revision)
}
export const dir=directory('6-34')
function source(id){
  const [stage,index]=id.split('-').map(Number)
  const river=join(home,'river'),settings=read(join(river,'config.json'))
  assert.equal(digest(settings),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const {hash:origin,row}=packed(join(stagePath(river,stage),'search',index+'.json.gz'))
  assert.equal(origin,digest(row))
  assert.equal(origin,read(join(rescue,'plan.json')).ids.find(p=>p[0]===id)[1])
  assert.deepEqual([row.rival,row.i,row.root.win],['v1310',index,false])
  assert.equal(row.root.hash,traceHash(row.trace))
  const group=id==='6-34'?6:10
  const book=read(join(rescue,'step-3-'+group+'.json')),entry=book.results.find(t=>t?.id===id)
  assert.deepEqual(entry.steps,[{arm:'growth',from:1}])
  assert.equal(entry.input,digest([book.key,id,origin,row.root.hash,entry.steps]))
  assert.ok(book.newWins.includes(id)&&book.confirmed.includes(entry.link))
  return {row,entry,weights:settings.baseline,plan:{id,revision,origin,entry:entry.link,settings:digest(settings)}}
}
function playOne(M,{row,weights},cap,stream){
  const {seat,config,terrain}=row
  const game=open(config)
  try{
    const combat=game.s.rng=(game.s.rng+Math.imul(stream,0x9e3779b9))>>>0,view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],edits=[]
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1310Turn(v,{...M.v1310Model,memory})
      const model={memory,weights}
      return v=>horizonTurn(M,M.v1313Turn,v,model,{version:4,tree:{arm:cap?'growth':'keep'}},e=>{
        if(e.kind!=='edit')return
        edits.push({...e,at:0,offset:trace.length})
        if(edits.length===cap)memory.horizon.arm='keep'
      })
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {cut:{terrain,combat},terrain,combat,trace,edits,result,hash:traceHash(trace)}
  }finally{game.dispose()}
}
export async function study(verify=false,id='6-34'){
  const dir=directory(id)
  const input=source(id),{row,entry,plan}=input
  const release=verify?()=>{}:lock(dir),M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,verify)
    const pairs=[]
    for(let stream=0;stream<=8;stream++){
      let previous
      const runs=[]
      for(let cap=0;cap<=3;cap++){
        const file=join(dir,stream+'-'+cap+'.json.gz'),fresh=!existsSync(file)
        if(fresh)assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
        const data=fresh?playOne(M,input,cap,stream):packed(file).data
        const link=digest([plan,stream,cap,data])
        if(!fresh)assert.equal(packed(file).link,link)
        assert.equal(data.hash,traceHash(data.trace))
        assert.equal(data.terrain,row.terrain)
        assert.ok(data.edits.length<=cap)
        const duplicate=!!previous&&!adjacent(previous,data,row.seat)
        const stats=terminal(data,row.seat)
        if(!stream){
          if(!cap)assert.deepEqual(row.trace,data.trace)
          assert.deepEqual(data.edits,entry.edits.slice(0,cap))
          if(cap===3)assert.deepEqual(stats,entry.result)
        }else assert.equal(data.combat,(pairs[0].combat+Math.imul(stream,0x9e3779b9))>>>0)
        if(fresh)compress(file,{data,link})
        previous=data
        runs.push({cap,link,...stats,edits:data.edits.length,duplicate,
          changes:data.edits.map(t=>[t.round,t.action.op,t.action.type])})
      }
      pairs.push({stream,combat:previous.combat,runs})
      console.log(JSON.stringify({stream,wins:runs.map(r=>r.win)}))
    }
    const summary={plan,pairs,fresh:summarize(pairs.slice(1))}
    write(dir,'summary',summary,verify)
    return {dir,fresh:summary.fresh}
  }finally{restore();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},id:{type:'string'}}})
  console.log(JSON.stringify(await study(v.verify,v.id)))
}
