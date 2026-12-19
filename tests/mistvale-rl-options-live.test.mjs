import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {optionsAdapter,optionsGame,auditOptions,optionDecision} from '../scripts/mistvale-rl-options-live.mjs'
import {runtime,divergence} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {replay} from '../scripts/mistvale-evolution-inlet-selfplay-replay.mjs'
import {observe} from '../scripts/mistvale-evolution-inlet-shoal-web-policy.mjs'
import {pick} from '../scripts/mistvale-evolution-inlet-shoal-player.mjs'
import {embedded} from '../scripts/mistvale-evolution-inlet-shoal-web-bundle.mjs'

const eq=assert.deepEqual
const fail=()=>assert.fail('Unexpected call')
const plain=x=>JSON.parse(JSON.stringify(x))

test('actual switch reproduces a complete, independently archived SEARCH guild game',()=>{
  const rt=runtime()
  try{
    const src=source(9),ref=control(src),{m}=src,events=[]
    const choose=(...args)=>{
      const [model,c,x,fallback]=args
      eq(args.length,4)
      eq(model,{arm:'guild'})
      eq(Object.keys(c).sort(),'build city craft first fog goal n race rich size slots trade train'.split(' '))
      eq(c.fog,'partial')
      eq(fallback,'base')
      eq(Object.keys(x).length,188)
      assert.ok(x.unknown>0&&Object.values(x).every(Number.isFinite))
      assert.ok(Object.isFrozen(c)&&Object.isFrozen(x))
      assert.throws(()=>{x.shop_gold=0},TypeError)
      for(const key of ['seed','rng','config','result','trace','combat','data','terrain','seat','winner','races']){
        assert.ok(!(key in c)&&!(key in x))
      }
      return model.arm
    }
    const model={arm:'guild'}
    const one=optionsGame(rt,m,0,optionsAdapter(choose,rt.weights,e=>events.push(e)),model)
    eq(events,[one.choice])
    eq(one.openings,['guild','base'])
    eq(one.fallbacks,ref.openings)
    eq(one.fallbacks,['base','base'])
    eq(one.data.trace.length,152)
    eq(one.data.hash,'319d4b019ab92433cd0429508ab2f123cc4c00e82284269ec15a49d08af5aec5')
    eq(divergence(ref.data,one.data,0),36)
    eq(auditOptions(rt,m,one,0,choose,model).repairs,0)
    assert.throws(()=>auditOptions(rt,m,{...one,openings:one.fallbacks},0))
    assert.throws(()=>auditOptions(rt,m,{...one,fallbacks:one.openings},0))
  }finally{rt.close()}
})

test('missing model reproduces frozen Shoal including a non-base arm',()=>{
  const rt=runtime()
  try{
    const src=source(102),ref=control(src),events=[]
    const one=optionsGame(rt,src.m,0,optionsAdapter(fail,rt.weights,e=>events.push(e)),null)
    eq(events.map(t=>[t.arm,t.fallback]),[['prior','prior']])
    eq(one.openings,ref.openings)
    eq(one.data,ref.data)
    eq(one.orders,ref.orders)
    eq(auditOptions(rt,src.m,one,0).repairs,0)
  }finally{rt.close()}
})

async function portable(){
  const file=fileURLToPath(new URL('../scripts/mistvale-rl-options-live.mjs',import.meta.url))
  const contents=readFileSync(file,'utf8').split('// Native arena.')[0]
  const result=await build({stdin:{contents,resolveDir:dirname(file)},platform:'browser',bundle:true,
    target:'es2022',globalName:'options',format:'iife',write:false,metafile:true})
  eq(Object.values(result.metafile.outputs)[0].imports,[])
  const code=result.outputFiles[0].text
  assert.doesNotMatch(code,/node:|\b(?:process|require|winner|traceHash|fetch|workerData)\b/)
  return code
}

test('offline core selects once on the masked public view and rejects out-of-family arms',async()=>{
  const web=new Script(await portable()+'\n;options').runInNewContext({structuredClone})
  const rt=runtime(),{M,mask,weights}=rt
  try{
    const src=source(9),ref=control(src),calls=[],events=[],opens=[]
    const actor=(g,arm,{player,model})=>{
      eq([g,arm],['leaders/limited/2','guild'])
      assert.ok(player===weights.player&&model===weights.selector)
      return ()=>v=>calls.push(v.round)
    }
    const adapter=web.optionsCore({observe,pick,actor},()=> 'guild',weights,e=>events.push(plain(e)))
    const start=adapter(fail,{})(M,{},fail,e=>opens.push(plain(e)))
    replay(M,mask,src.m,ref.data,(k,r,a,first)=>k===0&&first,v=>{
      start(v)
      if(v.round===2)return true
      const c=observe(v),f=pick(weights,c)
      let expected
      eq(optionDecision(()=> 'guild',{},M,v,c,f,e=>{expected=e},weights),'guild')
      eq(events,[expected])
      assert.throws(()=>web.optionDecision(()=> 'raid',{},M,v,c,f,fail,weights),/Unsupported/)
      const noLeader=Object.create(v,{units:{value:[]}})
      eq(web.optionDecision(fail,{},M,noLeader,c,f,()=>{},weights),f)
    })
    eq(calls,[1,2])
    eq(opens.map(e=>[e.window,e.arm,e.fallback]),[['opening','guild','base']])
    eq(events.length,1)
    const missing=optionsAdapter(fail,weights,fail)(()=>v=>v.round,{})(M,{},fail,fail)
    eq(missing({round:3}),3)
  }finally{rt.close()}
})

test('browser core with the published Shoal actor produces the same 152 commands',async()=>{
  // Expose the private Grid actor in this isolated copy only. The original
  // dispatcher and all actor bodies remain byte-for-byte unchanged.
  const bundle=await embedded(),marker='return pr(bn);})();'
  eq(bundle.hash,'874d29b66ca64e06a5f233b664ebf01088e817d6c25102d67f202f927d258090')
  eq(bundle.js.split(marker).length,2)
  const js=bundle.js.replace(marker,'return {...pr(bn),actor:ir};})();')
  const code=js+'\n'+await portable()+'\n;weights=>options.optionsCore(shoalDeploy,m=>m.arm,weights)'
  const factory=new Script(code).runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
  const rt=runtime()
  try{
    const {m}=source(9),web=factory(rt.weights)
    // Copy only the log across realms for Node's prototype-sensitive audit.
    const adapter=(build,model)=>(M,ctx,base,log)=>web(build,model)(M,ctx,base,e=>log(structuredClone(e)))
    const one=optionsGame(rt,m,0,adapter,{arm:'guild'})
    eq(one.data.trace.length,152)
    eq(one.data.hash,'319d4b019ab92433cd0429508ab2f123cc4c00e82284269ec15a49d08af5aec5')
    eq(one.openings,['guild','base'])
    eq(auditOptions(rt,m,structuredClone(one),0).repairs,0)
  }finally{rt.close()}
})
