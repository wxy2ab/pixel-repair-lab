import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

export const home=fileURLToPath(new URL('../training/mistvale/evolution/inlet/',import.meta.url))
export const paired=join(home,'paired','c12dca8f73c539f8c5a728b53b42f2d887146055f8c7b780f040d75a24bbe22c')
export const grid=join(home,'grid','16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da')
export const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export const get=(dir,key)=>JSON.parse(readFileSync(join(dir,key+'.json'),'utf8'))
export function save(dir,key,x,verify=false){
  const file=join(dir,key+'.json')
  if(!verify&&!existsSync(file)){
    mkdirSync(dir,{recursive:true})
    const tmp=file+'.'+process.pid+'.tmp'
    writeFileSync(tmp,JSON.stringify(x)+'\n',{flag:'wx'})
    renameSync(tmp,file)
  }
  assert.equal(digest(get(dir,key)),digest(x),'Archive mismatch '+key)
}
export function alive(dir){
  try{
    const pid=Number(readFileSync(join(dir,'trainer.pid'),'utf8'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){if(['ENOENT','ESRCH'].includes(e.code))return false;throw e}
}
export function stage(index){
  assert.ok(Number.isSafeInteger(index)&&index>=184&&index<=210)
  const name='batch-'+index,seal=get(paired,name),stamp=get(grid,name)
  const dir=join(paired,String(index),seal.key),src=join(grid,String(index),stamp.grid)
  const meta=get(dir,'plan'),summary=get(dir,'summary'),original=get(dir,'rows'),positions=get(dir,'positions')
  const plan=get(src,'plan'),rows=get(src,'rows')
  assert.deepEqual([digest(meta),meta.stamp,meta.split,meta.index,digest(summary),summary.key,summary.positions,summary.hash],
    [seal.key,stamp,'search',index,seal.chain,seal.key,digest(positions),digest(original)])
  assert.deepEqual([digest(plan),plan.config.split,plan.index,digest(rows),rows.length],
    [stamp.grid,'search',index,stamp.hash,108])
  const maps=new Map(plan.maps.map(t=>[t.i,t]))
  const data=[]
  for(const [j,t] of rows.entries()){
    const {i,seat,group,players,results}=t,map=maps.get(i),p=positions[j],a=original[j]
    assert.deepEqual([t.index,p.i,p.seat,a.i,a.seat,a.group,a.results.candidate],
      [index,i,seat,i,seat,group,results[a.candidate]])
    if(!group.includes('/limited/'))continue
    const {config:c}=map,rule=c.victory,race=c.races[seat]
    assert.ok(c.seed>0&&c.seed<0x80000000&&map.seats.includes(seat))
    const invest=p.windows.invest.x,enlist=p.windows.enlist?.x??null
    assert.deepEqual([group,invest.players,invest.actions,invest.round],
      [rule+'/limited/'+players,players,c.townLimits.actions,1])
    if(enlist)assert.equal(enlist.round,5)
    assert.deepEqual(Object.keys(results).sort(),['base','caravan','foundry','guild','line'])
    data.push({index,i,seat,group,rule,race,invest,enlist,results,grid:a.candidate,adaptive:a.adaptive})
  }
  assert.equal(data.length,72)
  for(const [i,ts] of Map.groupBy(data,t=>t.i))assert.deepEqual(ts.map(t=>t.seat),maps.get(i).seats)
  return {data,seal,stamp,config:plan.config,maps}
}
