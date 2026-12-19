// Verify every watch archive, including the two completed games for
// which the original command-only prefix assumption proved too strict.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
const groups=[
  "c36081892689d205d48d4d03f79b3564e71585c347c38e0a76cfcb7f229f4393",
  "48756a13737fdc6868d799a324f34417221c4db79a2dd12efdb2c7c4a146ebfa",
  "69520053118cf6ab2dce768e91232d8d0613b0a286d5b9ba1f5102e99e738264",
  "6033d41ce611d705e319c6cda8894f8ef8b5a6a25abcd9d8213a878091cbcd24",
  "be14c9207475ed42450d9e66ace8a518b9f4195f9fc632463516ad6d9682cf84",
  "3d695de34edc3526fdae6e2b1fdc463b6a5203f892fbf4c618d561f08dbe365b"
]
const home=fileURLToPath(new URL('../training/mistvale/evolution/inlet-stranded-watch/',import.meta.url))
const source=join(home,'../inlet/gap/3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02/432006')
const hash=t=>createHash('sha256').update(t).digest('hex')
const digest=x=>hash(JSON.stringify(x))
const get=(dir,k)=>JSON.parse(readFileSync(join(dir,k+'.json')))
const game=(dir,arm)=>JSON.parse(gunzipSync(readFileSync(join(dir,'games','432006-'+arm+'.json.gz'))))
function save(name,body,verify){
  const file=join(home,name)
  if(!existsSync(file)&&!verify)writeFileSync(file,body,{flag:'wx'})
  assert.equal(readFileSync(file,'utf8'),body)
}
function verifyTrace(M,map,t,data){
  const g=open(map.config),wards=[],penetrations=[],shots=[]
  try{
    g.s.rng=g.s.rng>>>0
    assert.equal(data.combat,g.s.rng)
    const lord=g.s.units.find(u=>u.type==='leader'&&u.side===1).id
    assert.equal(hash(data.trace.map(t=>JSON.stringify(t)+'\n').join('')),data.hash)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.deepEqual([k,r],[g.side,g.s.round])
      if(k===1&&a.kind==='order'&&a.order==='ward')
        wards.push({offset,r,group:M.recipients(g.s,a.id,a.order).map(u=>u.id)})
      if(!k&&a.kind==='attack'&&r===8){
        const enemy=g.s.units.find(u=>u.id===a.id),target=g.s.units.find(u=>u.id===a.target)
        const item={offset,unit:a.id,target:a.target,position:[target.x,target.y],before:target.hp,ward:target.order==='ward',
          melee:M.distance(enemy,target)===1}
        assert.ok(g.act(a))
        item.left=target.hp
        if(a.target===lord)shots.push(item)
        else penetrations.push(item)
      }else assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),data.result)
    assert.equal(data.result.outAt[1],t.out)
    assert.equal(data.result.winner===1,t.result.win)
    assert.deepEqual(t.hits.map(t=>t.left),shots.map(t=>t.left))
    return {wards,penetrations,shots}
  }finally{g.dispose()}
}
export function run(verify=false){
  const base=game(source,'all-base'),old=base.one.data,rows=[]
  const M=runtime(),restore=installKnownForts(M)
  try{
    for(const [j,key]of groups.entries()){
      const dir=join(home,key),dest=j===3?join(dir,'audit'):dir
      const plan=get(dir,'plan'),results=get(dest,'rows'),s=get(dest,'summary'),map=plan.sample[0].map
      assert.deepEqual([digest(plan),plan.split,s.key,s.hash,map.i],[key,'search',key,digest(results),432006])
      for(const t of results){
        assert.deepEqual([t.seat,t.i,t.prior],[1,432006,base.link])
        if(j&&t.arm==='base')continue
        const {one,request,receipt,link}=t.arm==='base'?base:game(dir,'1-'+t.arm)
        if(t.arm!=='base')assert.equal(request,digest([key,map.i,map.terrain,1,t.arm]))
        const d=one.data
        assert.deepEqual([digest([request,one,receipt]),link,receipt.n,receipt.hash,receipt.repairs,d.hash,d.repairs,d.combat],
          [t.link,t.link,d.trace.length,d.hash,0,t.result.hash,[],old.combat])
        const first=old.trace.findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(d.trace[i]))
        const common=first<0?old.trace.length:first
        assert.equal(common,t.common)
        assert.deepEqual(old.trace.slice(0,common),d.trace.slice(0,common))
        const info=verifyTrace(M,map,t,d)
        rows.push({key,arm:t.arm,link,receipt,common,priorCommand:old.trace[common],newCommand:d.trace[common],
          out:t.out,result:t.result,refills:t.refills.length,physical:t.hits.filter(a=>a.kind==='physical').length,
          screened:t.hits.filter(a=>a.protects.length).length,...info})
      }
    }
  }finally{restore()}
  const trials=rows.slice(1),stats={n:trials.length,unique:new Set(trials.map(t=>t.result.hash)).size,
    commands:trials.reduce((n,t)=>n+t.receipt.n,0),wins:trials.filter(t=>t.result.win).length,
    later:trials.filter(t=>t.out===null||t.out>rows[0].out).length}
  const csv=[['方案','与原局相同指令数','首次分歧回合','主将受击前生命','主将每次受击后生命','已屏护物理远射','物理远射','敌方补移','实际出局','全场终局','指令数','轨迹摘要'],
    ...rows.map(t=>[t.arm,t.common,t.newCommand?.[1]??'',t.shots[0].before,t.shots.map(x=>x.left).join('/'),t.screened,t.physical,t.refills,t.out,t.result.rounds,t.receipt.n,t.result.hash])]
  save('review.csv','\ufeff'+csv.map(r=>r.join(',')).join('\r\n')+'\r\n',verify)
  save('review.json',JSON.stringify({groups,stats,rows},null,2)+'\n',verify)
  console.log(stats)
}
if(import.meta.main)run(process.argv.includes('--verify'))
