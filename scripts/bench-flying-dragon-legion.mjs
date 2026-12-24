// Run from warrior with node scripts/bench-flying-dragon-legion.mjs
// The harness is separate from the game UI. It loads the real renderer, AI,
// landscape, camera, HUD, effects and fixed-step battle in a browser.
import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { basename, resolve } from 'node:path'

const quick=process.argv.includes('--quick')
const software=process.argv.includes('--software')
const low=process.argv.includes('--low')
const requested=process.argv.includes('--gpu') ? [false] : process.argv.includes('--gl') ? [true] : [true,false]
const profile=low ? {width:844,height:390,quality:0} : {width:1180,height:680,quality:1}
const directory='games/flying-dragon-legion'
const stamp=new Date().toISOString()
const out=process.argv.find(x=>x.startsWith('--out='))?.slice(6) ?? (quick || software || low ? 'test-results/flying-dragon-perf.json' : directory+'/performance.json')
await mkdir('test-results',{recursive:true})
await mkdir(directory,{recursive:true})
const root=resolve('src/web/minigames/flying-dragon-legion')
const bundle=await build({
  stdin:{resolveDir:root,contents:`
    export { Sortie } from './sortie'
    export { STEP } from './engine'
    export { Battlefield,startEngine } from './renderer'
  `},
  bundle:true,write:false,format:'iife',globalName:'Legion',platform:'browser',
  outdir:'test-results',minify:true,legalComments:'none',publicPath:'/',assetNames:'[name]-[hash]',
  plugins:[{name:'local-files',setup(b){
    b.onResolve({filter:/\?url$/},async args=>{
      const source=await b.resolve(args.path.slice(0,-4),{resolveDir:args.resolveDir,kind:'import-statement'})
      if(source.errors.length) return {errors:source.errors}
      return {path:source.path,namespace:'asset'}
    })
    b.onLoad({filter:/.*/,namespace:'asset'},async ({path})=>({
      contents:await readFile(path),loader:'file',
    }))
  }}],
})
const files=new Map(bundle.outputFiles.map(f=>['/'+basename(f.path),f.contents]))
const server=createServer((req,res)=>{
  if(req.url==='/') {
    res.setHeader('Content-Type','text/html')
    return res.end(`<!doctype html><style>* {margin:0} canvas {position:absolute;inset:0;width:100%;height:100%}
      #map {width:154px;height:84px;top:auto;bottom:0}</style>
      <canvas id="world"></canvas><canvas id="hud"></canvas><canvas id="map"></canvas><script src="/stdin.js"></script>`)
  }
  const file=files.get(req.url)
  if(!file){res.writeHead(204);return res.end()}
  res.setHeader('Content-Type',req.url.endsWith('.js') ? 'application/javascript' : req.url.endsWith('.wasm') ? 'application/wasm' : 'model/gltf-binary')
  res.end(file)
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))

async function open({compatibility,quality}) {
  const engine=window.engine=await Legion.startEngine(document.querySelector('#world'),quality,compatibility)
  if(quality===0) engine.setHardwareScalingLevel(1/.82)
  engine.resize()
  const renderer=engine.isWebGPU ? (await navigator.gpu.requestAdapter({powerPreference:'high-performance'}))?.info : engine.getGlInfo()
  const start=performance.now()
  for(let i=0;i<30;i++)await new Promise(resolve=>requestAnimationFrame(resolve))
  return {backend:engine.isWebGPU ? 'WebGPU':'WebGL '+engine.webGLVersion,
    idleRafFps:Math.round(3000000/(performance.now()-start))/100,
    renderer:engine.isWebGPU ? [renderer?.vendor,renderer?.architecture,renderer?.device,renderer?.description].filter(Boolean).join(' ') : renderer.renderer,
    resolution:[engine.getRenderWidth(),engine.getRenderHeight()]}
}

async function exercise({target,quality,quick,focus}) {
  const {Sortie,STEP,Battlefield}=Legion
  const game=new Sortie({n:1}), b=game.battle
  const view=window.view=new Battlefield(game,window.engine,document.querySelector('#world'),document.querySelector('#hud'),document.querySelector('#map'),quality)
  const formations=[['talon','talon','galer','wolf','talon','galer'],['warden','warden','gunner','boar','warden','gunner']]
  const recruits=[0,0]
  function replenish() {
    for(let side=0;side<2;side++) while(b.sides[side].count<target/2) {
      // Exercise the same formation steering as the campaign. Alternate roads
      // and rotate unit types independently so both crossings see all roles.
      const k=recruits[side]++, lane=k%2, row=Math.floor(k/2)%4
      const y=3.6+row*5.35+lane*21.4
      const x=(side ? 45:33)+(side ? 1:-1)*(Math.floor(k/8)%17)*1.54
      if(!b.passable(side,x,y)) continue
      const type=formations[side][(Math.floor(k/2)+lane)%6]
      const count=Math.min(type==='wolf'||type==='boar'?5:10,target/2-b.sides[side].count)
      if(!b.deploy(type,side,x,y,count,lane,1+Math.floor(k/2)%4)) throw Error('Population capacity reached')
    }
  }
  replenish()
  view.lens.view(focus?'clash':'map')
  view.lens.update(5)
  await view.prepare()
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  let last=performance.now(), accumulator=0, steps=0,sim=0,submit=0
  const durations=[],living=[],fighting=[],visible=[]
  for (const warm of [true,false]) {
    const start=last=performance.now()
    steps=sim=submit=0
    const limit=quick ? (warm?600:1100) : warm ? 2600:6500
    while(last-start<limit) {
      await frame()
      const now=performance.now()
      const dt=Math.min(.25,(now-last)/1000)
      if(!warm) durations.push(now-last)
      last=now
      accumulator+=dt
      while(accumulator>=STEP) {
        game.advance()
        replenish()
        accumulator-=STEP
        steps++
      }
      const draw=performance.now()
      sim+=draw-now
      // Match the begin/end fence in Babylon's runRenderLoop. WebGPU queues
      // render passes until endFrame, so measuring scene.render alone is invalid.
      window.engine.beginFrame()
      view.render(b.time+accumulator,dt)
      window.engine.endFrame()
      submit+=performance.now()-draw
      if(!warm) {
        living.push(b.sides[0].count+b.sides[1].count)
        let clashes=0
        for(let i=0;i<b.top;i++) if(b.alive[i]&&b.fighting[i]) clashes++
        fighting.push(clashes)
        let models=0
        for(const mesh of view.ctx.scene.meshes) if(mesh.isEnabled()) {
          if(mesh.name.endsWith(' · far')||mesh.name.endsWith(' · mid')) models+=mesh.thinInstanceCount
          if(mesh.name.startsWith('Guard ')) models++
        }
        visible.push(models)
      }
    }
  }
  const fixed=x=>Math.round(x*100)/100
  const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
  const range=values=>[Math.min(...values),fixed(mean(values)),Math.max(...values)]
  const quantile=q=>fixed(durations[Math.min(durations.length-1,Math.floor(q*durations.length))])
  durations.sort((a,b)=>a-b)
  const n=durations.length
  return {target,camera:focus?'clash':'map',frames:n,sampleMs:fixed(mean(durations)*n),
    fps:fixed(1000/mean(durations)),medianMs:quantile(.5),p95Ms:quantile(.95),
    simulationSteps:steps,simulationMsPerStep:fixed(sim/steps),submissionMsPerFrame:fixed(submit/n),
    living:range(living),engaged:range(fighting),drawnIncludingFallen:range(visible),
    deaths:b.sides.map(s=>s.stats.lost),meshes:view.ctx.scene.meshes.length,
    skeletons:view.ctx.scene.skeletons.length}
}
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome',
  args:['--enable-precise-memory-info',...(software ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]})
const report={stamp,browser:browser.version(),platform:process.platform,profile,quick,software,runs:[]}
try {
  for(const compatibility of requested) {
    const page=await browser.newPage({viewport:{width:profile.width,height:profile.height}})
    const errors=new Set()
    page.on('pageerror',e=>{console.error(e.message);errors.add(e.message.slice(0,400))})
    page.on('console',msg=>{
      if(quick && msg.type()==='warning') console.warn(msg.text().slice(0,420))
      if(msg.type()==='error'||msg.text().includes('GPUValidationError')) {
        const issue=msg.text().slice(0,400)
        if(!errors.has(issue) && errors.size<8) console.error(issue)
        errors.add(issue)
      }
    })
    const session=await page.context().newCDPSession(page)
    const heap=async()=>{
      await session.send('HeapProfiler.collectGarbage')
      return Math.round((await session.send('Runtime.getHeapUsage')).usedSize/10485.76)/100
    }
    await page.goto('http://127.0.0.1:'+server.address().port+'/')
    const device=await page.evaluate(open,{compatibility,quality:profile.quality})
    console.log(device)
    if(!compatibility && device.backend!=='WebGPU') {
      await page.close()
      console.log('WebGPU unavailable')
      continue
    }
    const run={...device,heapBeforeMiB:await heap(),cases:[]}
    report.runs.push(run)
    for(const target of (quick ? [500,3000]:[500,1000,2000,3000])) {
      for(const focus of [false,true]) {
        const record=await page.evaluate(exercise,{target,quality:profile.quality,quick,focus})
        record.heapLiveMiB=await heap()
        if(target===3000 || quick) await page.screenshot({path:'test-results/flying-dragon-'+(compatibility?'gl':'gpu')+'-'+target+'-'+record.camera+'.jpg',quality:92})
        record.scenesLeft=await page.evaluate(()=>{window.view.dispose();window.view=null;return window.engine.scenes.length})
        record.heapAfterMiB=await heap()
        if(record.scenesLeft!==0 || !record.engaged[1] || !record.drawnIncludingFallen[1]) throw Error('Invalid sample '+JSON.stringify(record))
        console.log(record)
        run.cases.push(record)
      }
    }
    await page.evaluate(()=>{window.engine.dispose();window.engine=null})
    run.heapAfterEngineMiB=await heap()
    run.errors=[...errors]
    if(errors.size)process.exitCode=1
    await page.close()
  }
  await writeFile(out,JSON.stringify(report,null,2)+'\n')
} finally {
  await browser.close()
  server.close()
}
