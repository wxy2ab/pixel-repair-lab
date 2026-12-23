import {chromium} from '@playwright/test'
import {fileURLToPath} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const root=new URL('../../test-results-jianghan/',import.meta.url)
await mkdir(root,{recursive:true})
const out=fileURLToPath(root)
const browser=await chromium.launch(process.env.JIANGHAN_BROWSER?{channel:process.env.JIANGHAN_BROWSER}:process.platform==='win32'?{channel:'chrome'}:{})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('dialog',d=>d.accept())
 page.setDefaultTimeout(12000)
 const click=async act=>page.locator('[data-act="'+act+'"]:visible').last().click()
 const panel=()=>page.locator('.sheet-body:visible')
 const check=async name=>{
   const overflow=await panel().evaluateAll(items=>items.map(i=>i.scrollWidth-i.clientWidth))
   assert.ok(!overflow.some(n=>n>4),name+' overflow '+overflow)
   await page.screenshot({path:out+name+'.jpg',quality:91,animations:'disabled'})
   assert.deepEqual(errors,[])
 }
 await page.goto(new URL('../../release/江汉春秋.html',import.meta.url).href)
 await click('new')
 await click('begin')
 await check('growth-original')
 await click('tab:build')
 await check('growth-choices')
 await click('economy:start:build:hall:-')
 await click('close')
 await page.locator('[data-structure="hall"] .scaffold').waitFor({state:'visible'})
 await page.locator('#notice').waitFor({state:'hidden'})
 await check('growth-building')
 for(let i=1;i<=3;i++){
   await click('tab:plan')
   await click('advance')
   await page.locator('[data-page="report"]').waitFor()
   if(i!==3)await click('close')
 }
 await click('skyline:C01')
 await page.locator('.sky-view [data-structure="hall"][data-tier="2"]').waitFor()
 await check('growth-finished')
 await click('viewcity:old')
 assert.equal(await page.locator('.sky-view [data-structure="hall"]').count(),0)
 await click('viewcity:now')
 await click('structure:hall')
 await check('growth-next')
 await click('close')
 await page.reload()
 await click('load:current')
 await page.locator('.town [data-tier="2"][data-structure="hall"]').waitFor()
 await check('growth-after')
 await click('tab:goal')
 await check('growth-rivals')
 await click('close')
 await click('tab:build')
 await click('tab:skyline')
 for(const [width,height] of [[390,844],[667,375],[320,660]]){
   await page.setViewportSize({width,height})
   await check('growth-'+width)
 }
 console.log('Purchased prefecture, checked 3 monthly settlements, original/current comparison, inspector and reload')
 await page.setViewportSize({width:1080,height:1020})
 // Inspect the transparency, atlas indexing and type of all 60 cells.
 const names=Array.from({length:5},(_,i)=>new URL('art/blocks'+(i+1)+'.webp',import.meta.url).href)
 await page.evaluate(async names=>{
   document.querySelector('dialog').close()
   const app=document.querySelector('main')
   app.innerHTML=''
   app.style.cssText='display:grid;grid-template-columns:repeat(2,1fr);grid-auto-rows:338px;background:#162e2a;gap:2px'
   const imgs=names.map(src=>{
     const img=new Image();img.src=src;img.style.cssText='width:100%;height:100%;object-fit:contain'
     app.append(img)
     return img
   })
   await Promise.all(imgs.map(i=>i.decode()))
 },names)
 await page.screenshot({path:out+'growth-atlas.jpg',quality:85})
}finally{await browser.close()}
