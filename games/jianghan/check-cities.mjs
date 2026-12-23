import {chromium} from '@playwright/test'
import {readFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const out=fileURLToPath(new URL('../../test-results-jianghan/',import.meta.url))
await mkdir(out,{recursive:true})
const browser=await chromium.launch(process.env.JIANGHAN_BROWSER?{channel:process.env.JIANGHAN_BROWSER}:process.platform==='win32'?{channel:'chrome'}:{})
try {
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 const mime={json:'application/json',css:'text/css',js:'text/javascript',webp:'image/webp',html:'text/html'}
 await page.route('**/*',async route=>{
   const key=new URL(route.request().url()).pathname.slice(1)||'index.html'
   if(!/^design\/v6-prior\/(examples|coverage|F2|F4)\.json$/.test(key)&&
     !/^(art\/|design\/proofs\/)?[\w-]+\.(css|js|webp|html|json)$/.test(key))return route.abort()
   const file=await readFile(new URL(key,import.meta.url)).catch(()=>null)
   if(!file){errors.push('Missing '+key);return route.abort()}
   return route.fulfill({body:file,contentType:mime[key.split('.').pop()]})
 })
 await page.goto('https://jianghan.test/')
 await page.locator('[data-act="new"]').waitFor()
 const samples=['C01','C02','C05','C07','C13','C16','C19','C22','C27']
 const collisions={}
 for(const [width,height] of [[1366,768],[1024,768],[768,1024],[390,844],[844,390],[320,660],[667,375]]){
   await page.setViewportSize({width,height})
   for(const lang of ['zh','en']){
     const overlaps=await page.evaluate(async lang=>{
       const {scene}=await import('./scenes.js'),{newGame}=await import('./engine.js')
       const s=newGame({lang})
       document.documentElement.lang=lang
       // Display each city as a player-held settlement to check its landmarks.
       window.town=cid=>{
         s.cities[cid].owner=s.player
         document.getElementById('app').innerHTML=scene(s,{cid,map:false,zoom:1,orders:[]},true)
         const v=document.querySelector('.town')
         v.scrollLeft=v.scrollWidth*.49-v.clientWidth/2
       }
       const result=[]
       for(const cid of Object.keys(s.cities)){
         window.town(cid)
         const fixed=Array.from(document.querySelectorAll('.ventures button,.city-switch,.district-link,.inbox,.hud,.bar'))
         const moving=Array.from(document.querySelectorAll('.plaque'))
         if(moving.length!==8||fixed.length!==8)throw Error('Invalid controls at '+cid)
         const items=moving.concat(fixed)
         const rects=items.map(el=>el.getBoundingClientRect())
         for(const [i,a] of rects.entries())for(let j=i+1;j<rects.length;j++){
           const b=rects[j]
           const x=Math.min(a.right,b.right,innerWidth)-Math.max(a.left,b.left,0)
           const y=Math.min(a.bottom,b.bottom,innerHeight)-Math.max(a.top,b.top,0)
           if(x>3&&y>3)result.push([cid,items[i].className||'venture',items[j].className||'venture',Math.round(x),Math.round(y)])
         }
       }
       return result
     },lang)
     if(overlaps.length)collisions[width+lang]=[overlaps.length,...overlaps.slice(0,3)]
     if(lang==='zh'&&!process.env.JIANGHAN_LAYOUT_ONLY)for(const cid of width===1366?samples:['C01']){
       await page.evaluate(async cid=>{
         window.town(cid)
         const img=new Image()
         img.src=getComputedStyle(document.querySelector('.town-art')).backgroundImage.slice(5,-2)
         await img.decode().catch(()=>{throw Error('Missing panorama '+cid)})
       },cid)
       await page.screenshot({path:out+width+'-'+cid+'.jpg',quality:90,animations:'disabled'})
     }
   }
 }
 if(!process.env.JIANGHAN_LAYOUT_ONLY){
   await page.setViewportSize({width:1350,height:2250})
   await page.evaluate(async()=>{
     const {cityArt}=await import('./districts.js'),{D}=await import('./core.js')
     const {cityType,landmark}=await import('./locality.js')
     const app=document.querySelector('#app')
     app.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:3px;background:#0e2222'
     document.documentElement.lang='zh'
     const lang={lang:'zh'}
     app.innerHTML=D.cities.map(c=>{
       const city={id:c.city}
       return '<section style="display:flex;align-items:end" class="local-banner '+cityArt(city)+'"><div style="padding:40px 12px 9px"><h3 class="gold">'+c.name+'　'+landmark(lang,city)+'</h3>'+cityType(lang,city)+'</div></section>'
     }).join('')
     await Promise.all(Array.from(app.children,el=>{
       const img=new Image()
       img.src=getComputedStyle(el).backgroundImage.slice(5,-2)
       return img.decode()
     }))
   })
   await page.screenshot({path:out+'gazetteer.jpg',quality:91,animations:'disabled'})
 }
 if(Object.keys(collisions).length)console.log(JSON.stringify(collisions))
 assert.equal(Object.keys(collisions).length,0,'Click targets overlap')
 assert.deepEqual(errors,[])
 console.log('27 cities × 2 languages × 7 viewports passed')
} finally {await browser.close()}
