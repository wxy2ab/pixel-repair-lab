import {join} from 'node:path'
import assert from 'node:assert/strict'
import {M} from './mistvale-free-for-all.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const keys=['cc87475b35da63bb4276a9bd25932468a0744e9a06c0cfb5797f7728e097c43f','24b6c76b576a1e2adc663df8f8ab67aa976501c63d7b63364c442dcd095fa025','bbaf1379cabcc86ed0767cc9f2155d6fc0bc61cc52ba7224f7fff39e9b298316']
const root=join(home,'../inlet-tandem')
const observed=new Map(),rows=[]
function inspect(map,seat,one,own){
  const g=open(map.config),shots=[],turns=[]
  try{
    for(const [offset,[k,r,a]] of one.data.trace.entries()){
      let shot
      if(k===seat){
        const s=M.v4Visible(g.view())
        if(turns.at(-1)?.round!==r)turns.push({round:r,first:offset+1,funds:M.v11Orders.funds(s),orders:s.commands[0].points,
          slots:s.units.filter(z=>!z.side||z.type==='leader').map(({id,x,y,hp,type})=>({id,x,y,hp,type})),supplies:[]})
        if(a.kind==='use'||a.kind==='order'||a.kind==='equip'||a.op==='train')
          turns.at(-1).supplies.push({n:offset+1,funds:M.v11Orders.funds(s),action:a})
        if(a.kind==='attack'){
          const u=s.units.find(z=>z.id===a.id),t=s.units.find(z=>z.id===a.target)
          if(t.type==='leader'){
            const f=M.preview(s,u.id,t.id,a.attack)
            const {damage,strikes,chance,crit}=f.attacker
            const actual=own.find(t=>t.offset===offset)
            assert.equal(actual.hp,t.hp)
            shot={n:offset+1,round:r,actor:u.id,type:u.type,target:t.id,x:u.x,y:u.y,hp:u.hp,enemyHP:t.hp,
              damage,strikes,chance,crit,funds:M.v11Orders.funds(s),odds:M.exchangeOdds(u,t,f),left:actual.left}
            shots.push(shot)
          }
        }
      }
      g.act(a)
      if(shot)shot.survived=!!g.view().units.find(t=>t.id===shot.actor&&t.hp>0)
    }
    assert.equal(shots.length,own.length)
  }finally{g.dispose()}
  return {shots,turns}
}
for(const key of keys){
  const dir=join(root,key),p=get(dir,'plan'),raw=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual([digest(p),s.key,digest(raw),p.map.i,p.seat,p.map.config.fog,p.split],[key,key,s.hash,4045,2,'off','search'])
  for(const r of raw){
    const {one,receipt,link}=verified(dir,key,p.map,p.seat,r.arm),d=one.data
    assert.deepEqual([r.full,r.link,r.result,receipt.n,receipt.hash,d.combat,d.repairs,digest(d.trace.slice(0,r.cut))],
      [digest(one),link,terminal(d,p.seat),d.trace.length,d.hash,p.combat,[],p.prefix])
    if(r.result.win)assert.equal(r.legacyIdentical,true)
    const shots=r.report.own.map(t=>({n:t.offset+1,r:t.round,actor:t.attacker,target:t.target,hp:t.hp,left:t.left}))
    const duplicate=observed.get(d.hash)
    if(!duplicate)observed.set(d.hash,r.arm)
    const diagnostic=r.result.win||['later','hold','rush','first','trot','lone','frugal','pass'].includes(r.arm)
    rows.push({key,arm:r.arm,link,first:r.common+1,result:r.result,legacy:r.legacyIdentical,duplicate:duplicate??null,shots,
      details:diagnostic?inspect(p.map,p.seat,one,r.report.own):null})
  }
}
const summary={keys,hash:digest(rows),n:rows.length,unique:observed.size,wins:rows.filter(q=>q.result.win).map(q=>q.arm),
  firstKills:rows.filter(q=>q.shots.some(t=>!t.left)).length,orders:rows.reduce((n,q)=>n+q.result.actions,0)}
write(root,'index',{summary,rows},process.argv.includes('--verify'))
console.log(JSON.stringify(summary))
