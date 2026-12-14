// Bundle the arena and only the two assets it uses for offline play.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const root=new URL('../games/mistvale/',import.meta.url)
const out=new URL('../release/Mistvale-Arena.html',import.meta.url)
const text=path=>readFile(new URL(path,root),'utf8')
let page=await text('arena.html')
// Independent, offline replay check. Read data only, never scripts from an
// export. The same entry list drives the browser, the bundle and verification.
if(process.argv[2]==='--verify'){
  const files=process.argv.slice(3)
  if(!files.length)throw Error('Expected --verify <Mistvale-Arena.json> [...]')
  for(const [,path] of page.matchAll(/<script src="([\w-]+\.js)"><\/script>/g)){
    if(!['terrain.js','arena.js'].includes(path))await import(new URL(path,root))
  }
  let accepted=0
  const counts={player:0,tie:0,ai:0}
  for(const [index,file] of files.entries()){
    let report
    try{report=JSON.parse(await readFile(file,'utf8'))}catch{}
    if(!globalThis.MV.arena.verify(report)){
      console.error('Replay mismatch or unreadable export #'+(index+1))
      process.exitCode=1
      continue
    }
    accepted++
    for(const key of Object.keys(counts))counts[key]+=report.tally[key]
  }
  console.log(JSON.stringify({accepted,rejected:files.length-accepted,pairedTrials:counts}))
  process.exit(process.exitCode??0)
}
for(const [tag,path] of page.matchAll(/<script src="([\w-]+\.js)"><\/script>/g)){
  const code=await text(path)
  if(/<\/script/i.test(code))throw Error('Unsafe script delimiter in '+path)
  page=page.replace(tag,()=>'<script>\n'+code+'\n</script>')
}
const css=await text('arena.css')
page=page.replace('<link rel="stylesheet" href="arena.css">',()=>'<style>\n'+css+'\n</style>')
for(const path of ['art/sprites.png','art/crest.svg']){
  const mime=path.endsWith('.svg')?'image/svg+xml':'image/png'
  const bytes=await readFile(new URL(path,root))
  page=page.replaceAll(path,'data:'+mime+';base64,'+bytes.toString('base64'))
}
if(/art\/[\w-]+\.(png|svg)|<script src=|<link rel="stylesheet"/.test(page))throw Error('Unbundled resource')
await mkdir(new URL('./',out),{recursive:true})
await writeFile(out,page)
console.log(fileURLToPath(out))
