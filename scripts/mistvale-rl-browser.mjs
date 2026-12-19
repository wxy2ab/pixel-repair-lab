// node scripts/mistvale-rl-browser.mjs MODEL.json OUTPUT_DIR
// A standalone policy library for a host supplying M and its protected
// view. The game, sample maps, comparison harness and model stay external.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build,version} from 'esbuild'
import * as actor from './mistvale-rl-actor.mjs'

const eq=assert.deepEqual
const dir=fileURLToPath(new URL('.',import.meta.url))
const sha=data=>createHash('sha256').update(data).digest('hex')
const hash=data=>sha(JSON.stringify(data))
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
export const file='mistvale-rl.js'
const names=['actor','field','menu','observe','town'].map(x=>'mistvale-rl-'+x+'.mjs')

// JS engines may round Math.log differently, even at integer inputs such
// as 3. Pin the exact encoder constants from the native runtime for every
// count allowed by the arena. Leave actor logp and global Math untouched.
const menuName='mistvale-rl-menu.mjs'
const maxCount=256
const countLogs=[null,...Array.from({length:maxCount},(_,i)=>Math.log(i+1))]
const biasPlugin={name:'native-menu-bias',setup(b){
  b.onLoad({filter:/[\\/]mistvale-rl-menu\.mjs$/},({path})=>{
    eq(path,join(dir,menuName))
    const src=read(menuName),expression='Math.log(sizes.get(a.kind))'
    eq(src.split(expression).length,2,'Review class bias before exporting')
    const constants='const classLogs='+JSON.stringify(countLogs)+'\n'+
      'const classLog=n=>classLogs[n]??Math.log(n)\n'
    return {contents:constants+src.replace(expression,'classLog(sizes.get(a.kind))'),loader:'js'}
  })
}}

export async function compile(){
  const contents=['actor','menu','observe'].map(n=>"export * from './mistvale-rl-"+n+".mjs'").join('\n')
  const bundle=await build({absWorkingDir:dir,stdin:{contents,resolveDir:dir,sourcefile:'rl-entry.js'},
    platform:'browser',format:'iife',globalName:'MistvaleRL',target:'es2022',bundle:true,
    write:false,minify:true,legalComments:'none',metafile:true,plugins:[biasPlugin]})
  eq(Object.keys(bundle.metafile.inputs).sort(),[...names,'rl-entry.js'].sort())
  eq(bundle.outputFiles.length,1)
  eq(Object.values(bundle.metafile.outputs)[0].imports,[])
  const js=bundle.outputFiles[0].text
  assert.doesNotMatch(js,/\b(?:require|process|fetch|XMLHttpRequest|WebSocket|Worker|import)\b|node:/)
  return {js,sources:Object.fromEntries(names.map(n=>[n,sha(read(n))]))}
}

export function validateModel(model){
  for(const key of ['hidden','action'])assert.ok(Number.isSafeInteger(model[key])&&model[key]>0,key)
  for(const key of ['W','R','K','F','V']){
    const a=model.weights[key]
    assert.ok(Array.isArray(a)&&a.every(Number.isFinite),'Invalid weights '+key)
  }
  actor.network(model)
}

// Run the same host contract independently in Node and Chromium. No action,
// observation, policy state or prediction is passed between the engines.
export function exercise(api,M,open,mask,model,cases){
  const net=api.network(model)
  return cases.map(({config,cap,seed,greedy})=>{
    const g=open(config),rows=[]
    try{
      const start=mask.wrap(api.player(M,net,{cap,seed,greedy,onDecision:e=>{
        rows.push({...e,h:[...e.h],previous:e.previous?[...e.previous]:null})
      }}))
      let turn
      for(let i=0;i<2;i++){
        const v=g.view()
        v.config.seed=0
        if(v.seat!==0||v.side!==0||'rng' in v||v.eco&&'rng' in v.eco)throw Error('View')
        turn??=start(v)
        const action=turn.next(v)
        if(rows.length!==i+1||JSON.stringify(rows[i].options[rows[i].chosen])!==JSON.stringify(action))
          throw Error('Missing policy decision')
        if(!g.act(action))throw Error('Illegal command')
        // An end decision still has a consecutive next observation. Only
        // opponents pass, leaving the same player's memory intact.
        if(!i&&action.kind==='end'){
          for(let k=1;k<config.sides;k++)if(!g.act({kind:'end'}))throw Error('Invalid pass')
          turn=null
        }
      }
      return rows
    }finally{g.dispose()}
  })
}

const tol=1e-12
export function compare(expected,actual,H){
  eq(expected.length,2)
  eq(actual.length,2)
  const counts=new Set()
  let maxAbsError=0
  const compareNumber=(x,y)=>{
    assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=tol,'Unexpected numeric difference')
    maxAbsError=Math.max(maxAbsError,Math.abs(x-y))
  }
  const checks=expected.map((rows,i)=>{
    const other=actual[i]
    eq([rows.length,other.length],[2,2])
    return rows.map((x,k)=>{
      const y=other[k]
      for(const [r,seq] of [[x,rows],[y,other]]){
        eq(r.previous,k?seq[0].h:null,'Lost recurrent state')
        eq(r.h.length,H)
        eq(r.input.state.length,actor.S)
        eq([r.input.features.length,r.input.bias.length],[r.options.length,r.options.length])
        assert.ok(r.input.features.every(f=>f.length===actor.A&&f.every(Number.isFinite)))
        assert.ok(r.input.state.every(Number.isFinite)&&r.input.bias.every(Number.isFinite))
        assert.ok(r.raw>=r.options.length&&r.options.length>1&&r.options[r.chosen])
      }
      const {h,previous,value,logp,...left}=x
      const {h:otherH,previous:otherPrev,value:otherV,logp:otherL,...right}=y
      const label='case '+i+' decision '+k
      for(const field of ['state','features','bias']){
        eq(hash(x.input[field]),hash(y.input[field]),'Different '+field+' in '+label)
      }
      eq(hash(left),hash(right),'Different public input, legal options or choice in '+label)
      for(let j=0;j<H;j++){
        compareNumber(h[j],otherH[j])
        if(k)compareNumber(previous[j],otherPrev[j])
      }
      compareNumber(value,otherV)
      compareNumber(logp,otherL)
      counts.add(x.options.length)
      return {seat:x.seat,round:x.round,raw:x.raw,count:x.options.length,chosen:x.chosen,
        action:x.options[x.chosen],input:hash(x.input),options:hash(x.options),previous:k?hash(previous):null,
        memory:hash(h),value,logp}
    })
  })
  assert.ok(counts.size>=2,'Expected different legal candidate counts')
  return {checks,maxAbsError,tolerance:tol,node:hash(expected),browser:hash(actual)}
}

// The disposable browser page hosts the native rules and rotating-seat
// referee separately. No game engine or fixture enters the exported JS.
export async function fixture(){
  const {referee}=await import('./mistvale-evolution-inlet-stance-web-check.mjs')
  const {installDelta}=await import('./mistvale-evolution-delta-parity.mjs')
  const {observer}=await import('./mistvale-evolution-cairn-public.mjs')
  const {coverSight,protectedView}=await import('./mistvale-evolution-inlet-sight.mjs')
  const {publicField}=await import('./mistvale-evolution-detach-lanes.mjs')
  const game='../games/mistvale/'
  const files=Array.from(read(game+'index.html').matchAll(/<script src="([a-z0-9-]+)\.js"><\/script>/g),m=>m[1])
  const end=files.indexOf('fog')
  assert.ok(end>0&&files[0]==='campaign')
  const engine=[...files.slice(0,end+1),'strategy-value','v4-command','v12-balance']
    .map(n=>read(game+n+'.js')).join('\n;\n')
  return [engine,referee(),...[installDelta,observer,publicField,coverSight,protectedView,exercise].map(String)]
    .join('\n;\n')
}

async function chrome(js,host,model,cases){
  const {chromium}=await import('@playwright/test')
  const channel=existsSync(chromium.executablePath())?'chromium':'chrome'
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking',
    '--disable-component-update','--renderer-process-limit=1']})
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    const page=await ctx.newPage(),errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    ctx.on('request',r=>requests.push(r.url()))
    await ctx.route('**/*',route=>route.abort('internetdisconnected'))
    await page.addScriptTag({content:js})
    await page.addScriptTag({content:host})
    const raw=await page.evaluate(json=>{
      if(navigator.onLine)throw Error('Network is not disabled')
      const {model,cases}=JSON.parse(json)
      const M=globalThis.MV,mask=globalThis.protectedView(M)
      try{
        return JSON.stringify(globalThis.exercise(globalThis.MistvaleRL,M,globalThis.stanceFixture.open,
          mask,model,cases))
      }finally{mask.close()}
    },JSON.stringify({model,cases}))
    eq([errors,requests],[[],[]])
    return {actual:JSON.parse(raw),version:browser.version(),channel,requests,offline:true}
  }finally{await browser.close()}
}

function save(path,text){
  try{writeFileSync(path,text,{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  eq(sha(readFileSync(path)),sha(text),'Existing file has different content: '+path)
}
export async function check(modelPath,out){
  const bytes=readFileSync(modelPath),model=JSON.parse(bytes)
  validateModel(model)
  const {js,sources}=await compile()
  const {mapAt}=await import('./mistvale-rl-arena.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const {runtime}=await import('./mistvale-evolution-inlet-ladder-arena-game.mjs')
  const cases=[{j:48,seed:317,cap:17,greedy:false},{j:50,seed:541,cap:64,greedy:true}]
    .map(t=>({...t,config:mapAt(t.j).config}))
  const rt=runtime()
  let expected
  try{expected=exercise(actor,rt.M,open,rt.mask,model,cases)}finally{rt.close()}
  const host=await fixture()
  const {actual,...browser}=await chrome(js,host,model,cases)
  const proof=compare(expected,actual,model.hidden)
  const receipt={format:1,split:'search',promotion:false,file,js:sha(js),bytes:Buffer.byteLength(js),
    externalModel:sha(bytes),model:hash(model),schema:{s:actor.S,a:actor.A,hidden:model.hidden,action:model.action},
    node:process.version,esbuild:version,sources,checker:sha(read(import.meta.url)),host:sha(host),
    classLogs:{maxCount,sha256:hash(countLogs)},
    cases:cases.map(({config,...c})=>({...c,config:hash(config)})),browser,proof}
  const folder=resolve(out),key=hash(receipt),name='receipt-'+key+'.json'
  mkdirSync(folder,{recursive:true})
  save(join(folder,file),js)
  save(join(folder,name),JSON.stringify(receipt,null,2)+'\n')
  return {folder,file,name,key,js:receipt.js,model:receipt.model,version:browser.version,
    checks:proof.checks.map(s=>s.map(t=>[t.count,t.action.kind])),maxAbsError:proof.maxAbsError}
}
if(import.meta.main){
  if(process.argv.length!==4)throw Error('Usage: node scripts/mistvale-rl-browser.mjs MODEL.json OUTPUT_DIR')
  console.log(JSON.stringify(await check(...process.argv.slice(2)),null,2))
}
