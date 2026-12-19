// Vary only combat randomness from the final decision onward. Both sides
// must reconstruct the same physical position, including earlier edits.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {hard} from './mistvale-evolution-fork-hard.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {dir as learning} from './mistvale-evolution-observe-search.mjs'
import {home} from './mistvale-evolution-observe-data.mjs'

const input=join(learning,'rescue','44ad8209edaa270e23c0ebfec971b423df08e3e4a46838217a4833d3dd5f4072')
const revision=version([import.meta.url,...['adaptive-driver','fork-hard','fork-play','fork-push',
  'known-forts','observe-rescue'].map(s=>'mistvale-evolution-'+s+'.mjs')])
export const folder=join(home,'streams',revision)
const tag='observe-streams/'+revision
const path=label=>join(folder,label+'.json.gz')
const load=filename=>read(join(input,filename+'.json'))
export function position(view){
  // The FFA adapter allocates a different in-process map handle per
  // instance. The actual map is verified separately against row.terrain.
  const {ffaId,...board}=view
  assert.ok(Number.isInteger(ffaId))
  return digest(board)
}
function games(){
  const {rows}=hard(),book=load('step-2-11')
  const cases=[]
  for(const item of book.library){
    const {id,chain}=item
    const row=rows.find(t=>t.id===id)
    const source=load('step-'+chain.length+'-'+Math.floor(load('config').jobs.findIndex(t=>t.id===id)/8))
    const entry=source.entries.find(t=>t?.id===id)
    assert.equal(entry.link,item.link)
    assert.ok(source.confirmed.includes(item.link))
    assert.deepEqual(entry.chain,chain)
    let parent=row.base
    if(chain.length>1){
      assert.equal(chain.length,2)
      assert.equal(entry.parent,1)
      const group=source.summary.group
      const prev=load('step-1-'+group).entries.find(t=>t?.id===id)
      assert.deepEqual(prev.chain,chain.slice(0,-1))
      const snapshot=packed(join(input,'games',prev.input+'.json.gz'))
      assert.equal(snapshot.link,prev.link)
      assert.equal(snapshot.link,digest([prev.input,snapshot.data]))
      assert.deepEqual(terminal(snapshot.data,row.proof.row.seat).hash,prev.result.hash)
      parent=snapshot.data
    }
    const {point}=chain.at(-1)
    const prefix=traceHash(parent.trace.slice(0,point.offset))
    cases.push({id,proof:row.proof,combat:parent.combat,chain,prefix,
      control:parent.hash,treatment:item.result.hash,source:item.link})
  }
  assert.equal(cases.length,2)
  return cases
}
export function replay(M,t){
  const {proof:{row:{config,seat,rival,terrain},pool},stream,change,chain}=t
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    assert.equal(combat,t.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),terrain)
    const view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    let cursor=0,cut,remaining=0
    const trace=[]
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(['champion','previous'].includes(rival))return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      const start=v=>adaptiveDriver(M,M.v1313Turn,v,model,()=>0)
      return v=>{
        assert.equal(remaining,0)
        let driver=start(v),orders=[]
        return {next(live=v){
          if(!orders.length){
            driver??=start(live)
            const a=driver.next(live),edit=chain[cursor]
            if(!edit||edit.point.offset!==trace.length)return a
            const {point,arm}=edit
            assert.deepEqual(a,point.original)
            assert.equal(live.round,point.round)
            assert.equal(live.gold[0],point.context.gold)
            if(++cursor===chain.length){
              assert.equal(traceHash(trace),t.prefix)
              const before=game.s.rng>>>0
              const after=game.s.rng=(before+Math.imul(stream,0x9e3779b9))>>>0
              cut={before,after,offset:trace.length,view:position(live)}
              if(!change)return a
            }
            orders=point.options[arm].slice()
            driver=null
          }
          const a=orders.shift()
          remaining=orders.length
          assert.ok(a.kind!=='move'||allowed(M,live,a))
          return a
        }}
      }
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    assert.equal(cursor,chain.length)
    assert.equal(remaining,0)
    const data={combat,terrain,cut,trace,result,hash:traceHash(trace)}
    if(!stream)assert.equal(data.hash,change?t.treatment:t.control)
    return data
  }finally{game.dispose()}
}
function check(t){
  const {data,link}=packed(path(t.label))
  assert.equal(link,digest([revision,t,data]))
  assert.equal(traceHash(data.trace.slice(0,data.cut.offset)),t.prefix)
  const {point,arm}=t.chain.at(-1)
  assert.equal(data.cut.offset,point.offset)
  const seat=t.proof.row.seat
  const orders=t.change?point.options[arm]:[point.original]
  assert.deepEqual(data.trace.slice(point.offset,point.offset+orders.length),orders.map(a=>[seat,point.round,a]))
  const out=terminal(data,seat)
  if(!t.stream)assert.equal(out.hash,t.change?t.treatment:t.control)
  return {...out,link,cut:data.cut}
}
if(workerData===tag){
  const M=runtime()
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,t=>{
    const data=replay(M,t),link=digest([revision,t,data])
    assert.ok(!existsSync(path(t.label)))
    compress(path(t.label),{link,data})
    return true
  })
}
export async function study({threads=3,verify=false}={}){
  const source=games(),streams=Array.from({length:9},(_,i)=>i),jobs=[]
  for(const t of source)for(const stream of streams)for(const change of [false,true])
    jobs.push({...t,stream,change,label:[t.id,stream,+change].join('-')})
  write(folder,'plan',{revision,source:digest(source),streams},verify)
  const todo=jobs.filter(t=>!existsSync(path(t.label)))
  if(todo.length){
    assert.ok(!verify&&!existsSync(join(folder,'summary.json')))
    await batch(new URL(import.meta.url),tag,todo,null,threads)
  }
  const stats=[]
  for(const t of source){
    const pairs=streams.map(stream=>{
      const [control,change]=jobs.filter(j=>j.id===t.id&&j.stream===stream).map(check)
      assert.deepEqual(control.cut,change.cut)
      return {stream,control,change}
    })
    assert.equal(new Set(pairs.map(t=>t.control.cut.after)).size,streams.length)
    const fresh=pairs.slice(1)
    const count=f=>fresh.filter(f).length
    const summary={id:t.id,round:t.chain.at(-1).point.round,streams:fresh.length,
      control:count(t=>t.control.win),change:count(t=>t.change.win),
      gained:count(t=>!t.control.win&&t.change.win),lost:count(t=>t.control.win&&!t.change.win)}
    console.log(JSON.stringify(summary))
    stats.push({summary,pairs})
  }
  write(folder,'summary',{revision,source:digest(source),stats},verify)
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await study({...v,threads:Number(v.threads??3)})
}
