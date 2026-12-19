// Label exact public observations after feature computation. Store complete
// rotations by map. Feature extraction and deployment share field().
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {root as source,read,labels} from './mistvale-evolution-inlet-tide-archive.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {field,point} from './mistvale-evolution-inlet-tide-field.mjs'
const revision=version(['ahead','field','board','archive'].map(a=>'mistvale-evolution-inlet-tide-'+a+'.mjs').concat('mistvale-evolution-inlet-hex-plane.mjs'))
const eq=assert.deepEqual
export const root=join(home,'tide-ahead',revision)
export function generate(index){
  const rows=[],src=get(source,'batch-'+index)
  for(const m of read(index)){
    const last=[]
    for(const t of m.views){
      const {seat,x,offset}=t
      const features=field(x,last[seat])
      last[seat]=features.map(a=>a.mem)
      const results=labels(t,m.events)
      const target=results.map((r,j)=>{
        if(r.first)assert.ok(r.first.turn>=1&&r.first.turn<=5)
        const {refs,x,size,mem,meet,path}=features[j]
        return {refs,x,size,mem,meet,path,hits:r.hits,other:r.other,out:r.out,lord:r.lord,
          at:r.first?point(r.first.at,t.x.w):null,time:r.first?.turn??null}
      })
      rows.push({i:m.i,seat,n:x.groups.length,r:x.round,offset,terrain:m.terrain,link:m.link,target})
    }
  }
  eq(rows.length,src.n)
  return {revision,source:src.key,index,rows}
}
export function data(index){
  const p=packed(join(root,index+'.json.gz')),r=get(root,'page-'+index)
  eq([digest(p),p.revision,p.index,p.source],[r.key,revision,index,get(source,'batch-'+index).key])
  return p.rows
}
export async function run(verify=false,follow=false){
  const release=verify?()=>{}:lock(root)
  try{
    const plan={revision,source:source.split(/[\\/]/).at(-1),split:'search',train:[184,200],cal:[201,204],test:[205,210]}
    save(root,'plan',plan,verify)
    console.log(root)
    const pages=[],seen=new Set()
    while(pages.length<27){
      for(let i=184;i<=210;i++){
        if(seen.has(i)||!existsSync(join(source,'batch-'+i+'.json')))continue
        if(!verify&&existsSync(join(root,'STOP')))return
        const file=join(root,i+'.json.gz'),exists=existsSync(file)
        if(verify)assert.ok(exists)
        const p=exists&&!verify?packed(file):generate(i)
        if(!exists)compress(file,p)
        const page={index:i,key:digest(p),n:p.rows.length,pairs:p.rows.reduce((v,t)=>v+t.target.length,0)}
        save(root,'page-'+i,page,verify)
        eq(data(i).length,page.n)
        seen.add(i);pages.push(page)
        console.log(JSON.stringify(page))
      }
      if(pages.length<27){
        if(verify||!follow)throw Error('Awaiting source pages')
        if(existsSync(join(root,'STOP')))return
        await sleep(8000)
      }
    }
    pages.sort((a,b)=>a.index-b.index)
    save(root,'summary',{plan:digest(plan),pages,n:pages.reduce((v,t)=>v+t.n,0),pairs:pages.reduce((v,t)=>v+t.pairs,0)},verify)
  }finally{release()}
}
if(import.meta.main)await run(process.argv.includes('--verify'),process.argv.includes('--follow'))
