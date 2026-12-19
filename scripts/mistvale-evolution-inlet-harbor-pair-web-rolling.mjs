// Offline export of the fixed rolling candidate, not the segmented auto
// selector. The fresh module's freeze() reads only its committed SEARCH
// state. Never open the running DEV panel, score files or fresh matches.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {get,grid,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,save,sha,neutral,sandbox} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {pack} from './mistvale-evolution-inlet-harbor-pair-web-local.mjs'
import {replay} from './mistvale-evolution-inlet-harbor-pair-web-check.mjs'
import {chance,inputs} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'

const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const fresh=new URL('./mistvale-evolution-inlet-harbor-pair-fresh.mjs',import.meta.url)
const src=readFileSync(fresh,'utf8')
const pinned=name=>{
  const result=src.match(new RegExp("const "+name+"='([0-9a-f]{64})'"))
  assert.ok(result,name)
  return result[1]
}
export async function candidate(verify=false){
  const {freeze}=await import(fresh)
  const model=freeze(),{rolling}=model
  const built=pack(rolling,verify)
  const {weights,key,folder,live}=built
  eq(live,rolling)
  eq(digest(weights),pinned('release'))
  const ticket={revision,bundle:key,model:'rolling',candidate:true,promotion:false,split:'dev',maps:360,
    panel:pinned('panel'),ticket:pinned('ticketHash'),source:sha(src),frozen:digest(rolling),
    parameters:digest(live),incumbent:digest(weights),rule:neutral}
  save(folder,'candidate.json',JSON.stringify(ticket,null,2)+'\n',verify)
  console.log(folder)
  return {built,model,ticket}
}

export async function check(verify=false){
  const {built,model,ticket}=await candidate(verify)
  const {assign}=await import(fresh)
  const {read:boards}=await import('./mistvale-evolution-inlet-shoal-board.mjs')
  const {read:fields}=await import('./mistvale-evolution-inlet-harbor-field.mjs')
  const {artifact}=await import('./mistvale-evolution-inlet-grid-snap.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const {folder,weights,js,key}=built,api=sandbox(js),all=[]
  for(let index=205;index<=210;index++){
    const xs=boards(index),ms=fields(index),stamp=get(grid,'batch-'+index)
    const dir=join(grid,String(index),stamp.grid),rows=get(dir,'rows'),plan=get(dir,'plan')
    eq([plan.config.split,digest(plan),digest(rows),rows.length],['search',stamp.grid,stamp.hash,108])
    for(const [j,ref] of rows.entries()){
      const {i,seat}=ref,{x}=xs[j],m=ms[j].x
      eq([xs[j].i,xs[j].seat,ms[j].i,ms[j].seat],[i,seat,i,seat])
      const map=plan.maps.find(t=>t.i===i),c=scene(map.config,seat)
      const {rolling:arm,shoal:incumbent}=assign(weights,model,c,x,m)
      const scores=chance(model.rolling,c,x,m),vector=inputs(model.rolling.names,c,x,m)
      eq(JSON.parse(JSON.stringify(api.infer(c,x,m))),{arm,incumbent,scores})
      eq(api.decide(c,x,m),arm)
      all.push({i,index,seat,j,c,map,ref,arm,incumbent,scores,vector,src:{dir,plan,grid:stamp.grid}})
    }
  }
  eq(all.length,648)
  const cases=[]
  for(const n of [2,3,4]){
    const first=all.filter(t=>t.c.n===n&&t.arm!=='base'&&t.arm!==t.incumbent)
      .sort((a,b)=>a.ref.results[a.arm].actions-b.ref.results[b.arm].actions)[0]
    assert.ok(first)
    const {one,link,receipt}=artifact(first.src,first.j,first.arm),d=one.data
    eq([link,receipt.hash,receipt.repairs,receipt.n,terminal(d,first.seat)],
      [first.ref.links[first.arm],d.hash,0,d.trace.length,first.ref.results[first.arm]])
    cases.push({...first,one,link})
  }
  const matches=await replay(api,cases)
  const report={revision,bundle:key,candidate:digest(ticket),evaluationPanel:'dev',paritySamples:'search',forced:0,
    matched:all.length,changed:all.filter(t=>t.arm!==t.incumbent).length,
    scores:all.reduce((n,t)=>n+t.scores.length,0),commands:matches.reduce((n,t)=>n+t.commands,0),matches}
  save(folder,'vm-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  return report
}
if(import.meta.main)console.log(JSON.stringify(await check(cli())))
