import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control} from '../scripts/mistvale-evolution-inlet-lance-panel.mjs'
import {replay} from '../scripts/mistvale-evolution-inlet-selfplay-replay.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {controller} from '../scripts/mistvale-evolution-inlet-roster.mjs'
import {domain} from '../scripts/mistvale-evolution-inlet-flow.mjs'
import {remember,preview,features} from '../scripts/mistvale-evolution-inlet-lance-harbor-preview.mjs'

const name='inlet-lance-harbor-preview'
const menu=['base','guild','line'],eq=assert.deepEqual
const plain=x=>JSON.parse(JSON.stringify(x))
const read=file=>readFileSync(new URL('../scripts/mistvale-evolution-'+file+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n').trimEnd()
test('the browser drivers equal the published recruitment code',()=>{
  const chunks=[
    ['toll-position','const alive=','// Under repeated'],
    ['harbor-shield','export function sector','export function nest'],
    ['delta-cover','const front=','// Relocate'],
    ['tideline-draft','export const plans='],
    ['tideline-gate','export function clear(']
  ]
  const wanted=chunks.map(([file,start,end])=>{
    const code=read(file),a=code.indexOf(start),b=end?code.indexOf(end,a):code.length
    assert.ok(a>=0&&b>a,file)
    return '// '+file+'\n'+code.slice(a,b).trimEnd().replaceAll('export ','')
  }).join('\n\n')
  const actual=read(name)
  eq(actual.slice(actual.indexOf('// toll-position\n')),wanted)
})

async function standalone(){
  const out=await build({entryPoints:['scripts/mistvale-evolution-'+name+'.mjs'],
    bundle:true,platform:'browser',format:'iife',globalName:'harbor',target:'es2022',
    minify:true,metafile:true,write:false})
  eq(Object.values(out.metafile.outputs)[0].imports,[])
  const js=out.outputFiles[0].text
  assert.doesNotMatch(js,/node:|\b(?:process|fetch|XMLHttpRequest|document|require)\b/)
  return new Script(js+'\n;harbor').runInNewContext({structuredClone})
}
const deny=()=>assert.fail('private stream or unsafe call')
function poisoned(v){
  const s={...v,eco:{...v.eco},config:{...v.config}}
  for(const [obj,key] of [[s,'rng'],[s,'seed'],[s.eco,'rng'],[s.config,'seed']])
    Object.defineProperty(obj,key,{get:deny,enumerable:true})
  return s
}
function verifyExample(M,v,memory,q,web){
  const guarded=Object.create(M,{act:{value:deny},heroAct:{value:deny},attack:{value:deny}})
  const old=digest(memory),before=digest(v)
  const fromWeb=web.preview(guarded,poisoned(v),memory)
  eq(plain(fromWeb),plain(q))
  eq(plain(web.features(fromWeb)),features(q))
  eq(preview(M,v,memory),q)
  eq(q.base.orders.map(a=>a.kind),['economy','order'])
  eq(q.base.orders[0].type,'hall')
  eq(q.guild.orders.map(a=>a.kind),['move','economy','hireHero'])
  eq(q.guild.orders[2].hero,'redon')
  eq(q.line.orders.map(a=>a.kind),['move','recruit','economy','order'])
  eq(q.line.orders[1].type,'windward')
  eq(q.guild.orders[0],q.line.orders[0])
  eq(menu.map(k=>[q[k].stop,q[k].applied]),[['order',1],['hero',3],['order',3]])
  eq([q.guild.metrics.heroes,q.line.metrics.recruits],[1,1])
  const attack={kind:'attack',id:7,target:0}
  const blocked=Object.create(guarded,{v1312Turn:{value:()=>({next:()=>attack})}})
  const {base}=preview(blocked,poisoned(v),memory)
  eq([base.orders,base.stop,base.applied,base.metrics.firstCombat],[[attack],'attack',0,1])
  assert.throws(()=>preview(M,v,{}),/Expected/)
  eq([digest(memory),digest(v)],[old,before])
}
test('sealed SEARCH prefix only, private memory, true first choices and a standalone browser snapshot',async()=>{
  const web=await standalone(),rt=runtime(),{M,mask}=rt
  let remembered=0,checked=0,examples=0,compared=0
  try{
    for(const j of [30,9,19,7,5,0,2,10,14]){
      const src=source(j),{m}=src,ref=control(src)
      if(!m.config.townLimits?.actions)continue
      const use=ref.openings.map(a=>menu.includes(a))
      if(!use.some(Boolean))continue
      const memory=m.seats.map(()=>({})),native=m.seats.map(()=>({})),browser={}
      replay(M,mask,m,ref.data,(k,r,a,start)=>start&&use[k],(v,a,off,k,r)=>{
        if(r>5)return true
        const example=j===30&&k===1,before=digest(v)
        if(r<5){
          assert.equal(remember(M,v,memory[k]),memory[k])
          if(example){
            web.remember(M,poisoned(v),browser)
            eq(plain(browser),plain(memory[k]))
          }
          M.v1312Turn(v,{...M.v1312Model,memory:native[k]})
          eq(native[k],memory[k])
          eq(digest(v),before)
          remembered++
          return
        }
        const old=digest(memory[k]),q=preview(M,v,memory[k]),z=features(q)
        eq([digest(memory[k]),digest(v)],[old,before])
        const projected=q[ref.openings[k]].orders
        eq(projected[0],a)
        eq(ref.data.trace.slice(off,off+projected.length),projected.map(cmd=>[k,r,cmd]))
        compared+=projected.length
        eq(Object.keys(z).length,104)
        assert.ok(Object.values(z).every(Number.isFinite))
        if(example){verifyExample(M,v,browser,q,web);examples++}
        for(const arm of menu){
          const model={...M.v1312Model,memory:structuredClone(native[k])}
          const base=s=>M.v1312Turn(s,model),ctx={fallback:base,notify:()=>{}}
          const turn=controller(domain(m.config),arm,{})(M,ctx,base,()=>{})
          eq(turn(v).next(v),q[arm].orders[0])
          checked++
        }
      })
    }
    eq([remembered,checked,examples,compared],[72,54,1,49])
  }finally{rt.close()}
})
