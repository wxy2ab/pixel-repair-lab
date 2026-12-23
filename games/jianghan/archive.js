import {decode} from './saves.js'

// A chapter never contains the surrounding archive. Chunk the base64 so file
// validation can retain the same string length limit for all imported data.
export async function compressStart(record){
  if(!globalThis.CompressionStream||!globalThis.DecompressionStream)return
  const text=JSON.stringify({...record,archive:undefined})
  const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  const data=[]
  for(let offset=0;offset<bytes.length;offset+=24576){
    data.push(btoa(String.fromCharCode(...bytes.subarray(offset,offset+24576))))
  }
  return {month:record.s.month,data}
}
export async function recoverStart(archive,month,s){
  const slot=archive.find(v=>v.month===month)
  const bad=()=>Error('无法恢复该月 / Cannot recover this month')
  if(!slot||!globalThis.DecompressionStream)throw bad()
  const compressed=slot.data.map(v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0)))
  const reader=new Blob(compressed).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks=[]
  let total=0
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    total+=value.byteLength
    if(total>8*1024*1024){await reader.cancel();throw bad()}
    chunks.push(value)
  }
  const data=decode(await new Blob(chunks).text())
  if(data.s.phase!=='plan'||data.s.month!==month||data.orders.length||data.archive||
     ['scenario','seed','player','classic'].some(k=>data.s[k]!==s[k]))throw bad()
  data.archive=archive.filter(v=>v.month<=month)
  data.s.gameId=Date.now().toString(36)
  return data
}
export function addChapter(archive,chapter){
  if(!chapter)return archive
  const next=[...archive.filter(v=>v.month<chapter.month),chapter]
  let size=0
  // Bound free play and leave room in the file envelope for tactical states.
  for(let i=next.length-1;i>=0;i--){
    size+=next[i].data.reduce((v,x)=>v+x.length,0)
    if(size>10*1024*1024||i<next.length-120)return next.slice(i+1)
  }
  return next
}
