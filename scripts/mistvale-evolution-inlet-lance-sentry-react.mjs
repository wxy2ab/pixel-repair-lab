// Joint training on the next completed pair. The four variants are
// evaluated on the same seats. No arm can use its own future score.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {limit,source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {root as loop,eligible,protocol} from './mistvale-evolution-inlet-lance-sentry-loop.mjs'
import {counter} from './mistvale-evolution-inlet-lance-sentry-counter.mjs'
import {train,empty,arms,playing,order} from './mistvale-evolution-inlet-lance-sentry-choice.mjs'

export const revision=version([...sources('mistvale-evolution-inlet-lance-sentry-react.mjs')].sort())
export const root=join(home,'lance-sentry-react',revision)
const eq=assert.deepEqual
const options=['base',...arms,'auto']
const fresh=()=>({boards:0,changed:0,work:0,distinct:0,search:{hit:0,work:0,rescue:0,polish:0},
  play:Object.fromEntries(options.map(k=>[k,{wins:0,gain:0,lost:0,timeout:0}]))})
export function score(s,pair){
  s.boards++
  for(const {b,trials,pick,queue} of pair){
    const y=trials[queue[0]].y
    s.search.hit+=+strict(b,y);s.search.work+=y.actions
    s.search.rescue+=+(!b.win&&y.win);s.search.polish+=+(b.win&&strict(b,y))
    for(const k of options){
      const arm=k==='auto'?pick:k,r=arm==='base'?b:trials[arm].y,t=s.play[k]
      t.wins+=+r.win;t.gain+=+(!b.win&&r.win);t.lost+=+(b.win&&!r.win);t.timeout+=+r.timeout
    }
    const unique=new Set()
    for(const arm of arms){
      const r=trials[arm].y
      if(r.hash!==b.hash){s.changed++;unique.add(r.hash)}
      s.work+=r.actions
    }
    s.distinct+=unique.size
  }
}
export async function run(mode,n=limit){
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=limit)
  const verify=['verify','replay'].includes(mode),unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const upstream=protocol()
    eq(get(loop,'plan'),upstream)
    const plan={revision,split:'search',limit,arms,source:digest(upstream),
      protocol:'Two defensive and two counterattack options on every sealed duel. Learn only after both seats. One search suggestion per parent. Charge all teacher games separately.'}
    save(root,'plan',plan,verify)
    console.log(root)
    rt=runtime()
    const state=empty(),totals=fresh(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),up=plan.source
    for(let j=0;j<n;j++){
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json'))
      if(verify)assert.ok(closed)
      while(!existsSync(join(loop,tag+'.json'))){
        if(stop())return
        if(mode!=='follow'||closed)throw Error('Unsealed input '+j)
        await wait(30000)
      }
      if(stop())return
      const entry=get(loop,tag),src=source(j),{m,stamp}=src
      eq([entry.j,entry.chain,entry.i,entry.stamp,entry.rows.length],[j,up,m.i,stamp,eligible(m)?2:0])
      up=digest(entry)
      let key=null,snapshot=null
      const rows=[]
      if(eligible(m)){
        const old=join(loop,'map-'+j),d=join(root,'map-'+j),ref=control(src)
        eq(audit(rt,m,ref).repairs,0)
        const input=get(old,'ticket')
        eq([digest(input),input.j,input.m,input.stamp],[entry.key,j,m,stamp])
        // Input views were committed before either veto intervention.
        const choices=input.views.map((v,k)=>({
          pick:playing(state,v?.f),queue:order(state,v?.f,src.rows[k].b,state.maps*2+k)}))
        const ticket={j,m,stamp,chain,model:digest(state),choices,view:entry.key}
        save(d,'ticket',ticket,closed||verify)
        key=digest(ticket)
        for(const seat of m.seats){
          const {b,view,trials:prior}=entry.rows[seat],trials={}
          eq([entry.rows[seat].seat,b,view],[seat,src.rows[seat].b,input.views[seat]])
          for(const arm of choices[seat].queue){
            if(stop())return
            if(prior[arm]){
              const item=verified(old,entry.key,m,seat,arm)
              eq([item.link,item.one.data.hash],[prior[arm].link,prior[arm].y.hash])
              trials[arm]=prior[arm]
              continue
            }
            const t=trial(rt,d,key,m,ref,seat,arm,counter,arm,closed&&!verify?'verify':mode)
            const {one,link}=verified(d,key,m,seat,arm)
            eq([link,t.b],[t.link,b])
            const events=one.orders[seat].filter(e=>e.stage==='command/sentry-counter')
            if(t.off!==null)assert.ok(events.length&&events[0].offset<=t.off)
            for(const e of events){
              assert.ok(view&&e.offset>=view.off&&e.round>=4)
              eq([one.data.trace[e.offset],e.arm],[[seat,e.round,e.action],arm])
            }
            trials[arm]={y:t.y,link,off:t.off,events}
            if(!closed)console.log(j,seat,arm,+b.win,+t.y.win,t.y.rounds,events.length)
          }
          rows.push({seat,view,b,trials,...choices[seat]})
        }
        score(totals,rows)
        train(state,rows)
        snapshot=digest(state)
        save(d,'policy',state,closed||verify)
        if(!closed)console.log('paired',j,totals.boards,totals.distinct,totals.play.auto.wins)
      }
      const out={j,i:m.i,chain,up,key,rows,snapshot,totals}
      save(root,tag,out,closed||verify)
      chain=digest(out)
    }
    if(n===limit)save(root,'summary',{chain,up,totals,model:digest(state)},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
