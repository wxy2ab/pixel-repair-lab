import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {plans,guard,player,propose} from '../scripts/mistvale-evolution-inlet-lance-breakwater-guard.mjs'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual,plain=x=>JSON.parse(JSON.stringify(x))
const fail=()=>assert.fail('No real action or private stream allowed when proposing')

async function bundled(){
  const out=await build({entryPoints:['scripts/mistvale-evolution-inlet-lance-breakwater-guard.mjs'],
    bundle:true,platform:'browser',format:'iife',globalName:'water',target:'es2022',minify:true,
    write:false,metafile:true})
  eq(Object.values(out.metafile.outputs)[0].imports,[])
  const code=out.outputFiles[0].text
  assert.doesNotMatch(code,/node:|\b(?:require|process|document|traceHash|replay|fetch|winner|XMLHttpRequest)\b|Math\.random/)
  return new Script(code+'\n;water').runInNewContext({})
}

test('no intervention preserves base construction, private memory and record timing',()=>{
  assert.equal(player,guard)
  assert.throws(()=>guard(null,{...plans.focus,turns:4}),/Invalid/)
  assert.throws(()=>guard(null,{...plans.focus,steps:4}),/Invalid/)
  const M={v4Visible:v=>v},events=[]
  const driver={next:()=>({kind:'end'})}
  const base=v=>{events.push(v.round);return driver}
  const wrap=(_M,ctx,ordinary,record)=>{eq(ordinary,base);eq(record,fail);return ordinary}
  const start=guard(wrap,plans.focus)(M,{notify:fail},base,fail)
  for(const round of [1,5,6,22,40,41]){
    const v={phase:'playing',side:0,round,units:[]}
    assert.equal(start(v),driver)
  }
  eq(events,[1,5,6,22,40,41])
})

function runBranch(rt,web,src,ref,seat,turn,name){
  const {M,mask}=rt,{m}=src,g=open(m.config),q=plans[name]
  try{
    g.s.rng=g.s.rng>>>0
    const view=()=>{const v=g.view();v.config.seed=0;return v}
    const offset=ref.data.trace.findIndex(([k,r])=>k===seat&&r===turn)
    assert.ok(offset>0)
    for(const [k,r,a] of ref.data.trace.slice(0,offset)){
      eq([g.side,g.s.round],[k,r]);assert.ok(g.act(a))
    }
    const events=[],end={kind:'end'},calls=[],base=v=>{
      calls.push(v.round)
      return {next:()=>end}
    }
    const protect=mask.wrap(s=>({next(v=s){
      const before=digest(v)
      const api=Object.create(M,{act:{value:fail},fight:{value:fail}})
      const p=propose(api,v,q)
      eq(plain(web.propose(api,v,q)),plain(p))
      eq(digest(v),before)
      const started=guard(null,{...q,turns:1})(api,{notify:false},base)
      const first=started(v)
      eq(first.next(v),p.action)
      eq(started(v).next(v),end)
      // Invalidate the entire situation between a recommendation and
      // execution. The next call must use the fresh view, never a quote.
      const stale=guard(null,q)(api,{},base)(v)
      const quiet=Object.create(v,{units:{value:v.units.filter(u=>!u.side),enumerable:true,writable:true}})
      eq(stale.next(quiet),end)
      eq(digest(v),before)
      return p
    }}))
    const initial=protect(view()).next(view())
    eq(calls.splice(0),[turn,turn])
    const begin=mask.wrap(guard(null,q)(M,{notify:t=>events.push(t)},base))
    const driver=begin(view())
    for(let n=0;n<=3;n++){
      const v=view(),before=digest(v),a=driver.next(v)
      eq(digest(v),before)
      if(a===end)break
      const event=events.at(-1)
      eq([event.stage,event.plan,event.round,event.action],['breakwater',name,turn,a])
      if(!n)eq(a,initial.action)
      if(a.kind==='move'){
        const p=M.moves(v,a.id,false).find(t=>t.x===a.x&&t.y===a.y&&t.z===a.z)
        assert.ok(p&&p.path.every(x=>!v.fog||M.explored(v,x)))
      }else{
        eq(a.kind,'attack')
        assert.ok(M.preview(v,a.id,a.target,a.attack))
      }
      assert.ok(g.act(a),'The original engine must accept every intervention')
      if(event.why==='screen'){
        const s=M.v4Visible(view()),u=s.units.find(t=>t.id===a.id)
        for(const id of event.protects){
          const t=s.units.find(t=>t.id===id)
          assert.ok(s.units.some(f=>f.side&&M.canScreen(f,t,u)&&M.stats(f).attacks.some(
            w=>!w.magic&&M.distance(f,t)<=w.reach)))
        }
      }
    }
    eq(calls,[turn])
    return events
  }finally{g.dispose()}
}

test('protected SEARCH excerpts, two executable branches and a two-archer follow-up',async()=>{
  const web=await bundled(),rt=runtime()
  try{
    const src=source(118),ref=control(src)
    const a=runBranch(rt,web,src,ref,1,18,'screen')
    const b=runBranch(rt,web,src,ref,1,18,'focus')
    eq(a.map(e=>e.why),['screen'])
    eq(b.map(e=>e.why),['aim','fire','screen'])
    eq(b[1].action.id,b[0].action.id)
    eq(b[1].action.target,b[0].target)
    assert.notDeepEqual(a[0].action,b[0].action)
    const other=source(9)
    const pair=runBranch(rt,web,other,control(other),1,10,'focus')
    eq(pair.map(e=>e.why),['aim','fire','strike'])
    eq(pair[0].allies,1)
    eq(pair[1].action.target,pair[2].action.target)
    assert.notEqual(pair[1].action.id,pair[2].action.id)
  }finally{rt.close()}
})
