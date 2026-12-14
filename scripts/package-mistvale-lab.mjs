// Publish teaching cases from one validation shard only. Selection depends
// on public scenario metadata and size, never teacher or student accuracy.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
const base=new URL('../games/mistvale/',import.meta.url)
const dest=new URL('../release/Mistvale-Lab.html',import.meta.url)
const shard=new URL('../training/mistvale/search-v1/validation-00.jsonl.gz',import.meta.url)
const text=file=>readFile(new URL(file,base),'utf8')
const cases=gunzipSync(await readFile(shard)).toString('utf8').trim().split('\n').map(line=>JSON.parse(line))
const lessons=[]
const count=(name,value)=>lessons.filter(c=>c.meta[name]===value).length
for(const task of ['bridge','finish','focus','screen']){
  for(let race=0;race<6;race++){
    const priority=({meta:m})=>Number(m.task===task)*3-4*count('terrain',m.terrain)-
      2*count('task',m.task)-count('enemyRace',m.enemyRace)
    const options=cases.filter(c=>!lessons.includes(c)&&c.meta.race===race&&
      (c.method==='exact-finish')===(task==='finish'))
    const chosen=options.sort((a,b)=>priority(b)-priority(a)||a.seed-b.seed)[0]
    if(!chosen)throw Error('Not enough validation cases')
    lessons.push(chosen)
  }
}
for(const key of ['race','enemyRace','terrain'])
  if(new Set(lessons.map(c=>c.meta[key])).size!==6)throw Error('Missing '+key)
for(const name of ['units','abilities','engine','search-weights','super-search'])
  await import(new URL(name+'.js',base))
const M=globalThis.MV
M.scenarioMap=s=>s.map
for(const {board,rows,method} of lessons){
  const {tiles,units}=board
  const s={...board,map:{tiles,w:tiles[0].length,h:tiles.length,limit:board.limit},side:0,phase:'playing',villages:{}}
  for(const [action,b,,x] of rows){
    const [id,col,y,target,i]=action
    const from=units.find(u=>u.id===id),to=units.find(u=>u.id===target)
    const a={...from,x:col,y}
    const weapon=M.stats(a).attacks[i]
    const risk=M.exchangeOdds(a,to,M.forecast(s,a,to,weapon))
    if(!Number.isFinite(M.searchValue(x))||x.length!==M.searchModel.width)throw Error('Bad feature vector')
    if(method==='exact-finish'&&Math.abs(b-(to.type==='leader'?200*risk.kill-100:-100))>.00006)
      throw Error('Exact label differs from combat rules')
  }
}
const data='// Generated from validation-00.jsonl.gz by package-mistvale-lab.mjs\n'+
  'globalThis.MV.labCases='+JSON.stringify(lessons)+'\n'
await writeFile(new URL('lab-data.js',base),data)
let html=await text('lab.html')
for(const [tag,file] of html.matchAll(/<script src="([\w-]+\.js)"><\/script>/g)){
  const src=await text(file)
  if(/<\/script/i.test(src))throw Error('Script delimiter in '+file)
  html=html.replace(tag,()=>'<script>\n'+src+'\n</script>')
}
const css=await text('lab.css')
html=html.replace('<link rel="stylesheet" href="lab.css">',()=>'<style>\n'+css+'\n</style>')
const crest=await readFile(new URL('art/crest.svg',base))
html=html.replaceAll('art/crest.svg','data:image/svg+xml;base64,'+crest.toString('base64'))
if(/<script src=|<link rel="stylesheet"/.test(html))throw Error('Unbundled source')
await mkdir(new URL('./',dest),{recursive:true})
await writeFile(dest,html)
console.log(fileURLToPath(dest),lessons.length,'validation examples')
