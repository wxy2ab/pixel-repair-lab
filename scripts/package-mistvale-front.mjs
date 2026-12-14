// Build the standalone field exercise. Embedded assets come from the main
// Mistvale art folder. No server, trial saves or training data are included.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const dir=new URL('../games/mistvale/',import.meta.url)
const out=new URL('../release/Mistvale-Front.html',import.meta.url)
const text=file=>readFile(new URL(file,dir),'utf8')
let page=await text('front.html')
const css=await text('front.css')
page=page.replace('<link rel="stylesheet" href="front.css">',()=>'<style>\n'+css+'\n</style>')
for(const [tag,name] of page.matchAll(/<script src="([\w-]+\.js)"><\/script>/g)){
  const source=await text(name)
  if(/<\/script/i.test(source))throw Error('Script delimiter inside '+name)
  page=page.replace(tag,()=>'<script>\n'+source+'\n</script>')
}
for(const name of ['art/crest.svg','art/clans.png','art/sprites.png']){
  const mime=name.endsWith('.svg')?'image/svg+xml':'image/png'
  const art=await readFile(new URL(name,dir))
  page=page.replaceAll(name,'data:'+mime+';base64,'+art.toString('base64'))
}
if(/<script src=|<link rel="stylesheet"|art\/[\w-]+\.(png|svg)/.test(page))throw Error('Unbundled front resource')
await mkdir(new URL('./',out),{recursive:true})
await writeFile(out,page)
console.log(fileURLToPath(out))
