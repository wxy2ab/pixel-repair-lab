// All retries in a comparison start from an already completed seat.
// A new completion must be purchased in full. If it exceeds the remaining
// cap, the partial attempt costs the balance and supplies no label.
import {better} from './mistvale-evolution-sequence-learn.mjs'
import {names} from './mistvale-evolution-ledger-play.mjs'

export function search(original,available,ask,run,cap,limit){
  if(!Number.isSafeInteger(cap)||cap<=0||!Number.isSafeInteger(limit)||limit<=0)
    throw Error('Expected finite command and retry limits')
  const used=[],hashes=new Set([original.hash])
  let cost=0,partial=null,winner=null,repeated=0
  while(used.length<limit&&available.length>used.length&&cost<cap){
    const left=cap-cost,name=ask(left,used.map(t=>t.name))
    if(!name)break
    if(!available.includes(name)||used.some(t=>t.name===name))throw Error('Invalid proposal')
    const r=run(name,left)
    if(!r){cost=cap;partial=name;break}
    if(!Number.isSafeInteger(r.actions)||r.actions<=0||r.actions>left||!r.hash||typeof r.win!=='boolean')
      throw Error('Unpaid or invalid branch')
    cost+=r.actions
    if(hashes.has(r.hash))repeated++
    hashes.add(r.hash)
    used.push({name,hash:r.hash,cost:r.actions})
    if(better(original,r)){winner=name;break}
  }
  return {cost,used,winner,repeated,partial}
}
export function trials(t,cap,limit){
  const available=t.first.map(q=>q.name)
  const run=(name,left)=>t.results[name].actions<=left?t.results[name]:null
  const from=(k,list,pick)=>{
    const choose=(left,used)=>pick(left,list.filter(q=>!used.includes(q.name)))?.name
    return {start:k,...search(t.results[k],list.map(q=>q.name),choose,run,cap,limit)}
  }
  const out={}
  const score=(left,q)=>q.score*Math.min(1,Math.pow(left/q.cost,2))
  const adaptive=(left,list)=>list.sort((a,b)=>score(left,b)-score(left,a))[0]
  for(const name of names){
    const order=[name,...names.filter(k=>k!==name)]
    out[name]=from('base',order.filter(k=>available.includes(k)).map(name=>({name})),(_,x)=>x[0])
  }
  out.ranked=from('base',t.first,adaptive)
  out.joint=from(t.choice,t.next,adaptive)
  return out
}
export function budget(rows,limit,amount=1000){
  const totals={},decisions=[]
  for(const row of rows){
    const cap=row.players*amount
    const options=trials(row,cap,limit)
    for(const [name,t] of Object.entries(options)){
      const x=totals[name]??={seats:0,start:0,won:0,rescued:0,improved:0,spent:0,complete:0,partial:0,repeat:0}
      const old=row.results[t.start]
      x.seats++
      x.start+=+old.win
      x.won+=Number(old.win||!!t.winner)
      if(t.winner)x[old.win?'improved':'rescued']++
      x.spent+=t.cost
      x.complete+=t.used.length
      x.partial+=Number(!!t.partial)
      x.repeat+=t.repeated
    }
    decisions.push({i:row.i,seat:row.seat,index:row.index,cap,options})
  }
  return {totals,decisions}
}
