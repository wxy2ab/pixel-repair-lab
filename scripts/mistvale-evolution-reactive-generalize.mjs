// A short, fixed vocabulary keeps a single positive example from encoding a
// turn number, actor ID, seat, coordinate or an exact floating point value.
import {category} from './mistvale-evolution-adaptive-recipe.mjs'

// Keep this evaluator self-contained for Function.toString() browser exports.
export function matches(predicate,option,plans){
  if(!Array.isArray(predicate)||!predicate.length||predicate.length>2||!option?.x)return false
  const x=option.x
  return predicate.every(test=>{
    switch(test){
      case 'visible':return x.visible===1
      case 'exposed':return x.guarded<=1
      case 'close':return x.near<=2
      case 'distant':return x.near>16
      case 'noSupport':return x.region===0
      case 'readyPair':return x.ready>=2
      case 'oneFront':return x.alternatives===1
      case 'heavyOdds':return x.troops>0&&x.foes*2>=x.troops*3
      // The leader is excluded from the ready set in the axis menu.
      case 'allReady':return x.ready>0&&x.ready===x.troops-1
      case 'outnumbered':return x.sides>1&&x.foes>x.troops*(x.sides-1)
      case 'sameTarget':{
        const old=plans?.[0]?.plan?.actions?.[0]?.target
        return old!=null&&old===option.plan?.actions?.[0]?.target
      }
      case 'better':return x.gain>0
      case 'noCounter':return x.taken===0
      case 'lowLoss':return x.loss<=.25
      case 'pressure':return x.pressure>=.1
      case 'likelyKill':return x.kill>=.75
      case 'gemShortage':return x.left_gem<=1
      case 'gemIncome':return x.yield_gem>0
      case 'funded':return x.price>0&&x.reserve>=x.price
      case 'veteran':return x.level>=10
      case 'wounded':return x.hp>0&&x.life*2<=x.hp
      case 'strong':return x.power>=40
      case 'keepRange':return x.reachGain===0
      case 'morePower':return x.powerGain>0
      default:return false
    }
  })
}

// Prefer natural combinations such as the target's visibility and proximity.
// A pair can also guard against a false match if the other signal was
// constant on this particular path (e.g. an unseen spawn with zero guards).
const pairs={
  concentrate:[['visible','close'],['visible','exposed'],['allReady','distant'],
    ['oneFront','heavyOdds'],['visible','readyPair']],
  redirect:[['visible','outnumbered'],['distant','noSupport']],
  leader:[['sameTarget','better'],['likelyKill','lowLoss'],['noCounter'],['pressure','lowLoss']],
  branch:[['gemShortage','gemIncome']],
  capital:[['gemShortage','funded']],
  promote:[['wounded','strong'],['morePower','keepRange']],
  bond:[['keepRange','morePower']],
  levelHero:[['veteran','funded']]
}

function learn(name,offers){
  const templates=Object.hasOwn(pairs,name)?pairs[name]:[]
  const target=offers.at(-1),prior=offers.slice(0,-1)
  const test=(p,t)=>matches(p,t.option,t.plans)
  const fits=p=>test(p,target)&&prior.every(t=>!test(p,t))
  const preferred=templates.find(fits)
  if(preferred)return [...preferred]
  // When the witness actually waited, also search other one- and two-test
  // separators within the same family. Never weaken a first-offer guard.
  if(!prior.length)return
  const atoms=[...new Set(templates.flat())].filter(k=>test([k],target))
  for(const k of atoms)if(fits([k]))return [k]
  for(const [i,k] of atoms.entries())for(const other of atoms.slice(i+1))
    if(fits([k,other]))return [k,other]
}

const same=(option,expected)=>JSON.stringify(category(option))===JSON.stringify(expected)

export function generalize({steps,menus}){
  const result=[]
  let offers=[]
  for(const {kind,plans,choice} of menus){
    const step=steps[result.length]
    let index=-1
    if(step&&step.kind===kind&&same(plans[0],step.from)){
      let rank=0
      for(let i=1;i<plans.length;i++)if(same(plans[i],step.to)&&rank++===step.rank){
        index=i
        offers.push({option:plans[i],plans})
        break
      }
    }
    // Reject an inconsistent witness before learning from it. A fallback
    // ordinal must reproduce exactly the same menu and within-category rank.
    const expected=index>0&&offers.length===step.offer?index:0
    if(choice!==expected)throw Error('Inconsistent winning menu')
    if(!choice)continue
    const predicate=learn(step.to.name,offers)
    const next={...step}
    if(predicate)next.predicate=predicate
    result.push(next)
    offers=[]
  }
  if(result.length!==steps.length)throw Error('Incomplete winning menus')
  return result
}
