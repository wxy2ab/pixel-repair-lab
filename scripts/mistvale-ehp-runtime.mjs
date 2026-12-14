import {M,dir as archive,mix,lesson} from './mistvale-strategy-runtime.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
for(const name of ['strategy-calibration','ehp-armor','ehp-threat','ehp-value','ehp-potential','ehp-investment','ehp-actions'])await import('../games/mistvale/'+name+'.js')
export const dir=new URL('../training/mistvale/ehp-v1/',import.meta.url)
export {M,archive,mix,lesson}
export function runs(split,hashes={}){
  const hash=createHash('sha256')
  const jobs=JSON.parse(readFileSync(new URL('splits.json',dir))).filter(j=>j.split===split)
  const data=jobs.flatMap(({file,start})=>{
    const bytes=gunzipSync(readFileSync(new URL(file,dir)))
    hash.update(bytes)
    const rows=bytes.toString().trimEnd().split('\n').map(x=>JSON.parse(x))
    if(rows.length!==50||rows.some((row,i)=>row.index!==start+i))throw Error('Bad shard '+file)
    return rows
  })
  hashes[split]=hash.digest('hex')
  return data
}
export function save(file,body){
  if(process.argv.includes('--verify')){
    if(readFileSync(file,'utf8').replaceAll('\r\n','\n')!==body)throw Error('Different result '+file)
  }else if(process.argv.includes('--write'))writeFileSync(file,body)
}
