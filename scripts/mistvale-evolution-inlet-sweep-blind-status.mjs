// Read only completed filenames until the primary comparison is sealed.
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const key='3d65fe9bdf2bf4d01d6631ca96b0f903526d15f86199d791f695e6fd7a2843c7'
const dir=fileURLToPath(new URL('../training/mistvale/evolution/inlet-sweep-blind/'+key+'/',import.meta.url))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const read=k=>JSON.parse(readFileSync(join(dir,k+'.json'),'utf8'))
export function progress(){
  const plan=read('plan'),found=new Set(readdirSync(join(dir,'games')))
  assert.equal(digest(plan),key)
  const tasks=plan.maps.map(t=>[t.i+'-all-base.json.gz',...t.seats.map(k=>t.i+'-'+k+'-raid.json.gz')])
  const target=tasks.flat().length,done=tasks.flat().filter(f=>found.has(f)).length
  const complete=tasks.filter(t=>t.every(f=>found.has(f))).length
  const status={done,target,completeMaps:complete,maps:tasks.length,sealed:existsSync(join(dir,'summary.json'))}
  if(!status.sealed)return status
  const s=read('summary'),rows=read('rows'),games=read('games')
  assert.deepEqual([s.key,s.hash,s.games,s.n,s.prior,done],[key,digest(rows),digest(games),target,digest(read('prior')),target])
  const net=plan.maps.map(m=>rows.filter(t=>t.i===m.i).reduce((n,t)=>n+Number(t.results.raid.win)-Number(t.results.base.win),0))
  const better=net.filter(x=>x>0).length,worse=net.filter(x=>x<0).length
  return {...status,commands:s.commands,better,worse,equal:net.length-better-worse,all:s.all}
}
if(import.meta.main){
  do{
    const state=progress()
    console.log(JSON.stringify(state))
    if(state.sealed||!process.argv.includes('--follow'))break
    await wait(60000)
  }while(true)
}
