// Offline SEARCH audit only. Never import this module into a policy.
// Read one archived base game per map, do not replay or simulate it.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {home,grid,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const study=join(home,'lance-delay-study','a96b19f158a55fba3c7f7a837a906ffe582be0c2d20b6fce4cde01271a95b540')
const old=join(home,'..','inlet-shoal-window','ca95bebb0e8f422682316ce84f060f5c4973447fe7fdd64e61560e24fd86b65b')
const stream=join(home,'lance-round5','50cadbbd797b96bf8e6f8f31122e5e4d5a6d9e91ae2b9dbeee6561a88fc86b0b')
const resume=join(home,'resume','b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0')
const variety=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc')
// All negative statuses in abilities.js, including creature skills and hero art.
const debuffs=new Set(['mark','haze','weaken','fracture','art_loven',
  'unlace','wake','dazzle','sear','sporecloud','venom','discflash'])

// Bind both feature producers and all 36 window digests to the frozen
// study. No page beyond the ninth Series batch can enter this report.
export function* pages(){
  const summary=get(old,'summary'),report=get(study,'through-9'),plan=get(study,'plan')
  eq([plan.split,get(old,'plan').split,get(stream,'plan').split,get(variety,'plan').split],
    ['search','search','search','search'])
  eq([digest(summary),digest(report),report.plan],[
    '7dac66e2bf7afee4e07de622d4312f28e1eb5f17fcb0c6beca93867c965611d0',
    'f644cc094380153084fa76d33805db5d77500a67c9a46a03a212e797984e36a0',digest(plan)])
  let chain=report.plan,prev=digest(get(stream,'plan'))
  for(let j=0;j<36;j++){
    const first=j<27,n=first?184+j:j-26,tag=(first?'grid-':'series-')+n
    const dir=first?old:stream,head=get(dir,'page-'+n),all=get(dir,String(n)),page=get(study,tag)
    eq(head.hash,digest(all))
    if(first)eq(digest(head),summary.pages[j].key)
    else{eq([head.b,head.chain],[n,prev]);prev=digest(head)}
    const rows=first?all.filter(r=>r.group.includes('/limited/')):all
    eq([page.tag,page.chain,page.windows,rows.length],[tag,chain,digest(rows),72])
    chain=digest(page)
    const base=first?join(grid,String(n),head.grid):null
    const p=first?get(base,'plan'):null
    if(first)eq([p.index,p.config.split,digest(p)],[n,'search',head.grid])
    const maps=Map.groupBy(rows,r=>r.i)
    eq(maps.size,24)
    for(const [i,entries] of maps){
      let folder,key,map
      if(first){
        const item=p.tasks.find(t=>t.i===i).items.find(t=>t.arm==='base')
        key=item.link?p.stamp.key:head.grid
        folder=item.link?join(resume,String(n),key):base
        map=p.maps.find(t=>t.i===i)
      }else{
        folder=join(variety,String(i))
        const source=get(folder,'plan')
        eq(source.split,'search')
        key=digest(source);map=source.map
      }
      const refs=head.refs.filter(r=>r.i===i)
      eq([map.i,entries.map(t=>t.seat),refs.map(t=>t.seat)],[i,map.seats,map.seats])
      const file=join(folder,'games',i+'-all-base.json.gz')
      const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(file)))
      const {trace,terrain,repairs,hash}=one.data
      eq([request,link,terrain,repairs,receipt.n,receipt.repairs,receipt.hash],
        [digest([key,i,map.terrain,null,'base']),digest([request,one,receipt]),map.terrain,[],trace.length,0,hash])
      const views=entries.map((t,s)=>{
        const {offset,prefix}=first?t:refs[s]
        eq([refs[s].links.base,offset],[link,trace.findIndex(([seat,r])=>seat===s&&r===5)])
        assert.ok(offset>=0&&t.x&&t.x.shop_limit_actions>0)
        eq(digest(trace.slice(0,offset)),prefix)
        return {seat:s,offset,x:t.x}
      })
      yield {tag,i,terrain,group:page.group,views,trace}
    }
  }
  eq([chain,prev],[report.chain,'710dbf8fb2d6db9701b4c3aa9745e5710fbe7d6eea778998bfc0639e44b9787e'])
}

function counter(){
  return {maps:0,seats:0,visible:{hall:0,vacancy:0,hallAndVacancy:0,offers:0,open:0,lackZero:0,
    immediateRisk:0,immediateDamage:0,mobileThreat:0,ownKill:0,ownDebuff:0,ownPenalty:0,enemyPenalty:0,
    minLordDistance:Infinity},
    postHoc:{spells:0,negativeCasts:0,negativeBySkill:{},negativeThrough5:0,hires:0,hiredSeats:0,hiredWithoutInitialHall:0,
      hiredWithoutInitialSlot:0,hiredAtLackZero:0,builtBeforeHire:0,firstBuildThenHire:0,hireAtOneAction:0,
      movedBeforeHire:0,tradedBeforeHire:0,upgradedBeforeHire:0,upgradedAtPositiveLack:0,preHireSequences:{}}}
}

// Snapshot statistics take no command or result arguments.
function visible(v,x){
  v.hall+=+(x.shop_built_hall>0)
  v.vacancy+=+(x.shop_slots>0)
  v.hallAndVacancy+=+(x.shop_built_hall>0&&x.shop_slots>0)
  v.offers+=+(x.shop_offers>0)
  v.open+=+(x.shop_heroOpen>0)
  v.lackZero+=+(x.shop_heroLack===0)
  v.immediateRisk+=+(x.matrix_risk>0)
  v.immediateDamage+=+(x.matrix_damage>0)
  v.mobileThreat+=+(x.matrix_reach>0)
  v.ownKill+=+(x.matrix_kill>0)
  v.ownDebuff+=+(x.matrix_debuffs>0)
  v.ownPenalty+=+(x.army_penalty<0)
  v.enemyPenalty+=+(x.enemy_penalty<0)
  v.minLordDistance=Math.min(v.minLordDistance,x.matrix_distance)
}

// All commands starting at the offset are POST-DECISION LABELS. Summarize
// the same seat's contiguous R5 turn only. Count its first hire once.
const hall=a=>a.kind==='economy'&&a.op==='build'&&a.type==='hall'
function label(t,{seat,x,offset},trace){
  const actions=[]
  for(let j=offset;j<trace.length;j++){
    const [s,r,a]=trace[j]
    if(s!==seat||r!==5)break
    actions.push(a)
  }
  const first=actions.findIndex(a=>a.kind==='hireHero')
  if(first<0)return
  const before=actions.slice(0,first)
  t.hires+=actions.filter(a=>a.kind==='hireHero').length
  t.hiredSeats++
  t.hiredWithoutInitialHall+=+(x.shop_built_hall===0)
  t.hiredWithoutInitialSlot+=+(x.shop_slots===0)
  t.hiredAtLackZero+=+(x.shop_heroLack===0)
  t.builtBeforeHire+=+before.some(hall)
  t.firstBuildThenHire+=+(first===1&&hall(before[0]))
  t.hireAtOneAction+=+(x.shop_limit_actions===1)
  t.movedBeforeHire+=+before.some(a=>a.kind==='move')
  t.tradedBeforeHire+=+before.some(a=>a.kind==='economy'&&['buy','sell'].includes(a.op))
  const upgrade=before.some(a=>a.kind==='economy'&&a.op==='upgrade'&&a.type==='hall')
  t.upgradedBeforeHire+=+upgrade
  t.upgradedAtPositiveLack+=+(upgrade&&x.shop_heroLack>0)
  const path=before.map(a=>a.kind==='economy'?a.op+'/'+a.type:a.kind).concat('hireHero').join(' > ')
  t.preHireSequences[path]=(t.preHireSequences[path]??0)+1
  return {round:5,seat,offset,hall:x.shop_built_hall,slots:x.shop_slots,open:x.shop_heroOpen,
    gold:x.shop_gold,lack:x.shop_heroLack,limit:x.shop_limit_actions,commands:actions.slice(0,first+1)}
}

export function audit(){
  const total=counter(),groups={},seen=new Set(),examples={negativeCasts:[]}
  for(const {tag,i,terrain,group,views,trace} of pages()){
    assert.ok(!seen.has(terrain))
    seen.add(terrain)
    const g=groups[group]??=counter()
    for(const t of [g,total]){
      t.maps++;t.seats+=views.length
      for(const {x} of views)visible(t.visible,x)
      for(const [seat,r,a] of trace){
        if(a.kind!=='skill')continue
        t.postHoc.spells++
        if(!debuffs.has(a.skill))continue
        t.postHoc.negativeCasts++
        const histogram=t.postHoc.negativeBySkill
        histogram[a.skill]=(histogram[a.skill]??0)+1
        if(r<=5){
          t.postHoc.negativeThrough5++
          if(t===total)examples.negativeCasts.push({tag,i,seat,r,skill:a.skill})
        }
      }
      for(const v of views){
        const example=label(t.postHoc,v,trace)
        if(!example||t!==total)continue
        if(!example.slots)examples.noSlot??={tag,i,...example}
        if(example.lack>0)examples.shortage??={tag,i,...example}
        if(example.limit===1)examples.single??={tag,i,...example}
      }
    }
  }
  eq([total.maps,total.seats],[864,2592])
  return {scope:'SEARCH Grid 184–210, Series 1–9, limited base only',total,groups,postHocExamples:examples}
}
if(import.meta.main)console.log(JSON.stringify(audit(),null,2))
