// Packs the player of rounds 6 and 7 into one classic script for the web game.
//   node scripts/build-mistvale-rival.mjs          writes games/mistvale/rival.js
//   node scripts/build-mistvale-rival.mjs --check  fails if that file is not what the sources give
//
// The player is spread over modules that also train, store and review in Node.
// None of them may be edited, because the ids of the experiments depend on
// their bytes. So this script cuts out the declarations that play, and leaves
// away the engine files, which the page has loaded already. A cut whose markers
// are gone or are no longer unique stops the build.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const dir=dirname(fileURLToPath(import.meta.url)),games=join(dir,'../games/mistvale'),out=join(games,'rival.js')
const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n'),text=k=>read(join(dir,k))
const sha=x=>createHash('sha256').update(x).digest('hex')
function cut(source,from,to){
  const i=source.indexOf(from),j=to?source.indexOf(to,i+1):source.length
  assert.ok(i>=0&&j>i,'Missing marker '+from)
  return source.slice(i,j)
}
function replace(source,old,value){
  const i=source.indexOf(old)
  assert.ok(i>=0&&i===source.lastIndexOf(old),'Missing or repeated marker '+old)
  return source.slice(0,i)+value+source.slice(i+old.length)
}

const p='mistvale-',e=p+'evolution-',league=p+'rl-league-'
// Shoal has been packed for a browser before. Its bundler knows which part of the mixed modules plays.
const {isolate,allow}=new Function('assert',cut(text(e+'inlet-shoal-web-bundle.mjs'),'const allow=','export async function')+
  '\nreturn {isolate,allow}')(assert)
// The hot-seat engine with snapshots, which mistvale-v136-forks.mjs makes with a hook of the module loader.
const forkSource=new Function(cut(text(p+'v136-forks.mjs'),'const methods=','const hook=')+'\nreturn forkSource')()
// For the page the engine also has to tell in whose frame an event was written, since every turn of the board renames
// the sides, and has to show the board to a player who is not to move.
const frames=`
  const frames=new WeakMap()
  function mark(events){
    for(const e of events??[])if(!frames.has(e))frames.set(e,s.seat)
    return events
  }
  function face(seat){
    const point=snapshot(),to=s.seat
    rotate(seat)
    const v=structuredClone(s)
    restore(point)
    v.side=(to-seat+sides)%sides
    return v
  }
  return {face,frame:e=>frames.get(e),snapshot,restore,`
const engine=[['M.wildTurn(s,events)','M.wildTurn(s,events);mark(events)'],
  ["events.push(...M.act(s,{kind:'end'}))","events.push(...mark(M.act(s,{kind:'end'})))"],
  ['const events=M.act(s,a)','const events=mark(M.act(s,a))'],
  ['  return {snapshot,restore,',frames.slice(1)]]
  .reduce((source,[old,value])=>replace(source,old,value),forkSource(text(p+'free-for-all.mjs')))

// The player without the operations of the trials. New maps have no registered terrain.
let player=text(league+'player-worker.mjs')
player=[...player.split('\n').filter(l=>/^import .* from '\.\//.test(l)&&!/ladder-arena-game|rl-arena|league-chances/.test(l)),
  `import assert from 'node:assert/strict'`,`import '../games/mistvale/even-match.js'`,`import '../games/mistvale/supply-rules.js'`,
  `const same=()=>{throw Error('Only the trials compare boards')}`,
  replace(replace(cut(player,'export const FAST=','const networks='),
    `  assert.equal(digest(M.mapOf(view()).tiles),m.terrain,'Terrain differs from the registered map')\n`,''),
  'return {group,start,g,','return {group,start,g,opening,fresh,')].join('\n')

// The modules of which only a part is wanted. Every other module goes in as it is.
const parts={
  [p+'v13-auto-search.mjs']:`import {M} from './mistvale-v1312-runtime.mjs'\nimport '../games/mistvale/v13-auto-policy.js'\nexport {M}\n`+
    cut(text(p+'v13-auto-search.mjs'),'export const empty=','const sum='),
  [p+'v136-forks.mjs']:`import {M} from './mistvale-free-for-all.mjs'\nexport {createFFA,remnant} from './forked-ffa.mjs'\nexport {M}\n`,
  'forked-ffa.mjs':engine,
  [e+'beacon-orders.mjs']:cut(text(e+'beacon-orders.mjs'),'export function checked(','export function match('),
  [e+'rescue.mjs']:`import {digest} from 'shim:sha'\nexport const traceHash=trace=>digest(trace.map(a=>JSON.stringify(a)+'\\n').join(''))\n`,
  [e+'inlet-purse-data.mjs']:`import {digest as sha} from 'shim:sha'\nexport const digest=x=>sha(JSON.stringify(x))\n`,
  [e+'inlet-flow.mjs']:cut(text(e+'inlet-flow.mjs'),'export function domain(','const sum='),
  [e+'cairn-public.mjs']:`import {installDelta} from './mistvale-evolution-delta-parity.mjs'\n`+
    cut(text(e+'cairn-public.mjs'),'export function observer(','export function fight('),
  [e+'runtime.mjs']:cut(text(e+'runtime.mjs'),'import {M} from','import {policyModules}')+
    cut(text(e+'runtime.mjs'),"import './mistvale-evolution-limit.mjs'",'const order=')+cut(text(e+'runtime.mjs'),'const installed='),
  [league+'player-worker.mjs']:player
}
// The runtimes load the files of the engine one after the other. As plain imports they keep that order, and the
// bundler can tell which files a player needs.
function flat(name,source){
  if(name===p+'ehp-runtime.mjs')source="import {M} from './mistvale-strategy-runtime.mjs'\n"+
    cut(source,"for(const name of ['strategy-calibration'",'export const dir=')+'export {M}\n'
  if(name===p+'strategy-runtime.mjs')source=cut(source,'const names=','export const dir=')
  if(/-lessons\.mjs$/.test(name))source=cut(source,'import ','export const dir=')
  const list=source.match(/const (?:modules|names)=(\[[^\]]+\])/)?.[1]
  source=source.replace(/for\s*\(const (\w+) of (\[[^\]]+\]|modules|names)\)\s*await import\('([^']+)'\+(\w+)\+'([^']+)'\)/g,
    (_,k,names,before,k2,after)=>{
      assert.equal(k,k2)
      return new Function('return '+(names.startsWith('[')?names:list))().map(x=>`import '${before}${x}${after}'`).join('\n')
    })
    .replace(/await import\('([^']+)'\)/g,"import '$1'")
    .replace(/^export const dir=.*$/gm,'').replace(/^export \{dir\}.*$/gm,'')
    .replace(/\{M,dir\}/g,'{M}').replace(/^export \{([^}]*)\bdir\b,?([^}]*)\}/gm,'export {$1$2}')
  assert.doesNotMatch(source,/await import|new URL/,name)
  return source
}
const shims={
  'node:assert/strict':`
const fail=m=>{throw Error(typeof m==='string'?m:'Assertion failed')}
const assert=(x,m)=>{if(!x)fail(m)}
assert.ok=assert
assert.fail=fail
assert.equal=(a,b,m)=>{if(!Object.is(a,b))fail(m)}
assert.deepEqual=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))fail(m)}
export default assert`,
  // SHA-256, so that a playout has the same name here as in the records of the trials.
  'shim:sha':`
const K=[],H=[],root=x=>(x-Math.floor(x))*2**32|0
for(let n=2;K.length<64;n++){
  let prime=true
  for(let f=2;f*f<=n&&prime;f++)prime=n%f>0
  if(!prime)continue
  if(H.length<8)H.push(root(n**.5))
  K.push(root(n**(1/3)))
}
const turn=(x,...by)=>by.reduce((a,n)=>a^(x>>>n|x<<32-n),0)
export function digest(text){
  const bytes=new TextEncoder().encode(text),n=bytes.length,data=new Uint8Array(n+72>>6<<6),view=new DataView(data.buffer)
  data.set(bytes)
  data[n]=128
  view.setUint32(data.length-8,Math.floor(n/2**29))
  view.setUint32(data.length-4,n<<3)
  const h=H.slice(),w=new Int32Array(64)
  for(let o=0;o<data.length;o+=64){
    for(let i=0;i<16;i++)w[i]=view.getInt32(o+4*i)
    for(let i=16;i<64;i++)w[i]=w[i-16]+(turn(w[i-15],7,18)^w[i-15]>>>3)+w[i-7]+(turn(w[i-2],17,19)^w[i-2]>>>10)
    let [a,b,c,d,e,f,g,k]=h
    for(let i=0;i<64;i++){
      const x=k+turn(e,6,11,25)+(e&f^~e&g)+K[i]+w[i]|0,y=turn(a,2,13,22)+(a&b^a&c^b&c)|0
      ;[k,g,f,e,d,c,b,a]=[g,f,e,d+x|0,c,b,a,x+y|0]
    }
    ;[a,b,c,d,e,f,g,k].forEach((x,i)=>{h[i]=h[i]+x|0})
  }
  return h.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('')
}`}

const weights=join(dir,'../training/mistvale/rival/shoal.json')
assert.equal(sha(JSON.stringify(JSON.parse(read(weights)))),
  cut(text(e+'inlet-ladder-arena-game.mjs'),"export const release='","'\nexport function").slice(22),'These are not the weights of Shoal')

const needed=new Set()
const result=await build({entryPoints:[join(dir,'mistvale-rival.mjs')],bundle:true,platform:'browser',format:'iife',globalName:'brain',
  target:'es2022',charset:'utf8',write:false,treeShaking:true,legalComments:'none',logLevel:'silent',
  plugins:[{name:'player-only',setup(b){
    b.onResolve({filter:/^(node|shim):/},({path,importer})=>{
      assert.ok(shims[path],basename(importer)+' needs '+path)
      return {path,namespace:'shim'}
    })
    b.onLoad({filter:/.*/,namespace:'shim'},({path})=>({contents:shims[path],loader:'js'}))
    b.onResolve({filter:/^\.\/forked-ffa\.mjs$/},()=>({path:join(dir,'forked-ffa.mjs')}))
    b.onLoad({filter:/\.m?js$/},({path})=>{
      const file=basename(path),short=file.match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1],resolveDir=dirname(path)
      if(resolveDir.endsWith('mistvale')){
        needed.add(file)
        return {contents:'',loader:'js'}
      }
      if(parts[file])return {contents:parts[file],loader:'js',resolveDir}
      const source=read(path)
      if(/^mistvale-(v[0-9a-z]+|strategy|ehp|company)-(runtime|release|lessons)\.mjs$/.test(file))
        return {contents:flat(file,source),loader:'js',resolveDir}
      return {contents:allow.has(short)?isolate(short,source):source,loader:'js',resolveDir}
    })
  }}]})
const code=result.outputFiles[0].text.replace(/^"use strict";\n/,'')
assert.doesNotMatch(code,/<\/script/i)

// Files that a worker has to load first, in the order of the page. The page has no map of Front, which no match uses.
const page=[...read(join(games,'index.html')).matchAll(/<script src="([\w-]+\.js)"><\/script>/g)].map(m=>m[1])
const scripts=page.filter(k=>needed.has(k))
assert.deepEqual([...needed].filter(k=>!page.includes(k)),['front-maps.js'],'The page does not load a file that the player needs')

const file=`// Generated by scripts/build-mistvale-rival.mjs from the player of training rounds 6 and 7. Do not edit.
// MV.rivalScripts names the engine files that a worker needs. MV.rivalBrain() starts the player on first use, so the
// other modes of the game never touch it. The sources and what the parts do: scripts/mistvale-rival.mjs.
;(() => {
'use strict'
const MV=globalThis.MV
MV.rivalScripts=${JSON.stringify(scripts)}
let ready
MV.rivalBrain=()=>ready??=(()=>{
${code}return brain
})()
})()
`
if(process.argv.includes('--check')){
  assert.equal(read(out),file,'games/mistvale/rival.js is out of date. Run node scripts/build-mistvale-rival.mjs')
  console.log('games/mistvale/rival.js is up to date')
}else{
  writeFileSync(out,file)
  console.log('games/mistvale/rival.js',Math.round(file.length/1024)+' KB on top of',scripts.length,'engine files of the page')
}
