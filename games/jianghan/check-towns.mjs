import {newGame,advance} from './engine.js'
import {architecture,cityArt} from './skyline.js'
import {chromium} from '@playwright/test'
import {fileURLToPath} from 'node:url'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Use snapshots of a regular AI campaign, without injecting buildings or money.
const s=newGame({auto:true,scenario:'standard',seed:2})
const towns=['C01','C13','C16','C19']
const views=[]
for(let n=0;n<=30;n++){
 if(n>0)advance(s)
 if([0,4,12,30].includes(n))views.push({n,cities:structuredClone(s.cities)})
}
const out=fileURLToPath(new URL('../../test-results-jianghan/',import.meta.url))
await mkdir(out,{recursive:true})
const browser=await chromium.launch(process.env.JIANGHAN_BROWSER?{channel:process.env.JIANGHAN_BROWSER}:process.platform==='win32'?{channel:'chrome'}:{})
try{
 const page=await browser.newPage({viewport:{width:1648,height:1072},reducedMotion:'reduce'})
 const html=(view,cid)=>{
   const c=view.cities[cid]
   const change=Object.values(c.buildings).reduce((sum,tier)=>sum+tier,0)-8
   return '<section><div class="row"><b>'+c.name+'</b>'+(view.n?'经过 '+view.n+' 个月':'开局原貌')+'<span class="push">已建 '+Object.keys(c.buildings).length+' 处　新增及升级 '+change+' 次</span></div>'+
    '<div class="sky-view '+cityArt(c)+'">'+architecture(c)+'</div></section>'
 }
 const style='<style>body{background:#0b201f;color:#e4d4b5;display:grid;grid-template-columns:1fr 1fr;align-content:start;padding:16px;gap:12px 16px}section{min-width:0}section .row{height:61px;margin:0 6px;font-size:20px}b{font:600 28px KaiTi,serif;color:#f5cf87;letter-spacing:2px}.push{color:#c1c7b4;font-size:16px}.sky-view{width:800px;height:450px}.sky-view.original{background-size:100% 100%}</style>'
 await page.route('**/*',async route=>{
   const file=new URL(route.request().url()).pathname.slice(1)
   if(!file)return route.fulfill({contentType:'text/html',body:'<!doctype html><title>City</title>'})
   if(!/^(?:[a-z]+\.css|art\/[a-z0-9]+\.webp)$/.test(file))return route.abort()
   return route.fulfill({contentType:file.endsWith('css')?'text/css':'image/webp',body:await readFile(new URL(file,import.meta.url))})
 })
 await page.goto('https://city.test/')
 for(const [name,panels] of [['timeline',views.map(v=>html(v,'C01'))],['development',towns.map(c=>html(views[3],c))]]){
   await page.setContent('<!doctype html><html lang="zh-CN"><head>'+
     ['game','locality','skyline'].map(k=>'<link rel="stylesheet" href="'+k+'.css">').join('')+style+'</head><body>'+panels.join('')+'</body></html>')
   const sizes=await page.evaluate(async()=>{
     const pics=new Set(Array.from(document.querySelectorAll('.structure,.sky-view'),e=>getComputedStyle(e).backgroundImage.slice(5,-2)))
     await Promise.all([...pics].map(async src=>{const i=new Image();i.src=src;await i.decode()}))
     return document.querySelectorAll('.sky-building').length
   })
   assert.ok(sizes>=5)
   await page.screenshot({path:out+name+'.jpg',quality:93})
   console.log(name,sizes)
 }
 if(process.argv.includes('--all')){
   await page.setViewportSize({width:1536,height:1475})
   const ids=Object.keys(views[3].cities)
   for(let k=0;k<ids.length;k+=15){
     const cells=ids.slice(k,k+15).map(id=>{
       const c=structuredClone(views[3].cities[id])
       const added=['canal','clinic','academy','tavern','dock','watch','recruit']
       c.buildings=Object.fromEntries([...Object.keys(views[0].cities[id].buildings),...added].map(key=>[key,2]))
       c.lots=Object.fromEntries(added.map((key,i)=>[key,i+1]))
       c.project=null
       return '<div class="sky-view '+cityArt(c)+'">'+architecture(c)+'<b style="position:relative;background:#0008">'+id+'</b></div>'
     })
     await page.setContent('<!doctype html><body>'+['game','locality','skyline'].map(key=>'<link rel="stylesheet" href="'+key+'.css">').join('')+
       '<style>body{background:#041515;color:white;display:grid;grid-template-columns:repeat(3,1fr);align-content:start;gap:4px}.sky-view{width:100%}.sky-view.original{background-size:100% 100%}</style>'+cells.join(''))
     await page.screenshot({path:out+'lots-'+k+'.jpg',quality:90})
   }
 }
}finally{await browser.close()}
