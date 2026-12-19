// Optional offline student on the unmodified release V13.12 game page.
// Only the checked public controller and 49 scalar coefficients enter it.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {width} from './mistvale-evolution-inlet-splice-student.mjs'
import {home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'

export const root=join(home,'../inlet-splice-web')
export const file='Mistvale-Splice.html'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const revision=sha(read(import.meta.url)),eq=assert.deepEqual
function once(s,from,to){
  eq(s.split(from).length,2,'Missing or ambiguous marker '+from)
  return s.replace(from,()=>to)
}
// Pull only the indicated freestanding helper from each Node harness.
function part(name,from,to){
  const s=read('./mistvale-evolution-'+name+'.mjs')
  const i=s.indexOf(from),j=s.indexOf(to,i)
  assert.ok(i>=0&&j>i&&s.lastIndexOf(from)===i)
  return s.slice(i,j).trimEnd().replace(/^export /,'')
}
export function publicModel(m){
  eq(Object.keys(m).sort(),['margin','weights'])
  assert.ok(Number.isFinite(m.margin)&&Array.isArray(m.weights)&&m.weights.length===width)
  const weights=[...m.weights]
  assert.ok(weights.every(Number.isFinite))
  return {weights,margin:m.margin}
}

// Serialized into the page. Every physical seat owns a private V13.12
// memory. Keep a single intervention budget across rounds, not per call.
function runtime(model){
  function protect(M,start){
    function run(live,call){
      const v=live.ffaId?live:localView(M,live)
      const mask=observer(M),guard=coverSight(M,mask)
      try{return mask.run(live,()=>guard.run(v,()=>call(v)))}
      finally{guard.close()}
    }
    return live=>{
      const turn=run(live,start)
      return {next(v=live){return run(v,view=>turn.next(view))}}
    }
  }
  function driver(M,notify){
    const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
    if(!notify)return protect(M,base)
    const ctx={fallback:base,notify}
    const start=player((_M,_ctx,fallback)=>fallback,model)(M,ctx,base,()=>{})
    return protect(M,checked(M,ctx,start,()=>{throw Error('Invalid student order')}))
  }
  function install(M){
    if(M.v1312Model?.version!=='13.12'||typeof M.v1312Turn!=='function')throw Error('Missing V13.12')
    const previous=M.v1313Turn,carry=M.v1313Carry
    const memory=new WeakMap(),sessions=new WeakMap()
    installKnownForts(M)
    M.v1313Model={version:'Splice student',weights:{schema:1,stage:0,heads:{},campaign:model}}
    M.v1313Carry=(before,after)=>{
      if(before!==after&&memory.has(before)){
        const key=memory.get(before)
        if(after)memory.set(after,key)
        else sessions.delete(key)
        memory.delete(before)
      }
      return carry?.(before,after)
    }
    M.v1313Turn=(s,m=M.v1313Model,search=true,running)=>{
      if(m?.weights?.campaign!==model)return previous?.(s,m,search,running)
      const wrap=x=>running?Promise.resolve(x):x
      if(running&&!running()||!M.v7Supported(s))return wrap(null)
      const {chapter,seat,round}=s,key=m.memory??memory.get(s)??{}
      if(!m.memory)memory.set(s,key)
      let state=sessions.get(key)
      if(!state||state.chapter!==chapter||state.seat!==seat||round<state.round){
        state={chapter,seat,events:[]}
        state.start=driver(M,t=>state.events.push(t))
        sessions.set(key,state)
      }
      if(state.round!==round){
        state.turn=state.start(s)
        state.round=round
      }
      const turn=state.turn
      return wrap({get changes(){return state.events},next(v=s){
        if(running&&!running()||v.phase!=='playing'||v.side||v.seat!==seat||
            v.round!==round||v.chapter!==chapter||sessions.get(key)!==state||turn!==state.turn)return null
        state.events=[]
        return turn.next(v)
      }})
    }
  }
  return Object.freeze({install,opponent:M=>driver(M)})
}

export async function compile(weights){
  const model=publicModel(weights)
  const host=once(installDelta.toString(),'||!live.ffaId','||!live.config')
  const mask=once(part('cairn-public','export function observer(','export function fight('),
    '{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const sight=once(coverSight.toString(),'return {wrap(start){','return {run:within,wrap(start){')
  const contents=[
    "import {player} from './mistvale-evolution-inlet-splice-student.mjs'",
    "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
    host,mask,sight,installKnownForts.toString(),
    part('cairn-port-fort','export function localView(','function protect('),
    part('beacon-orders','export function checked(','export function match('),
    runtime.toString(),'globalThis.MistvaleSplice=runtime('+JSON.stringify(model)+')'
  ].join('\n')
  const {outputFiles,metafile}=await build({
    stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    platform:'browser',format:'iife',bundle:true,write:false,minify:true,metafile:true,
    target:'es2022',legalComments:'none'
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,m])=>name!=='<stdin>'&&m.bytesInOutput).map(([name])=>basename(name)).sort()
  eq(used,['detach-lanes','inlet-selfplay-policy','inlet-splice-student','inlet-watchtower-choice',
    'inlet-watchtower-driver','inlet-watchtower-policy'].map(name=>'mistvale-evolution-'+name+'.mjs'))
  const js=outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:process|fetch|require|import|export|XMLHttpRequest|WebSocket|workerData|checkpoint|trainingRows|traceHash|winner|outAt|archive|replay|seed|rng)\b/i)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleSplice').install(M)
  eq(digest(M.v1313Model.weights.campaign),digest(model))
  return js
}
export async function pack(n=2,verify=false){
  assert.ok(Number.isSafeInteger(n)&&n>=0)
  const {checkpoint}=await import('./mistvale-evolution-inlet-splice-teach.mjs')
  const {model,key:source}=await checkpoint(n)
  const weights=publicModel(model),student=digest(weights),js=await compile(weights)
  const {heroAdapter}=await import('./mistvale-evolution-march-ffa.mjs')
  const page=read('../release/Mistvale.html'),heroes=heroAdapter()
  const entry=[js,heroes,'globalThis.MistvaleSplice.install(globalThis.MV)'].join('\n')
  let html=once(page,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  html=once(html,"T('自训模型 ','Self-trained ')+autoVersion","T('换招学生研究版','Splice student trial')")
  html=once(html,'</head>','  <meta name="mistvale-splice-model" content="'+student+'">\n</head>')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  const manifest={revision,source,file,n,split:'search',promotion:false,base:'V13.12',template:sha(page),
    heroes:sha(heroes),student,width,js:sha(js),html:sha(html),modelBytes:Buffer.byteLength(JSON.stringify(weights)),
    jsBytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'splice.js':js,'student.json':JSON.stringify(weights)+'\n',
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))save(folder,name,body,verify)
  return {key,folder,weights,manifest}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return {verify:process.argv[2]==='--verify',n:Number(process.argv[3]??2)}
}
if(import.meta.main){
  const {verify,n}=cli()
  console.log((await pack(n,verify)).folder)
}
