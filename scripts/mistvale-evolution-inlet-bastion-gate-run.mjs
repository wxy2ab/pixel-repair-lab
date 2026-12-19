import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {home,get,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {input,readBlock} from './mistvale-evolution-inlet-bastion-follow.mjs'
import {gate} from './mistvale-evolution-inlet-bastion-gate.mjs'
import {route} from './mistvale-evolution-inlet-bastion-route.mjs'
import {root as flow} from './mistvale-evolution-inlet-advance-flow.mjs'
import {load} from './mistvale-evolution-inlet-advance-fit.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

export const root=join(home,'bastion-gate')
const eq=assert.deepEqual
export function stats(rows){
  const t={n:rows.length,base:0,prior:0,cover:0,late:0,gate:0,chosen:0,gained:0,lost:0,timeout:0,oldTimeout:0}
  for(const r of rows){
    for(const k of ['base','prior','cover','late','gate'])t[k]+=+r[k].win
    t.chosen+=+(r.arm!=='incumbent')
    t.gained+=+(!r.prior.win&&r.gate.win);t.lost+=+(r.prior.win&&!r.gate.win)
    t.timeout+=+r.gate.timeout;t.oldTimeout+=+r.prior.timeout
  }
  return t
}
function receipt(b,m,t){
  const {seat}=t,sub='block-'+b,d=join(flow,sub),dir=join(d,String(m.i)),ticket=get(d,'plan')
  const parent=get(dir,'rows'),p=parent.rows[seat]
  const at=parent.points.points.find(q=>q.seat===seat&&q.round===4)
  eq([ticket.scheduled[m.slot],p.i,p.seat,p.base,p.control.y,at.x],[m,m.i,seat,t.base,t.prior,t.x])
  const raw=p.control.arm==='base'
  const source=verified(raw?dir:join(dir,'seat-'+seat),digest(ticket),m,raw?null:seat,p.control.arm)
  eq([source.link,terminal(source.one.data,seat)],[p.control.link,t.prior])
  const first=source.one.observations.find(e=>e.value.stage==='choice')
  const early=first?.offset<at.offset&&first.value.arm!=='base'
  const arm=early?'incumbent':gate(t.x)
  const pick=k=>k==='base'?t.base:t[k].y
  if(arm!=='incumbent'){
    const path=join(input,sub),item=verified(join(path,String(m.i),'seat-'+seat),digest(get(path,'plan')),m,seat,arm)
    eq([item.link,terminal(item.one.data,seat)],[t[arm].link,pick(arm)])
    eq(item.one.data.trace.slice(0,at.offset),source.one.data.trace.slice(0,at.offset))
    eq(item.one.data.combat,source.one.data.combat)
  }
  return {i:t.i,seat,arm,base:t.base,prior:t.prior,cover:pick(t.picks.live),late:pick('guard-late'),
    gate:arm==='incumbent'?t.prior:pick(arm)}
}
export async function run(limit,mode){
  const verify=mode==='--verify'||mode==='--again'
  assert.ok(['--follow','--run','--verify','--again'].includes(mode)&&Number.isInteger(limit)&&limit>=1&&limit<=6)
  const spec=get(root,'plan'),hist=[],blocks=[],all=[],pages=[]
  let chain=digest(get(input,'plan'))
  const rule=createHash('sha256').update(readFileSync(new URL('./mistvale-evolution-inlet-bastion-gate.mjs',import.meta.url))).digest('hex')
  eq([spec.split,spec.parent,spec.rule,spec.prefix,spec.afterBlock],['search',chain,rule,15,2])
  const {heads}=load()
  let M,undo,mask
  try{
    if(mode==='--again'){M=native();undo=installKnownForts(M);mask=protectedView(M)}
    for(let b=1;b<=limit;b++){
      while(!existsSync(join(input,'closed-'+b+'.json'))){
        assert.ok(!verify)
        if(mode!=='--follow'||!alive(input)||existsSync(join(root,'STOP')))return
        await wait(12000)
      }
      const data=readBlock(b,chain,hist,blocks),ticket=get(join(input,'block-'+b),'plan')
      const rows=data.batch.map((t,j)=>{
        const m=ticket.scheduled[Math.floor(j/2)],r=receipt(b,m,t)
        if(M){
          const y=game(M,mask,m,t.seat,route(heads))
          eq([y.data.hash,y.data.repairs,y.observations.find(e=>e.value.stage==='gate')?.value.arm],
            [r.gate.hash,[],r.arm])
        }
        return r
      })
      chain=data.chain
      hist.push(...data.batch);blocks.push(data.report)
      const page={b,chain,diagnostic:b<=spec.afterBlock,rows,stats:stats(rows)}
      if(!page.diagnostic)all.push(...rows)
      save(root,'block-'+b,page,verify)
      pages.push(digest(page))
      console.log(JSON.stringify({b,stats:page.stats}))
    }
    if(limit===6)save(root,'summary',{spec:digest(spec),pages,prospective:stats(all)},verify)
  }finally{mask?.close();undo?.()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3])
