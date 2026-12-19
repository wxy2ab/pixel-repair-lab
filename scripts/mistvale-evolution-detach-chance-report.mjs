// First opportunity only. Predictions are read from an observer view.
// Actual combat outcomes are joined afterwards, and never used for play.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {source} from './mistvale-evolution-detach-sweep.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {place} from './mistvale-evolution-contact-field.mjs'
import {publicField,lanes,assign} from './mistvale-evolution-detach-lanes.mjs'
import {opening} from './mistvale-evolution-detach-policy.mjs'
import {distribution,chance} from './mistvale-evolution-detach-chance.mjs'
import {replay} from './mistvale-evolution-detach-route-extra-effect.mjs'

const revision=version([import.meta.url,...['detach-policy','detach-lanes','detach-chance','detach-route-extra-effect',
  'relief-mask','contact-field','detach-ablate'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const home=join(root,'training/mistvale/evolution')
const dirs={pressure:'detach/search/67c792bc8f35d0d512b1f8b1a7fd8f171cf0e24b0f452a8d1d9791c6fd2357c6',flank:'detach/search/6501f3cb98fbecca41eb8875a52236ebccc3f5f3f58583fbda2598e81a7b6975',plain:'detach/ablate/8d5e0ac730c1c3551f94f0819ce6e96d581513fc987ed4406ea5b8a3b9470fd5'}
function inspect(M,proof,game){
  const {config,seat}=proof.row,g=open(config)
  const first=game.data.events.find(t=>t.stage.startsWith('salvo-'))
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.data.combat)
    for(const [offset,[actor,round,a]] of game.data.trace.entries()){
      assert.equal(actor,g.side)
      assert.equal(round,g.s.round)
      if(offset===first.offset){
        assert.equal(actor,seat)
        const v=g.view()
        v.config.seed=0
        const s=M.v4Visible(v),q=opening(M,s)
        const {target,hp,plan}=q
        const e=plan.first,lord=s.units.find(t=>t.id===target)
        const expected=game.fire[0]
        assert.deepEqual([round,target,hp,e.id,e.p.x,e.p.y,plan.slots,plan.damage],
          [expected.round,expected.target,expected.hp,expected.id,expected.x,expected.y,expected.slots,expected.damage])
        function shot(board,item){
          const u=board.units.find(t=>t.id===item.id)
          const from={...u,x:item.p.x,y:item.p.y}
          const odds=M.forecast(board,from,lord,M.stats(u).attacks[item.attack])
          const dist=distribution(M,from,lord,odds)
          if(dist)assert.ok(Math.abs(dist.reduce((n,[d,p])=>n+d*p,0)-item.dealt)<1e-6)
          return dist
        }
        const board=place(s,e.id,e.p)
        board.units=board.units.map(u=>u.id===e.id?{...u,mp:0,acted:true}:u)
        const rest=assign(lanes(masked(M,s),board,lord,publicField(M,s),false))
        assert.equal(rest.length+1,plan.slots)
        const probability=chance(hp,[shot(s,e),...rest.map(t=>shot(board,t))])
        return {round,target,hp,slots:plan.slots,staticSlots:plan.staticSlots,damage:plan.damage,probability}
      }
      assert.ok(g.act(a))
    }
    throw Error('Missing decision')
  }finally{g.dispose()}
}
function trials(dir){
  const get=name=>read(join(home,dir,name+'.json'))
  const rows=get('rows'),s=get('summary')
  assert.equal(digest(get('plan')),s.key)
  assert.equal(digest(rows),s.hash)
  return rows
}
export function run(verify=false){
  const {rows:jobs}=source(),get=input(),M=runtime(),undo=installKnownForts(M)
  const plain=trials(dirs.plain),rows=[]
  try{
    for(const axis of ['pressure','flank'])for(const t of trials(dirs[axis])){
      if(!t.fire.length)continue
      const base=plain.find(a=>a.id===t.id&&a.axis===axis)
      const {proof}=get(jobs.find(a=>a.i+'/'+a.seat===t.id))
      const load=(k,link)=>{
        const b=packed(join(home,dirs[k],axis,t.id.replace('/','-')+'.json.gz'))
        assert.equal(b.link,link)
        assert.equal(link,digest([b.request,b.game]))
        return b.game
      }
      const game=load(axis,t.link),control=load('plain',base.link)
      const estimate=inspect(M,proof,game)
      const {round,target}=estimate
      const act=g=>replay(proof.row,g.data,round,target)
      const before=act(control),after=act(game)
      rows.push({id:t.id,axis,estimate,before,after,winner:t.score.win,original:base.score.win})
    }
  }finally{undo()}
  const plan={revision,dirs}
  const key=digest(plan),dir=join(home,'detach/chance',key)
  const measured=rows.filter(t=>t.estimate.probability)
  const summarize=xs=>{
    const count=f=>xs.filter(f).length
    return {n:xs.length,expected:xs.reduce((n,t)=>n+t.estimate.probability.kill,0),
      direct:count(t=>t.after.hits.some(a=>a.next===0)),byEnd:count(t=>!t.after.end.theirs),
      before:count(t=>!t.before.end.theirs),won:count(t=>t.winner),gained:count(t=>t.winner&&!t.original)}
  }
  const summary={key,hash:digest(rows),n:rows.length,sample:summarize(measured),
    low:summarize(measured.filter(t=>t.estimate.probability.kill<.5)),
    high:summarize(measured.filter(t=>t.estimate.probability.kill>=.5)),
    newKills:rows.filter(t=>t.before.end.theirs&&!t.after.end.theirs).map(t=>t.id),
    missed:rows.filter(t=>t.after.end.theirs&&!t.before.end.theirs).map(t=>t.id)}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)run(process.argv.includes('--verify'))
