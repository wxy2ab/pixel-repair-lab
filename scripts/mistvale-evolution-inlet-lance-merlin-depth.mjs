// Stage-by-stage suffix study. The first and last terminals already
// exist. Run just the missing stops, from a fresh unmodified engine.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {limit,source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {runtime,audit,game,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {weights} from './mistvale-evolution-inlet-lance-merlin-school.mjs'
import {root as arena,signed,from,versionFor} from './mistvale-evolution-inlet-lance-merlin-arena.mjs'
import {limitDriver} from './mistvale-evolution-inlet-lance-merlin-halt.mjs'
import {create,bid,teach} from './mistvale-evolution-inlet-lance-merlin-halt-learn.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-merlin-depth.mjs')].sort())
export const root=join(home,'lance-merlin-depth',revision)
export const sealed=j=>existsSync(join(root,'closed-'+j+'.json'))
const dir=(d,j)=>join(d,'map-'+j)
export function proof(full,one,events,k,seat){
  const actual=one.orders[seat].filter(e=>e.stage==='command/merlin')
  eq(actual.length,k)
  eq(actual.map(e=>[e.round,e.offset,e.action]),events.slice(0,k).map(e=>[e.round,e.offset,e.action]))
  const off=divergence(one.data,full.data,seat)
  eq(off,k===events.length?null:events[k].offset)
  return off
}
export function totals(){
  return {maps:0,eligible:0,full4:0,base:0,fresh:0,cost:0,additional:0,extraRecovers:0,fixed:0,learned:0}
}
export function collect(t,r,events,p,ys){
  t.maps++;t.base+=+r.b.win;t.eligible+=+(events.length>0);t.full4+=+(events.length===4)
  const at=k=>ys[Math.min(k,events.length)]
  for(const [name,k] of Object.entries({one:1,two:2,three:3,four:4,dynamic:p.selected,auto:p.auto})){
    const y=at(k),s=t[name]??={wins:0,won:0,lost:0,changed:0,better:0,timeout:0}
    s.wins+=+y.win;s.won+=+(!r.b.win&&y.win);s.lost+=+(r.b.win&&!y.win)
    s.changed+=+(y.hash!==r.b.hash);s.better+=+strict(r.b,y);s.timeout+=+y.timeout
  }
  t.fresh+=p.queue.length
  t.cost+=p.queue.reduce((n,k)=>n+ys[k].actions,0)
  if(p.queue.length){
    const previous=Object.values(r.results)
    const better=p.queue.some(k=>previous.every(u=>strict(u,ys[k])))
    t.additional+=+better
    t.extraRecovers+=+(!previous.some(u=>u.win)&&p.queue.some(k=>ys[k].win))
    t.learned+=+strict(r.b,ys[p.queue[0]])
    t.fixed+=+strict(r.b,ys[2])
  }
}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode),unlock=verify?()=>{}:lock(root)
  let rt
  try{
    assert.ok((verify||mode==='run'||mode==='follow')&&Number.isInteger(n)&&n>from&&n<=limit)
    const parent=get(arena,'plan')
    eq([parent.split,parent.from,parent.limit],['search',from,limit])
    const plan={revision,split:'search',parent:digest(parent),from,limit,
      rule:'Learning to stop on the last actual intervention. Complete prefixes between the paid one-shot and four-turn cap. Rank missing prefixes against original terminal. Earlier maps only.'}
    save(root,'plan',plan,verify)
    console.log(root)
    const state=create(),total=totals(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),up=plan.parent,net
    for(let j=from;j<n;j++){
      const done=sealed(j),readonly=done||verify
      if(verify)assert.ok(done)
      if(stop())return
      while(!signed(j)){
        if(mode!=='follow'||readonly)throw Error('Missing arena seal '+j)
        await wait(30000)
        if(stop())return
      }
      const tag='closed-'+j,a=get(arena,tag),r=a.record,{seat,b}=r,folder=dir(arena,j)
      const t=get(folder,'ticket'),src=source(j),{m}=src,group=versionFor(j)
      if(!net||group===j)net=weights(group)
      eq([a.chain,a.j,a.key,a.stamp,t.chain,t.group,t.net,t.seat,t.view,t.b],
        [up,j,digest(t),src.stamp,up,group,digest(net),seat,r.view,b])
      up=digest(a)
      const events=r.trials.follow?.events??[],length=events.length
      const p=bid(state,r,events),d=dir(root,j),ticket={chain,j,seat,up,model:digest(state),p}
      save(d,'ticket',ticket,readonly)
      const key=digest(ticket),ys=[b],extra={}
      let ref
      if(length){
        rt??=runtime()
        const read=arm=>{
          const {one,link}=verified(folder,a.key,m,seat,arm)
          eq([link,terminal(one.data,seat)],[r.trials[arm].link,r.results[arm]])
          return one
        }
        const full=read('follow'),arm=r.selections[events[0].branch],first=read(arm)
        proof(full,first,events,1,seat)
        ys[1]=r.results[arm];ys[length]=r.results.follow
        ref=control(src)
        for(const k of p.queue){
          if(stop())return
          const name='stop'+k
          const q=trial(rt,d,key,m,ref,seat,name,limitDriver,{net,cap:k},readonly&&!verify?'verify':mode)
          const {one}=verified(d,key,m,seat,name)
          const next=proof(full,one,events,k,seat)
          eq([q.b,q.off],[b,events[0].offset])
          extra[k]={link:q.link,next}
          ys[k]=q.y
          if(!done)console.log('stop',j,seat,k,+q.y.win,q.y.rounds,q.y.losses)
        }
      }
      if(mode==='replay'){
        rt??=runtime()
        for(const cap of ['dynamic','auto']){
          const one=game(rt,m,seat,limitDriver,{net,cap,state})
          eq([one.data.hash,audit(rt,m,one,seat).repairs],[ys[cap==='auto'?p.auto:p.selected].hash,0])
        }
      }
      collect(total,r,events,p,ys)
      teach(state,r,events,p,ys)
      save(d,'model',state,readonly)
      const item={chain,j,key,up,extra,ys,model:digest(state),total}
      save(root,tag,item,readonly)
      chain=digest(item)
      if(!done)console.log('depth',j,p.selected,p.auto,JSON.stringify(total))
    }
    if(n===limit)save(root,'summary',{chain,total,model:digest(state)},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
