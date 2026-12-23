// Format conversion only. Preserve every pixel position in the source atlases.
import {chromium} from '@playwright/test'
import {readdir,stat,writeFile} from 'node:fs/promises'
const dir=new URL('art/',import.meta.url)
const browser=await chromium.launch(process.env.JIANGHAN_BROWSER?{channel:process.env.JIANGHAN_BROWSER}:process.platform==='win32'?{channel:'chrome'}:{})
try {
 const page=await browser.newPage()
 for(const file of (await readdir(dir)).filter(f=>f.endsWith('.png'))){
   const from=new URL(file,dir), out=new URL(file.replace('.png','.webp'),dir)
   if((await stat(out).catch(()=>null))?.mtimeMs>=(await stat(from)).mtimeMs)continue
   await page.goto(from.href)
   const src=await page.evaluate(async()=>{
     const img=document.images[0]
     await img.decode()
     const canvas=document.createElement('canvas')
     canvas.width=img.naturalWidth
     canvas.height=img.naturalHeight
     canvas.getContext('2d').drawImage(img,0,0)
     return canvas.toDataURL('image/webp',0.91)
   })
   if(!src.startsWith('data:image/webp;base64,'))throw Error('WebP unavailable for '+file)
   const bytes=Buffer.from(src.split(',')[1],'base64')
   await writeFile(out,bytes)
   console.log(file,Math.round(bytes.length/1024)+' KiB')
 }
} finally {await browser.close()}
