// One immutable SEARCH page for an incremental Options fit. No writes, no
// polling loop and no policy evaluation outside the frozen Shoal opening.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

export const forecast=join(home,'shoal-forecast','603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d')
const snapshot=join(home,'..','rl','options-input-v1')
const expected='6fedbceacbcb41536d029fc618eac5c61f405a1fc32b1ccdb1186ab1e468d15f'
const sealed=b=>existsSync(join(forecast,'closed-'+b+'.json'))
const eq=assert.deepEqual

function history(anchor){
  const summary=get(snapshot,'summary'),plan=get(snapshot,'plan')
  eq([digest(summary),digest(plan),summary.split,plan.split,plan.format],[expected,summary.plan,'search','search',1])
  const ids=new Set(),terrain=new Set()
  for(const batch of summary.batches){
    const rows=get(snapshot,String(batch.id))
    eq([digest(rows),rows.length],[batch.hash,batch.rows])
    for(const row of rows){
      ids.add(row.i)
      terrain.add(row.terrain)
    }
    if(batch.id===anchor)return {ids,terrain,plan,source:batch.source,reference:summary.batches.at(-1)}
  }
  throw Error('Missing Options anchor')
}
function terminal(y,seat,n,path){
  assert.match(y.hash,/^[a-f0-9]{64}$/)
  assert.ok(y.winner===null||Number.isSafeInteger(y.winner)&&y.winner>=0&&y.winner<n)
  eq(y.win,y.winner===seat)
  assert.ok(typeof y.timeout==='boolean'&&(!y.timeout||y.winner===null))
  for(const k of ['rounds','losses','actions'])assert.ok(Number.isSafeInteger(y[k])&&y[k]>=0)
  assert.ok(y.actions>0&&Array.isArray(path))
  let spent=0
  for(const q of path){
    assert.ok(q.spent>spent&&q.spent<y.actions)
    spent=q.spent
  }
  return {...y,cost:y.actions,commands:y.actions,checkpoints:path.length}
}

export async function feed(b){
  assert.ok(Number.isSafeInteger(b)&&b>=12&&b<=30,'Expected a page from 12 through 30')
  if(!sealed(b)){
    for(let j=b+1;j<=30;j++)assert.ok(!sealed(j),'Missing earlier forecast seal '+b)
    return {b,pending:true}
  }
  // Unsealed polls need only a filesystem check. Sealed pages reuse the
  // producer readers, including all SEARCH and hash assertions.
  const [{packed},{merge},{root:series},{root:stream,read},{root:directory},{root:release,parameters},{pick}]=
    await Promise.all([
      import('./mistvale-evolution-jobs.mjs'),
      import('./mistvale-evolution-inlet-shoal-study.mjs'),
      import('./mistvale-evolution-inlet-shoal-series.mjs'),
      import('./mistvale-evolution-inlet-shoal-board-stream.mjs'),
      import('./mistvale-evolution-inlet-shoal-forecast.mjs'),
      import('./mistvale-evolution-inlet-shoal-release.mjs'),
      import('./mistvale-evolution-inlet-shoal-player.mjs')
    ])
  eq(directory,forecast)
  const anchor=b===12?11:12
  const {ids,terrain:seen,plan,source,reference}=history(anchor)
  const {schema,menus,sources}=plan,weights=parameters()
  const s=get(series,'plan'),v=get(stream,'plan'),f=get(forecast,'plan'),stamp=get(forecast,'stamp')
  eq([s.split,v.split,f.split,s.provenance.split],Array(4).fill('search'))
  eq([digest(s),digest(v),digest(stamp),basename(release),digest(weights)],
    [sources.series,sources.stream,sources.forecast,sources.release,sources.weights])
  eq([s.frozen,v.series,v.features,f.source,stamp.plan,stamp.tags.length,f.queue.length],
    [sources.weights,sources.series,digest(schema),sources.series,digest(f),30,1080])
  let prev={series:source.series,board:source.board,forecast:source.forecast}
  eq([digest(get(series,'closed-'+anchor)),digest(get(stream,'page-'+anchor)),digest(get(forecast,'closed-'+anchor))],
    [prev.series,prev.board,prev.forecast])
  // Check the entire continuation even when a caller jumps several pages.
  for(let j=anchor+1;j<=b;j++){
    const tag='closed-'+j,seal=get(series,tag),page=get(stream,'page-'+j),check=get(forecast,tag)
    const scores=get(forecast,'rows-'+j),tapes=packed(join(series,'block-'+j,'tapes.json.gz'))
    const hashes={series:digest(seal),board:digest(page),forecast:digest(check)}
    eq([seal.prior,page.chain,check.chain],[prev.series,prev.board,prev.forecast])
    eq([seal.b,seal.tapes,seal.upstream,tapes.ids],[j,digest(tapes),tapes.chain,f.queue.slice((j-1)*36,j*36)])
    eq([page.closed,check.b,check.tag,check.source,check.board,check.rows],
      [hashes.series,j,stamp.tags[j-1],hashes.series,hashes.board,digest(scores)])
    const data=merge(tapes.rows,read(j)),teams=Map.groupBy(data,t=>t.i)
    eq([data.length,scores.length,teams.size,[...teams.keys()]],[108,108,36,tapes.ids])
    const rows=[]
    for(const [i,team] of teams){
      const {terrain,group,c}=team[0]
      assert.match(terrain,/^[a-f0-9]{64}$/)
      assert.ok(!ids.has(i)&&!seen.has(terrain),'Repeated SEARCH map '+i)
      ids.add(i);seen.add(terrain)
      eq(team.map(t=>t.seat).sort(),Array.from({length:c.n},(_,k)=>k))
      for(const t of team){
        const {seat,c:scene,x}=t,r=scores[rows.length],shoal=pick(weights,scene)
        eq([t.terrain,t.group,scene.n,scene.first,t.results.base.hash],
          [terrain,group,c.n,+(seat===0),team[0].results.base.hash])
        eq([r.i,r.seat,r.terrain,r.group,r.c,r.results,r.routes.frozen],[i,seat,terrain,group,scene,t.results,shoal])
        eq(group,[scene.goal,scene.slots?'limited':'open',scene.n].join('/'))
        const arms=menus[group]
        assert.ok(arms.includes(shoal))
        for(const set of [t.results,t.paths])eq(Object.keys(set).sort(),arms.slice().sort())
        if(x!==null){eq(Object.keys(x),schema);assert.ok(Object.values(x).every(Number.isFinite))}
        const results=Object.fromEntries(arms.map(a=>[a,terminal(t.results[a],seat,c.n,t.paths[a])]))
        rows.push({i,seat,terrain,group,c:scene,x:x===null?null:schema.map(k=>x[k]),shoal,results})
      }
    }
    if(j===12){
      const {tag,...original}=reference.source
      eq([tag,original,digest(rows)],[check.tag,hashes,reference.hash])
      eq(rows,get(snapshot,'12'))
    }
    if(j===b)return {b,source:hashes,rows}
    prev=hashes
  }
}

if(import.meta.main){
  assert.equal(process.argv.length,3,'Expected one SEARCH page number')
  console.log(JSON.stringify(await feed(Number(process.argv[2]))))
}
