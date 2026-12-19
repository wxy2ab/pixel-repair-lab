// Retrospective counterexamples only. Read fixed SEARCH sources, no player or simulator.
// Use "node --import ./scripts/mistvale-evolution-input-cache.mjs <script> [--details]".
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {setPriority,constants} from 'node:os'
import {home,get,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'

const eq=assert.deepEqual
const seq=(n,k=0)=>Array.from({length:n},(_,i)=>i+k)
const id=t=>t.i+'/'+t.seat
const unique=(rows,f)=>new Set(rows.map(f)).size
const local=p=>relative(home,p).replaceAll('\\','/')
const arms=['base','caravan','foundry','guild','line']
const evalRoot=join(home,'lance-harbor-eval','d07c8f6dca9d5ee6c9da086301604fa2c52f93d199fbc79ee7d0f219e76c3dfb')
const raw=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc')
const contact=join(home,'contact-series','4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7')
const tide=join(home,'tide-series','88e39b398fc036be52cf72a831995331a797066a12b340786e03a84932be1252')
const column=join(home,'..','inlet-shoal-column','confirm','a825a0cb95de698eb22637669795aa5b0bf9e9a6d991b44542516f9c4688b037')
const ferry=join(home,'ferry-panel','725cfde93f8430c39d321e5aba18d84747cfd45bccd29583611d5088e6a2b419')
const extension=join(home,'ferry-extension','942239f2ea8df68103b68ca72984db8331ec41ee7f0e51dced7303e9f3b78a8e')
const seed=join(home,'ferry-seed-trial','935309ede5f2fa573c9a3f70c26ea5781ee5b5f675caa865e5af5f214667c4d9')
const burst=join(home,'burst-matches','25664d1c7a5ac0526a0c785ce76610fb3e925ed69fa7e920397f2b2432d6ebee')
const breach=join(home,'breach','7ca90a97da367e671c5e69b446ac52e230e9377735218f35b3b61102aa5b0c2f')
const supply=join(home,'supply-window','d7db3e7f6456af923d754f454f3aaea73ddd01947c216c2cf4a5c43416cf0a52')
const unwon=join(home,'unwon','59de21b2191b57b6952305db0fbab30e42b0b494ae930b7537323f7261489500')
const rally=join(home,'rally-series','c4a0466ac4f7889da7e6e9e579f208be6a7ff543baff5036e24a83047aa71898')
const environment='69d06914586ee9b75e0a28d14b4e73ba8d6848d0f065bee4723072156c081a02'
const opponent='c42b61a24e790a6ee9c3aad672f42042a54473ce7dbe6dea6e02bc3399c34354'
const search=p=>eq(p.split,'search')
const sameGame=p=>eq([p.split,p.engine,p.opponent],['search',environment,opponent])
const summary=y=>({hash:y.hash,win:y.win,winner:y.winner,timeout:y.timeout,rounds:y.rounds,losses:y.losses,actions:y.actions})

export function target(t){
  eq(Object.keys(t.outcomes).sort(),arms)
  for(const y of Object.values(t.outcomes)){
    eq(typeof y.win,'boolean')
    eq(y.win,y.winner===t.seat)
    assert.ok(!y.win||!y.timeout)
  }
  return !!t.choices.both&&arms.every(a=>!t.outcomes[a].win)
}

// The relevant parent is the one the alternative actually followed. A second
// comparison with the historical keep trajectory checks whether it could have
// been spliced onto that specific game, without rewinding a prior decision.
export function divergence(before,after,seat){
  assert.ok(Number.isSafeInteger(before.combat)&&typeof before.terrain==='string')
  eq([before.terrain,before.combat,before.repairs,after.repairs],[after.terrain,after.combat,[],[]])
  let j=0
  while(j<Math.min(before.trace.length,after.trace.length)&&
    JSON.stringify(before.trace[j])===JSON.stringify(after.trace[j]))j++
  const a=before.trace[j],b=after.trace[j]
  assert.ok(a&&b,'Changed game must have a first different command')
  eq([a[0],b[0],a[1]],[seat,seat,b[1]])
  return {offset:j,round:b[1],prior:a[2],action:b[2]}
}

function inputs(){
  const items=new Map(),stages=new Map(),proofs=new Map()
  search(get(evalRoot,'plan'))
  const tags=[...seq(6,205).map(i=>'grid-'+i),...seq(9,1).map(i=>'series-'+i)]
  const all=tags.flatMap(tag=>{
    const meta=get(evalRoot,tag),rows=get(evalRoot,'rows-'+tag)
    eq([meta.tag,meta.rows,rows.length],[tag,digest(rows),72])
    return rows.map(t=>({...t,tag}))
  })
  eq(digest(all),'e553646d6b20d04f96178d284936f3f5de46e02b4c88eb6459b33cf3066c42d1')
  const bad=all.filter(target)
  eq([all.length,bad.length,unique(bad,id),bad.filter(t=>t.tag.startsWith('grid-')).length],[1080,258,258,99])
  for(const k of seq(6,205)){
    const stamp=get(grid,'batch-'+k),dir=join(grid,String(k),stamp.grid),plan=get(dir,'plan'),rows=get(dir,'rows')
    sameGame(plan.config)
    eq([digest(plan),digest(rows),plan.index],[stamp.grid,stamp.hash,k])
    stages.set(k,{dir,plan,grid:stamp.grid,rows})
  }
  const source=get(raw,'plan')
  search(source);sameGame(source.config)
  eq(digest(source),'16b6c89e6846ee69ddf934acff369f1d8313439a92702b1a7417034a2a1c7887')
  for(const j of seq(324)){
    const q=get(raw,'map-'+(j+1))
    eq(q.j,j)
    proofs.set(q.i,q)
  }
  eq(proofs.size,324)
  for(const t of bad){
    const {i,seat,terrain,n,tag}=t,k=Math.floor(i/36),s=stages.get(k)
    let map,row,load
    if(s){
      eq(tag,'grid-'+k)
      map=s.plan.maps.find(q=>q.i===i)
      const j=s.rows.findIndex(r=>id(r)===id(t))
      row=s.rows[j]
      load=a=>artifact(s,j,a)
    }else{
      const proof=proofs.get(i),dir=join(raw,String(i)),plan=get(dir,'plan'),rows=get(dir,'rows')
      search(plan)
      eq([digest(plan),digest(rows),tag],[proof.key,proof.hash,'series-'+(1+Math.floor(proof.j/36))])
      map=plan.map
      row=rows.find(q=>q.seat===seat)
      load=a=>verified(dir,proof.key,map,a==='base'?null:seat,a)
    }
    eq([map.i,map.seats[seat],map.terrain,map.players,row.results],[i,seat,terrain,n,t.outcomes])
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&map.config.townLimits.actions)
    const cache=new Map()
    function parent(a){
      if(!cache.has(a)){
        const q=load(a),b=q.one.data
        eq([q.link,terminal(b,seat),b.terrain,b.repairs],[row.links[a],t.outcomes[a],terrain,[]])
        cache.set(a,b)
      }
      return cache.get(a)
    }
    items.set(id(t),{...t,map,links:row.links,parent,stamp:s?.grid})
  }
  return {items,proofs}
}

// Validate native archived receipt and exact command hashes for each claimed
// win. No counters, duplicate selectors or earlier terminal labels create wins.
function evidence(items){
  const results=[]
  function add(name,row,prior,b,arm,y,ref){
    const t=items.get(id(row))
    if(!t)return
    const {i,seat,n,tag,map,terrain}=t
    eq(summary(b),t.outcomes[prior])
    eq(y.win,y.winner===seat)
    const item={name,i,seat,n,tag,terrain,prior,arm,hash:y.hash,win:y.win,changed:y.hash!==b.hash}
    results.push(item)
    if(!y.win)return
    assert.ok(item.changed&&!y.timeout)
    const {dir,key,link,spec,origin}=ref,a=ref.alias??arm
    const base=t.parent(prior)
    let file,q
    if(spec&&spec.start!==1){
      const offset=base.trace.findIndex(([s,r])=>s===seat&&r===spec.start)
      assert.ok(offset>=0)
      eq(origin,t.links[prior])
      file=join(dir,'forks',[i,seat,a].join('-')+'.json.gz')
      q=packed(file)
      eq(q.request,digest([key,i,terrain,origin,seat,a,spec,offset]))
      eq([q.seal,link],[digest([q.request,q.one,q.receipt]),q.seal])
      eq(digest(q.one.data.trace.slice(0,offset)),digest(base.trace.slice(0,offset)))
    }else{
      file=path(dir,map,seat,a)
      q=verified(dir,key,map,seat,a)
      eq(q.link,link)
    }
    const game=q.one.data
    eq([terminal(game,seat),q.receipt.repairs,q.receipt.hash,q.receipt.n],[summary(y),0,y.hash,y.actions])
    const diff=divergence(base,game,seat),keep=t.routes.keep
    const fromKeep=keep===prior?diff:divergence(t.parent(keep),game,seat)
    if(ref.offset!=null)assert.ok(diff.offset>=ref.offset)
    Object.assign(item,{keep,fromKeep,diff,rounds:y.rounds,actions:y.actions,losses:y.losses,file:local(file),link,
      reference:t.links[prior],keepReference:t.links[keep]})
  }
  return {results,add}
}

function gridBranches(items,add){
  const p=get(contact,'plan')
  search(p)
  for(const [j,job] of p.jobs.entries()){
    const {map}=job
    if(map.index<205||map.index>210)continue
    const dir=join(contact,String(map.i)),meta=get(dir,'plan'),rows=get(dir,'rows'),q=get(contact,'map-'+(j+1))
    eq([meta.job,meta.split,digest(meta),digest(rows)],[job,'search',q.key,q.hash])
    for(const t of rows){
      const x=items.get(id(t))
      if(!x)continue
      eq([map,job.source,t.links.base],[x.map,x.stamp,x.links.base])
      for(const a of p.arms){
        const alias=t.alias[a]??a
        add('contact',t,'base',t.results.base,a,t.results[a],{dir,key:q.key,link:t.links[a],alias,offset:t.first[alias]?.offset})
      }
    }
  }
  for(const root of [tide,column]){
    const plan=get(root,'plan')
    sameGame(plan)
    let chain=digest(plan)
    for(const [j,m] of plan.maps.entries()){
      const folder=join(root,'map-'+(j+1)),ticket=get(folder,'plan'),done=get(folder,'done')
      eq([ticket.chain,done.key],[chain,digest(ticket)])
      chain=digest(done)
      for(const t of done.rows){
        const x=items.get(id(t))
        if(!x)continue
        const q={dir:join(folder,'seat-'+t.seat),key:done.key}
        if(root===tide){
          eq([m,t.original,t.intent],[[x.i,x.terrain,x.n],x.links.base,t.pick?.spot.admit?t.any:t.base])
          add('tide',t,'base',t.base,'any',t.any,{...q,link:t.link,offset:t.pick?.offset})
        }else{
          eq([m.map,ticket.ref],[x.map,x.links.base])
          for(const a of ['column','screen'])add('column',t,'base',t.base,a,t[a].y,{...q,link:t[a].link})
        }
      }
    }
    eq(get(root,'summary').chain,chain)
  }
  const plan=get(burst,'plan')
  search(plan)
  for(const [j,job] of plan.jobs.entries()){
    if(job.index<205||job.index>210)continue
    const dir=join(burst,String(job.i)),meta=get(dir,'plan'),page=get(burst,'map-'+(j+1))
    eq([digest(meta),meta.job,meta.split],[page.key,job,'search'])
    for(const t of page.rows){
      const x=items.get(id(t))
      if(!x)continue
      eq([meta.map,job.source,t.links.base],[x.map,x.stamp,x.links.base])
      for(const a of plan.methods)add('burst',t,'base',t.results.base,a,t.results[a],{dir,key:page.key,link:t.links[a]})
    }
  }
}

function duelBranches(items,add){
  const plan=get(ferry,'plan'),extra=get(extension,'plan'),trial=get(seed,'plan')
  sameGame(plan);search(trial)
  const key=digest(plan),z=get(extension,'summary')
  eq([extra.key,trial.panel,z.key],[key,key,digest(extra)])
  const all=get(ferry,'rows')
  eq(get(ferry,'summary').rows,digest(all))
  for(const [j,map] of plan.maps.entries()){
    if(map.index<205||map.index>210)continue
    const batch=get(extension,'map-'+j),ticket=get(seed,'proposal-'+j),page=get(seed,'done-'+j)
    eq([digest(batch),batch.i,ticket.i,ticket.chain,page.j],[z.all[j],map.i,map.i,page.chain,j])
    for(const seat of map.seats){
      const t=all.find(q=>q.i===map.i&&q.seat===seat),x=items.get(id(t))
      if(!x)continue
      const r=batch.rows[seat],a=page.batch[seat]
      eq([x.map,t.terrain,t.link,r.link,id(r),id(a),ticket.name],[map,x.terrain,x.links.base,x.links.base,id(t),id(t),a.name])
      for(const [name,root,specs,source,k] of [['ferry',ferry,plan.actions,t,key],
        ['extension',extension,extra.extra,r,digest(extra)]]){
        for(const spec of specs){
          const {y,seal}=source.trials[spec.name]
          add(name,t,'base',t.b,spec.name,y,{dir:join(root,String(t.i)),key:k,link:seal,spec,origin:t.link})
        }
      }
      add('seed',t,'base',a.b,a.name,a.y,{dir:seed,key:digest(ticket),link:a.link})
    }
  }
}

function continuations(items,add){
  const plan=get(supply,'plan')
  sameGame(plan)
  for(const [j,job] of plan.jobs.entries()){
    const x=items.get(id(job))
    if(!x)continue
    const dir=join(supply,'job-'+(j+1)),meta=get(dir,'plan'),{row:t,key}=get(supply,'visit-'+(j+1))
    eq([digest(meta),meta.split,meta.job,meta.ref,id(t),t.arm],[key,'search',job,x.links[job.arm],id(job),job.arm])
    for(const a of ['single','adaptive'])add('supply',t,t.arm,t.results.long,a,t.results[a],{dir,key,link:t.links[a]})
  }
  for(const k of seq(6,205)){
    const stamp=get(breach,'batch-'+k),d=join(breach,String(k),stamp.key),plan=get(d,'plan')
    const dir=join(d,stamp.id),q=get(dir,'plan'),rows=get(dir,'rows')
    eq([plan.split,digest(plan),q.key,digest(q),digest(rows)],['search',stamp.key,stamp.key,stamp.id,stamp.hash])
    for(const t of rows){
      const x=items.get(id(t))
      if(!x)continue
      eq([q.stamp.grid,t.files.old],[x.stamp,x.links[t.arm]])
      for(const [a,y] of Object.entries(t.result))if(a!=='old')
        add('breach',t,t.arm,t.result.old,a,y,{dir,key:stamp.id,link:t.files[a],offset:t.offset})
    }
  }
}

function seriesBranches(proofs,add){
  const plan=get(unwon,'plan')
  sameGame(plan)
  eq(plan.input,digest(get(raw,'plan')))
  for(const n of seq(324,1)){
    const page=get(unwon,'map-'+n),proof=proofs.get(page.i)
    eq([page.n,proof.j,page.previous],[n,n-1,digest(proof)])
    if(!page.selected)continue
    const dir=join(unwon,String(page.i)),p=get(dir,'plan'),s=get(dir,'summary'),base=get(join(raw,String(page.i)),'rows')
    eq([digest(p),digest(s),p.input,p.split,p.n],[page.result.key,page.result.hash,page.previous,'search',n])
    for(const j of seq(s.trials,1)){
      const t=get(dir,'trial-'+j)
      eq(t.i,page.i)
      assert.ok(p.waves[t.wave].includes(t.arm))
      add('unwon',t,'base',base[t.seat].results.base,t.arm,t.y,{dir,key:page.result.key,link:t.link})
    }
  }
}

// Separate negative control so coverage of the ten positive sources remains
// explicit. Rally routed every Grid seat, but rarely intervened on this slice.
function control(items){
  const p=get(rally,'plan'),rows=[]
  search(p)
  eq([p.first,p.last,p.routes.length],[205,210,4])
  const ids=new Set([...items.values()].filter(t=>t.stamp).map(t=>t.i))
  for(const i of ids){
    const d=join(rally,String(i)),q=get(d,'plan'),z=get(d,'rows'),page=get(rally,'map-'+(i-36*p.first+1))
    eq([q.i,page.i,page.key,page.hash],[i,i,digest(q),digest(z)])
    for(const row of z.rows){
      const t=items.get(id(row))
      if(!t)continue
      eq([q.source,row.results.base],[t.stamp,t.outcomes.base])
      for(const a of p.routes){
        const y=row.results[a]
        eq(y.win,false)
        rows.push({i,seat:t.seat,changed:y.hash!==row.results.base.hash,win:y.win})
      }
    }
  }
  eq(unique(rows,id),99)
  return rows
}

export function count(rows){
  const wins=rows.filter(t=>t.win)
  return {matched:unique(rows,id),changed:unique(rows.filter(t=>t.changed),id),won:unique(wins,id),
    winningTraces:unique(wins,t=>id(t)+'/'+t.hash),fromKeepAfterR5:unique(wins.filter(t=>t.fromKeep.round>5),id)}
}

export function audit(){
  const {items,proofs}=inputs(),{results,add}=evidence(items)
  gridBranches(items,add)
  duelBranches(items,add)
  continuations(items,add)
  seriesBranches(proofs,add)
  const by=f=>Object.fromEntries([...Map.groupBy(results,f)].map(([k,a])=>[k,count(a)]))
  const wins=results.filter(t=>t.win),rallyControl=control(items)
  const summary={split:'search',seats:items.size,maps:unique([...items.values()],t=>t.i),grid:99,series:159,
    total:count(results),sources:by(t=>t.name),rallyControl:count(rallyControl),includingControl:count([...results,...rallyControl]),
    players:by(t=>t.n),scope:by(t=>t.tag.split('-')[0]),strictlyAfterR5:count(wins.filter(t=>t.diff.round>5)),
    caveat:'Observed historical alternatives on selected seats. Overlapping trajectories. No prospective performance estimate.'}
  return {summary,wins}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const {summary,wins}=audit()
  console.log(JSON.stringify(process.argv.includes('--details')?{summary,wins}:summary,null,2))
}
