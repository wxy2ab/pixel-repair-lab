// Read only these two sealed DEV suites and their protocol metadata.
// No simulator, replay decompression, model fitting or output files.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync} from 'node:fs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {projected} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const eq=assert.deepEqual
const grid='25a19a736a36e3bb7216a0e8053da9b71726c97a9a78bb04ef66c9ba83f2a9e2'
const purse='ce9a52557addd7fd6a340a7a4af772b2a307b4ba2f11317fb738a83a7b9d6cfc'
const folder=(name,key='')=>join(home,'../inlet-'+name,key)
const range=n=>Array.from({length:n},(_,j)=>j)
const bank=folder('grid-bank'),panel=folder('purse-panel')
const g=folder('grid-match',grid),p=folder('purse-match',purse)
const gs=get(g,'summary'),ps=get(p,'summary')
eq([digest(gs),digest(ps)],['3c6ac7cd262c05646d8a31660eee86b2a2cafdbb436b01585f50f05ddfb19143',
  '0411c5e0187951e7557eb0c702c3914fd23d5a426713bcfd8e74d4cff954b65e'])
const manifest=get(bank,'manifest'),excluded=get(bank,'excluded'),history=new Set(excluded)
const gp=get(g,'plan'),pp=get(p,'plan'),protocol=pp.protocol,before=get(panel,'before')
eq([digest(gp),gs.key,digest(pp),ps.key,protocol.previous],[grid,grid,purse,purse,grid])
eq([gp.split,protocol.split,manifest.split,manifest.rival],['dev','dev','dev','v1312'])
eq([manifest.engine,protocol.engine,protocol.opponent],[gp.engine,gp.engine,gp.opponent])
eq([digest(manifest),digest(excluded),history.size,digest(get(bank,'distribution'))],
  [gp.panel,manifest.history,manifest.count,manifest.distribution])
eq(get(bank,'verified'),{key:gp.panel,maps:864,seats:2592})
eq(manifest.maps,gp.maps)
eq(manifest.indices,range(24).map(j=>14981+j))
eq(protocol.indices,manifest.indices.slice(6))
eq(protocol.maps,gp.maps.slice(6*36))
eq(protocol,get(panel,'protocol'))
eq([digest(protocol),before.panel],[pp.panel,pp.panel])
assert.ok(before.lastStarted<protocol.maps[0].i)
eq(get(panel,'verified'),{panel:pp.panel,history:digest(before),maps:648,seats:1944,fresh:786})
const terrain=new Set(),seeds=new Set()
for(const [j,m] of gp.maps.entries()){
  const {seed,sides,races}=m.config
  eq([m.index,m.i,sides,m.players,m.seats,races.length],
    [14981+Math.floor(j/36),14981*36+j,j%3+2,sides,range(sides),sides])
  assert.ok(Number.isInteger(seed)&&seed>=0x80000000&&seed<0xc0000000&&!seeds.has(seed))
  assert.ok(!history.has(m.terrain)&&!terrain.has(m.terrain))
  seeds.add(seed);terrain.add(m.terrain)
}
const files=new Map([[g,new Set()],[p,new Set()]]),links=new Set()
function physical(dir,i,k,a,link){
  assert.match(link,/^[a-f0-9]{64}$/)
  assert.ok(!links.has(link))
  links.add(link)
  files.get(dir).add(i+'-'+k+'-'+a+'.json.gz')
}
const rows=[],tail=get(p,'rows')
let offset=0
for(const index of manifest.indices){
  const name='batch-'+index,b=get(g,name),paid=links.size
  const maps=gp.maps.filter(m=>m.index===index)
  eq([b.key,b.index,digest(b.rows),b.rows.length],[grid,index,b.summary.hash,108])
  const fresh=[]
  for(const m of maps){
    const {i,config:c,players}=m,group=[c.victory,c.townLimits?.actions?'limited':'open',players].join('/')
    const block=b.rows.filter(r=>r.i===i)
    eq(block.map(t=>t.seat),m.seats)
    physical(g,i,'all','base',block[0].links.base)
    for(const r of block){
      const {seat}=r
      eq([r.index,r.group,r.players,r.combat,r.links.base,r.results.base.hash],
        [index,group,players,c.seed,block[0].links.base,block[0].results.base.hash])
      for(const y of Object.values(r.results))eq(y.win,y.winner===seat&&!y.timeout)
      if(group.startsWith('leaders/open/')||group==='eliminate/open/4')physical(g,i,seat,'ray',r.links.ray)
      else eq([r.links.ray,r.results.ray],[r.links.base,r.results.base])
      physical(g,i,seat,'grid',r.links.grid)
      rows.push(r)
      if(index<14987)continue
      const arm=projected(protocol.models,c,seat),a=tail[offset]
      eq(protocol.jobs[offset++],{i,seat,arm})
      eq([a.index,a.i,a.players,a.seat,a.arm,a.group,a.combat,a.full],
        [index,i,players,seat,arm,group,c.seed,c.fog==='all'])
      for(const k of gp.names)eq([a.links[k],a.results[k]],[r.links[k],r.results[k]])
      if(['grid','base'].includes(arm))eq([a.links.purse,a.results.purse],[r.links[arm],r.results[arm]])
      else{
        const link=a.links.purse
        physical(p,i,seat,'purse',link)
        fresh.push({i,seat,arm,link})
      }
      const y=a.results.purse
      eq(y.win,y.winner===seat&&!y.timeout)
    }
  }
  eq(b.summary.physicalGames,links.size-paid-fresh.length)
  if(index>=14987)eq(get(p,name),{key:purse,index,hash:digest(fresh),links:fresh})
}
eq([offset,tail.length,rows.length,files.get(p).size,files.get(g).size],[1944,1944,2592,786,4080])
for(const [dir,expected] of files)eq(new Set(readdirSync(join(dir,'games'))),expected)
eq(gs,{key:grid,hash:digest(rows),physicalGames:4080,...report(rows,gp.names)})
const score=ts=>report(ts,[...gp.names,'purse'])
eq(ps,{key:purse,hash:digest(tail),all:score(tail),limited:score(tail.filter(r=>r.group.includes('/limited/'))),
  fog:score(tail.filter(r=>r.full))})
for(const [section,x,k] of [['Grid',gs,'gridVsBase'],['Purse',ps.all,'purseVsBase'],['Limited',ps.limited,'purseVsGrid']]){
  for(const [n,t] of Object.entries({...x.byPlayers,all:x.all})){
    const {deltaPP,ci95PP}=t.pairs[k]
    console.log(section,n,t.maps,t.games,Object.values(t.arms).map(t=>t.wins),k,deltaPP,ci95PP)
  }
}
