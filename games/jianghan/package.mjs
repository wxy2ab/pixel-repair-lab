import {build} from 'esbuild'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const root=new URL('./',import.meta.url)
const read=(name,encoding='utf8')=>readFile(new URL(name,root),encoding)
const out=new URL('../../release/',root)
const bundle=await build({entryPoints:[fileURLToPath(new URL('game.js',root))],bundle:true,format:'iife',target:'es2020',write:false,minify:true})
let html=await read('index.html')
const art=new Map()
for(const [tag,name] of html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)){
  let css=await read(name)
  for(const [token,file,key] of new Map(Array.from(css.matchAll(/url\((art\/([\w-]+)\.webp)\)/g),m=>[m[0],m])).values()){
    // Only the title repeats. Inline larger panoramas directly, since
    // CSS custom properties have a size limit in some browsers.
    if(key==='title'){
      art.set(key,file)
      css=css.replaceAll(token,'var(--jh-art-'+key+')')
    }else{
      const data=await read(file,'base64')
      css=css.replaceAll(token,()=> 'url(data:image/webp;base64,'+data+')')
    }
  }
  html=html.replace(tag,()=>'<style>'+css+'</style>')
}
const urls=await Promise.all(Array.from(art,async ([key,file])=>'--jh-art-'+key+':url(data:image/webp;base64,'+await read(file,'base64')+');'))
html=html.replace('</head>',()=>'<style>:root{'+urls.join('')+'}</style></head>')
const code=bundle.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
html=html.replace('<script type="module" src="game.js"></script>','').replace('</body>',()=>'<script>'+code+'</script></body>')
await mkdir(out,{recursive:true})
const dest=new URL('江汉春秋.html',out)
await writeFile(dest,html)
console.log(fileURLToPath(dest),Math.round(Buffer.byteLength(html)/1024)+' KiB')
