import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {pair} from './mistvale-evolution-tempo-direction.mjs'
const revision=version([import.meta.url,'mistvale-evolution-tempo-direction.mjs'])
const input='fa3a622a0a450a85ff0d272b50dba191372fe05db5cdfa9a8d7ef0a9c087d528'
const dir=join(root,'training/mistvale/evolution/tempo-direction',input)
const get=(d,n)=>read(join(d,n+'.json'))
const count=(xs,f)=>xs.filter(f).length
export const names=['press','elsewhere','probe','quiet']
export function profile(rows){
  const matrix=Object.fromEntries(names.map(x=>[x,Object.fromEntries(names.map(y=>[y,count(rows,t=>t.a.label===x&&t.b.label===y)]))]))
  const n=rows.length
  let expected=0,constant=0
  const same=count(rows,t=>t.a.label===t.b.label)
  // Chance agreement under independent draws within player count.
  for(const items of Map.groupBy(rows,t=>t.players).values()){
    let mode=names[0],max=-1
    for(const name of names){
      const a=count(items,t=>t.a.label===name),b=count(items,t=>t.b.label===name)
      expected+=a*b/items.length
      if(a>max){mode=name;max=a}
    }
    constant+=count(items,t=>t.b.label===mode)
  }
  const equivalent=k=>count(rows,t=>!!t.a[k]&&t.a[k]===t.b[k])
  return {n,same,expected,constant,first:equivalent('first'),actions:equivalent('actions'),
    focus:equivalent('focus'),sameButChanged:count(rows,t=>t.a.label===t.b.label&&t.a.first!==t.b.first),
    kappa:n>expected?(same-expected)/(n-expected):null,matrix}
}
const firstHit=e=>e&&digest([e.round,e.actor,e.defender,e.from,e.to,e.action])
export function report(rows){
  const groups=rows.flatMap(t=>t.groups.map(g=>({...g,players:t.players})))
  const both=rows.filter(t=>t.incoming.every(Boolean)),same=both.filter(t=>t.incoming[0].actor===t.incoming[1].actor)
  const selected=same.map(t=>({...t.groups.find(g=>g.actor===t.incoming[0].actor),players:t.players}))
  const incoming={n:rows.length,any:count(rows,t=>t.incoming.some(Boolean)),both:both.length,same:same.length,
    exact:count(same,t=>firstHit(t.incoming[0])===firstHit(t.incoming[1]))}
  const all=profile(groups),any=profile(groups.filter(t=>t.a.n||t.b.n)),active=profile(groups.filter(t=>t.a.n&&t.b.n))
  const us=profile(groups.filter(t=>t.a.our&&t.b.our)),attacker=profile(selected)
  const incomingEither=profile(groups.filter(t=>t.a.our||t.b.our))
  const nonquiet=profile(groups.filter(t=>t.a.label!=='quiet'||t.b.label!=='quiet'))
  const multiplayer=profile(groups.filter(t=>t.players>2&&t.a.n&&t.b.n))
  const changed=profile(groups.filter(t=>t.a.n&&t.b.n&&t.a.actions!==t.b.actions))
  assert.equal(attacker.focus,incoming.exact)
  return {maps:new Set(rows.map(t=>t.terrain)).size,incoming,all,any,active,nonquiet,incomingEither,us,attacker,multiplayer,changed}
}
export function run(verify=false){
  const inputs=[],rows=[]
  for(const index of [10,11,13,14]){
    const d=join(dir,String(index)),seal=get(d,'seal'),items=get(d,'rows')
    assert.equal(seal.revision,input)
    assert.equal(seal.index,index)
    assert.equal(seal.hash,digest(items))
    for(const {shots,players,seat,decision,incoming,groups} of items)
      assert.deepEqual(pair(shots,seat,players,decision),{incoming,groups})
    inputs.push(seal);rows.push(...items)
  }
  assert.equal(new Set(rows.map(t=>t.i+'/'+t.seat)).size,rows.length)
  const data={revision,inputs,v1312:report(rows.filter(t=>t.index!==14)),shared:report(rows.filter(t=>t.index===14)),
    byBatch:Object.fromEntries([...Map.groupBy(rows,t=>t.index)].map(([k,x])=>[k,report(x)]))}
  const id=digest(data),file=join(dir,id+'.json')
  if(!verify&&!existsSync(file))save(file,data)
  assert.equal(digest(read(file)),id)
  const compact=({n,same,expected,constant,first,actions,focus})=>({n,same,expected,constant,first,actions,focus})
  const group=r=>({maps:r.maps,incoming:r.incoming,active:compact(r.active),us:compact(r.us),any:compact(r.any),changed:compact(r.changed)})
  console.log(JSON.stringify({id,v1312:group(data.v1312),shared:group(data.shared)}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
