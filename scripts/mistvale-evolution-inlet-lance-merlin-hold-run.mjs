import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {limit,source,has,control,setup} from './mistvale-evolution-inlet-lance-control.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as company,signed} from './mistvale-evolution-inlet-lance-merlin-company-run.mjs'
import {from,versionFor} from './mistvale-evolution-inlet-lance-merlin-arena.mjs'
import {read} from './mistvale-evolution-inlet-lance-merlin-cadence.mjs'
import {retention} from './mistvale-evolution-inlet-lance-merlin-retention.mjs'
import {hold} from './mistvale-evolution-inlet-lance-merlin-hold.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-merlin-hold-run.mjs')].sort())
export const root=join(home,'lance-merlin-hold',revision)
export function first(one,seat){
  let round,id
  const events=one.orders[seat].filter(e=>e.stage==='command/merlin-company'&&e.kind==='shield')
  const at=new Map(events.map(e=>[e.offset,e]))
  for(const [i,[s,r,a]] of one.data.trace.entries()){
    if(s!==seat)continue
    if(at.has(i)){round=r;id=a.id}
    else if(r===round&&a.kind==='move'&&a.id===id)return i
  }
  return null
}
export function summarize(s,b,y,old,now){
  s.maps++;s.base+=+b.win;s.held+=+y.win
  s.changed+=+(b.hash!==y.hash)
  s.gain+=+(!b.win&&y.win);s.lost+=+(b.win&&!y.win)
  s.better+=+strict(b,y);s.worse+=+strict(y,b)
  for(const [key,rows] of Object.entries({old,now})){
    const t=s[key]??={attempts:0,known:0,kept:0,moved:0,screened:0}
    for(const e of rows){
      t.attempts++;t.known+=+(e.retained!==null);t.kept+=+!!e.retained;t.moved+=+e.shieldMoved;t.screened+=e.screened
    }
  }
}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  assert.ok((verify||mode==='run'||mode==='follow')&&Number.isInteger(n)&&n>from&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const parent=get(company,'plan')
    eq([parent.split,parent.from,parent.limit],['search',from,limit])
    const plan={revision,split:'search',parent:digest(parent),from,limit,
      rule:'Preserve the real shield branch until its first command re-moving an assigned guard. Pair all maps, including unchanged traces.'}
    save(root,'plan',plan,verify);console.log(root)
    const total={maps:0,base:0,held:0,changed:0,gain:0,lost:0,better:0,worse:0,games:0}
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),up=plan.parent,net
    for(let j=from;j<n;j++){
      if(stop())return
      const tag='closed-'+j,done=existsSync(join(root,tag+'.json')),readonly=done||verify
      if(verify)assert.ok(done)
      while(!signed(j)){
        if(mode!=='follow'||readonly)throw Error('Missing company seal '+j)
        rt?.close();rt=null
        await wait(60000)
        if(stop())return
      }
      const a=get(company,tag),{record:r}=a,{seat}=r,{m,stamp}=source(j)
      const f=join(company,'map-'+j),ticket=get(f,'ticket'),group=versionFor(j)
      if(!net||group===j)net=read(group).travel
      eq([a.j,a.chain,a.key,a.stamp,ticket.seat,ticket.net,ticket.group],[j,up,digest(ticket),stamp,seat,digest(net),group])
      up=digest(a)
      const {link,one}=verified(f,a.key,m,seat,'shield'),b=r.results.shield
      eq([link,terminal(one.data,seat)],[r.trials.shield.link,b])
      const at=first(one,seat),d=join(root,'map-'+j),entry={j,up,chain,link,at,seat}
      save(d,'ticket',entry,readonly)
      const key=digest(entry)
      rt??=runtime()
      const old=retention(rt,m,one,seat)
      let now=old,y=b,proof=null
      if(at!==null){
        const t=trial(rt,d,key,m,one,seat,'hold',hold,{net},readonly&&!verify?'verify':mode)
        const alt=verified(d,key,m,seat,'hold').one
        const events=alt.orders[seat].filter(e=>e.stage==='command/merlin-hold')
        assert.ok(events.length)
        eq([t.b,events[0].offset,events[0].proposed],[b,at,one.data.trace[at][2]])
        if(!events[0].unlocked)eq(t.off,at)
        for(const e of events)eq(alt.data.trace[e.offset],[seat,e.round,e.action])
        now=retention(rt,m,alt,seat);y=t.y;proof={link:t.link,off:t.off,events}
        total.games++
        if(!done)console.log('pair',j,at,+b.win,b.rounds,b.losses,+y.win,y.rounds,y.losses)
      }
      summarize(total,b,y,old,now)
      const item={j,chain,key,up,old,now,b,y,proof,total}
      save(root,tag,item,readonly)
      chain=digest(item)
      if(!done&&old.length)console.log(j,JSON.stringify(total))
    }
    if(n===limit)save(root,'summary',{chain,total},verify)
    console.log(n,chain,JSON.stringify(total))
  }finally{rt?.close();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
