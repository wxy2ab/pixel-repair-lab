// Replay the already-recorded commands. Compare each proposed ray at
// deployment time against actual shooting positions later. No new policies.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
const M=runtime()
const root='training/mistvale/evolution/'
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const get=f=>JSON.parse(readFileSync(root+f+'.json','utf8'))
const previous='37354431316572936aaf9138bce9c8f6b5265140141caea17610abe423278f19',strict='d04bf9f3ef0ff3ec53835dac778c1d2cd0ec04af18d07e4ae7aa27bd702f2cac'
const archive=get('inlet-harbor-rescue/55b77f9e722c796ed3aeb9f6534601fc703294c79ba4ca285832ce89a22cbe39/plan')
assert.equal(digest(archive),'55b77f9e722c796ed3aeb9f6534601fc703294c79ba4ca285832ce89a22cbe39')
function audit(arm,key){
  const dir='inlet-shieldwatch-'+(arm==='renew'?'renew-live':arm)+'/'+key+'/',plan=get(dir+'plan'),rows=get(dir+'rows')
  assert.equal(digest(plan),key)
  assert.equal(digest(rows),get(dir+'summary').hash)
  return rows.filter(r=>r.index===187).map(r=>{
    const ref=archive.grids.find(t=>t.index===r.index).key
    const p=get('inlet/grid/16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da/'+r.index+'/'+ref+'/plan')
    assert.equal(digest(p),ref)
    const {config}=p.maps.find(t=>t.i===r.i),game=open(config)
    const entry=JSON.parse(gunzipSync(readFileSync(root+dir+'games/'+r.i+'-'+r.seat+'-'+arm+'.json.gz')))
    const {one,link,request,receipt}=entry
    assert.equal(link,r.link)
    assert.equal(digest([request,one,receipt]),link)
    assert.equal(one.data.hash,r.result.hash)
    const rays=[],hits=[],retained=[]
    const deployed=one.orders[r.seat].filter(e=>e.stage==='command/shieldwatch'&&e.why==='close')
    try{
      for(const [i,[k,round,a]] of one.data.trace.entries()){
        const units=game.s.units,find=id=>units.find(t=>t.id===id)
        const event=r.report.incoming.find(e=>e.offset===i)
        if(event){
          const attacker=find(a.id),lord=find(a.target)
          const distance=M.distance(attacker,lord),attack=M.stats(attacker).attacks[a.attack]
          const physical=distance>=2&&!attack.magic
          const protectors=units.filter(g=>physical&&M.canScreen(attacker,lord,g)).map(g=>g.id)
          hits.push({ordinal:i+1,round,x:attacker.x,y:attacker.y,range:distance,physical,protectors})
        }
        for(const e of one.observations.filter(t=>t.offset===i&&t.value.stage==='renew')){
          const u=find(e.value.id),l=units.find(t=>t.type==='leader'&&t.side===u.side)
          assert.equal(M.distance(u,l),1)
          const until=one.observations.find(t=>t.value.stage==='renew-end'&&t.value.round===round)
          assert.ok(until)
          const follow=one.data.trace.slice(i,until.offset)
          assert.ok(!follow.some(([k,r,b])=>b.id===u.id&&b.kind==='move'))
          retained.push({id:u.id,round,from:i+1,to:until.offset+1,other:follow.filter(([,r,b])=>b.id!==u.id).length})
        }
        const dep=deployed.find(z=>z.offset===i)
        if(dep){
          const record=one.observations.find(z=>z.offset===i&&z.value.stage==='candidate-screen')?.value
          assert.deepEqual(record.action,a)
          const guard={...find(a.id),x:a.x,y:a.y,z:a.z}
          const lord=units.find(t=>t.type==='leader'&&t.side===guard.side)
          assert.ok(record.protected.length&&record.protected.every(t=>M.canScreen({...t,z:0},lord,guard)))
          rays.push(record)
        }
        game.act(a)
      }
    }finally{game.dispose()}
    return {i:r.i,seat:r.seat,arm,hash:r.result.hash,kills:r.report.kills,won:r.result.win,
      shots:r.report.own.length,alive:r.report.alive,deployed:deployed.length,rays,hits,retained}
  })
}
const rows=[...audit('strict',previous),...audit('renew',strict)]
const report={previous,strict,rows}
const file=root+'inlet-shieldwatch-renew-live/'+strict+'/ray-check.json'
if(existsSync(file))assert.deepEqual(JSON.parse(readFileSync(file,'utf8')),report)
else writeFileSync(file,JSON.stringify(report)+'\n',{flag:'wx'})
for(const t of rows)console.log(t.i,t.arm,t.hash.slice(0,6),t.alive,t.deployed,t.kills,t.shots,t.hits.length,t.hits.filter(x=>x.physical).length,t.hits.filter(x=>x.protectors.length).length,t.retained,t.hits)
