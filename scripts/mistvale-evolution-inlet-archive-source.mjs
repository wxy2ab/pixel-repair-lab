// Only read sealed SEARCH pages. Never simulate games or call a writer from
// any earlier catalogue. The source plan, game receipt and trace must agree.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readdirSync} from 'node:fs'
import {join} from 'node:path'
import {home,grid,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const eq=assert.deepEqual
export const keys={
  variety:'07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc',
  gap:'3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02',
  polish:'d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66',
  'gap-retry':'1ea8f7e15b102a9c37398c0fdd6eb6ec6be1202b12a7bc1e03dc1127d2f0bbd8',
  rally:'923c97f147a50c96b6b727053bbcf2a3f43e5ce5d0580972710d2731e1f2fd8e',
  'contact-series':'4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7',
  'pivot-forks':'a771452e70895e0d22aa82fa7ce6a09ae310b6decd45c5a1c0fd4d42db2102d1',
  'pivot-pairs':'d9f378c464585a58a7d2723b19e84ef1be284ea22aa8fb0073a60584712daaaa',
  'prospect-replica':'701f6d1439576f3682224259fd2f7b61bc8763196bf49e82cdef58944402efd6'
}
export const streams=Object.keys(keys)
export const rootOf=k=>join(home,k,keys[k])
export const pageOf=(k,n)=>({rally:'page-',polish:'visit-','pivot-forks':'visit-','pivot-pairs':'closed-'}[k]??'map-')+n
export const byStream=fn=>Object.fromEntries(streams.map(k=>[k,fn(k)]))
export function count(files,prefix){
  const pages=files.filter(t=>t.startsWith(prefix)&&t.endsWith('.json'))
  const names=new Set(pages)
  for(let n=1;n<=pages.length;n++)assert.ok(names.has(prefix+n+'.json'),'Non-contiguous sealed pages')
  return pages.length
}
export const current=()=>byStream(k=>count(readdirSync(rootOf(k)),pageOf(k,'')))
function identifier(n){
  assert.ok(Number.isSafeInteger(n)&&n>=0)
  return String(n)
}
function gridMap(i){
  const index=Math.floor(i/36)
  assert.ok(index>=184&&index<=210)
  const b=get(grid,'batch-'+index),p=get(join(grid,''+index,b.grid),'plan')
  eq([p.config.split,p.index,digest(p)],['search',index,b.grid])
  return p.maps.find(m=>m.i===i)
}
function gapOrigin(n){
  const d=rootOf('gap'),p=get(d,'map-'+identifier(n))
  const dir=join(d,identifier(p.i)),spec=get(dir,'plan')
  eq([spec.split,digest(spec),spec.map.i,p.j],['search',p.key,p.i,n-1])
  return {p,dir,map:spec.map}
}
export function verifyTrace(data){
  const hash=createHash('sha256')
  for(const a of data.trace)hash.update(JSON.stringify(a)+'\n')
  eq([hash.digest('hex'),data.repairs],[data.hash,[]])
}
function game(dir,key,map,seat,label,expected,link,shared=false){
  assert.match(label,/^[a-z0-9-]+$/i)
  assert.ok(map.seats.includes(seat))
  const file=verified(dir,key,map,shared?null:seat,label)
  const data=file.one.data
  eq([file.link,terminal(data,seat),file.receipt.n,file.receipt.repairs],
    [link,expected,data.trace.length,0])
  verifyTrace(data)
  for(const t of file.one.orders[seat])eq(data.trace[t.offset],[seat,t.round,t.action])
  return data
}

// A page can add new maps, new paths on existing maps, or both. Attach
// provenance even for a repeated path so that search credit is auditable.
export function extract(k,n,spec,chain){
  const root=rootOf(k),page=pageOf(k,n),p=get(root,page)
  const changes=[],maps=[],credit=[]
  let aliases=0
  const local=(dir,key=p.key)=>{
    const s=get(dir,'plan')
    eq([s.split,digest(s),s.chain],['search',key,chain])
    return s
  }
  if(k!=='pivot-pairs')eq(p.chain,chain)
  function put(map,seat,more,baseline){
    if(!more.length)return
    changes.push({i:map.i,seat,more,terrain:map.terrain,...(baseline?{baseline}:{})})
  }
  function gameRows(dir,key,map,rows,seats=map.seats){
    const fresh=['variety','gap','pivot-pairs','prospect-replica'].includes(k)
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
    eq(map.seats,Array.from({length:map.players},(_,i)=>i))
    eq(rows.map(t=>t.seat),seats)
    if(fresh)maps.push({i:map.i,players:map.players,terrain:map.terrain,group:k})
    for(const row of rows){
      const {seat,results,links}=row,more=[]
      if(row.i!==undefined)eq(row.i,map.i)
      if(fresh)assert.ok(results.base)
      const baseline=!fresh&&results.base?{link:links.base,hash:results.base.hash}:null
      for(const [label,result] of Object.entries(results)){
        if(k==='contact-series'&&(label==='base'||row.alias?.[label])){
          if(label!=='base'){
            const of=row.alias[label]
            eq([result.hash,links[label]],[results[of].hash,links[of]])
          }
          aliases++
          continue
        }
        const {early,out,...y}=result,link=links[label]
        if(k==='rally'&&link===links.base){
          eq(y,results.base)
          aliases++
        }else game(dir,key,map,seat,label,y,link,label==='base')
        more.push({stream:k,page,label,y,link})
      }
      put(map,seat,more,baseline)
    }
  }
  if(k==='polish'){
    const job=spec.jobs[p.id],{i,seat}=job,map=gridMap(i)
    const dir=join(root,'g'+identifier(p.id))
    const trials=p.labels.map(label=>{assert.match(label,/^v[1-9]\d*$/);return get(dir,label)})
    eq([digest(trials),trials.map(t=>t.label)],[p.hash,p.labels])
    const more=[]
    for(const t of trials){
      const {label,from,before,after:y,link,accepted,method,point}=t
      const data=game(dir,digest(spec),map,seat,label,y,link)
      eq([accepted,data.trace[point.offset]],[improves(before,y),[seat,point.round,t.action]])
      more.push({stream:k,page,label,y,link})
      credit.push({i,seat,id:p.id,label,link,from,before,accepted,method,round:point.round,offset:point.offset,
        origin:job.link,originHash:job.y.hash})
    }
    put(map,seat,more)
  }else if(k==='rally'){
    const {p:stamp,map}=gapOrigin(p.n),dir=join(root,identifier(p.n)),batch=get(dir,'records')
    eq([spec.order[n-1],p.i,batch.n,batch.stamp,digest(batch)],[p.n,map.i,p.n,stamp,p.hash])
    gameRows(dir,digest(spec),map,batch.rows)
  }else if(k==='pivot-forks'){
    const dir=join(root,'job-'+n),meta=local(dir),{i,seat}=p.job,map=gridMap(i)
    eq([meta.job,p.job,p.marks.map(t=>t.label),digest(get(dir,'record'))],
      [spec.jobs[n-1],meta.job,meta.order.map(t=>t.arm),p.record])
    const more=p.marks.map(({label,y,link})=>{
      const data=game(dir,p.key,map,seat,label,y,link)
      eq([digest(data.trace.slice(0,meta.cut)),data.trace[meta.cut].slice(0,2)],[meta.prefix,[seat,5]])
      return {stream:k,page,label,y,link}
    })
    put(map,seat,more)
  }else if(k==='pivot-pairs'){
    const dir=join(root,'pair-'+n),s=local(dir)
    eq([s.pair.length,p.pages.length,digest(get(dir,'model'))],[2,2,s.model])
    s.pair.forEach((i,j)=>{
      const folder=join(dir,identifier(i)),meta=get(folder,'plan'),b=get(folder,'closed')
      eq([meta.split,meta.map.i,meta.parent,digest(meta),digest(b)],['search',i,p.key,b.key,p.pages[j]])
      gameRows(folder,b.key,meta.map,b.rows)
    })
  }else{
    const dir=join(root,identifier(p.i)),meta=local(dir),rows=get(dir,'rows')
    const map=k==='contact-series'?spec.jobs[n-1].map:meta.map
    eq([map.i,digest(rows)],[p.i,p.hash])
    if(k==='contact-series')eq(meta.job,spec.jobs[n-1])
    else eq(p.j,n-1)
    if(k==='gap-retry'){
      const origin=gapOrigin(n)
      eq([map,meta.stamp],[origin.map,origin.p])
    }
    gameRows(dir,p.key,map,rows,k==='gap-retry'?meta.seats:map.seats)
  }
  return {k,n,chain,seal:digest(p),maps,changes,credit,aliases}
}
