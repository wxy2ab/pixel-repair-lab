// The founding choices can see turn one. All three draft policies have
// a shared history through the very first decision on turn five.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {home,get,grid,stage,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'

const revision=version([...sources('mistvale-evolution-inlet-pivot-data.mjs')])
export const root=join(home,'pivot-data',revision)
export function observations(M,mask,map,item,rows){
  const game=open(map.config),data=item.one.data,seen=new Set()
  const snapshots=map.seats.map(seat=>{
    const r=rows[seat]
    assert.deepEqual([r.seat,r.links.base,r.results.base],[seat,item.link,terminal(data,seat)])
    return {seat,race:map.config.races[seat],rule:map.config.victory,invest:null,enlist:null}
  })
  try{
    assert.deepEqual([game.s.rng>>>0,digest(M.mapOf(game.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[k,r,a]] of data.trace.entries()){
      if(r>5)break
      assert.deepEqual([game.side,game.s.round],[k,r])
      const tag=r+'/'+k
      if((r===1||r===5)&&!seen.has(tag)){
        seen.add(tag)
        const live=game.view()
        live.config.seed=0
        const t=snapshots[k]
        assert.equal(live.config.race,t.race)
        const x=mask.wrap(v=>({next:()=>r===1?look(M,v,'invest'):inspect(M,v)}))(live).next(live)
        if(r===1)t.invest=x
        else if(x)t.enlist={...x,offset,prefix:digest(data.trace.slice(0,offset))}
        if(seen.size===map.players*2)break
      }
      assert.ok(game.act(a))
    }
    return snapshots
  }finally{game.dispose()}
}
export function audit(row,snap,fetch){
  for(const arm of ['guild','line']){
    const {one,link}=fetch(arm),{trace}=one.data
    assert.deepEqual([link,terminal(one.data,row.seat),one.data.repairs],
      [row.links[arm],row.results[arm],[]])
    if(!snap.enlist){
      assert.deepEqual(row.results[arm],row.results.base)
      continue
    }
    const {offset,prefix,preview}=snap.enlist
    assert.deepEqual([digest(trace.slice(0,offset)),...trace[offset].slice(0,2)],[prefix,row.seat,5])
    if(preview[arm])assert.deepEqual(trace[offset][2],preview[arm])
  }
}
function batch(M,mask,index,input){
  const dir=join(grid,String(index),input.stamp.grid)
  const current={plan:get(dir,'plan'),rows:get(dir,'rows'),dir,grid:input.stamp.grid}
  const out=[]
  for(const [i,group] of Map.groupBy(input.data,t=>t.i)){
    const map=input.maps.get(i),j=current.rows.findIndex(t=>t.i===i)
    const rows=current.rows.slice(j,j+map.players)
    const item=artifact(current,j,'base')
    const snaps=observations(M,mask,map,item,rows)
    for(const [seat,snap] of snaps.entries()){
      const p=group[seat]
      assert.deepEqual([p.i,p.seat,p.invest,p.enlist],[map.i,seat,snap.invest,snap.enlist?.x??null])
      audit(rows[seat],snap,a=>artifact(current,j+seat,a))
      out.push({index,i,terrain:map.terrain,...snap,results:p.results,grid:p.grid})
    }
  }
  assert.equal(out.length,72)
  return out
}
export function run(last,verify){
  assert.ok(Number.isInteger(last)&&last>=184&&last<=210)
  const release=lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const plan={revision,split:'search',from:184,to:210,trainEnd:200,selectEnd:204}
    save(root,'plan',plan,verify)
    const pages=[]
    console.log(root)
    for(let index=184;index<=last;index++){
      const name='batch-'+index,input=stage(index),done=existsSync(join(root,name+'.json'))
      const rows=done&&!verify?get(root,name).rows:batch(M,mask,index,input)
      const page={revision,index,grid:input.stamp,paired:input.seal,hash:digest(rows),rows}
      save(root,name,page,done||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,n:rows.length,decisions:rows.filter(t=>t.enlist).length}))
    }
    if(last===210)save(root,'summary',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv[3]==='--verify')
