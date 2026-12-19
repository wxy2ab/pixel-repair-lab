import {masked} from './mistvale-evolution-relief-mask.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {sense} from './mistvale-evolution-truce-frames.mjs'
import {risk,response} from './mistvale-evolution-toll-position.mjs'

// truce/survey, after completed training batches 33..42. Independent
// development uses this frozen pair. Historical replay takes earlier fits.
export const weights={"attack":[-3.3018022305272186,0.4607856613034844,-0.17474527051149097,-0.28065459445293256,0.6102887966230058,0.1583099145709043,1.5037575756455421,1.2990370164105416,-1.4431583666766643,0.7013349708535329,-0.2616415635857499,-0.8333313479688338,0.6445633292383424,-1.4450895298713418,-0.6752148509397193,-0.02172047505634571,-0.1698576127792372,0.331003037517558,-0.4453757883663086,0.18704388276395792,0.18704388276395784,3.103059422307817,0.7342698187932989,0.5823801139075779,-0.17489596687245954,-0.002121967488822103,-0.31059871605317046,-0.2168672739010971,-0.46285233603312814,-0.2099520703163023,0.4950006190298026,0.6288245977550304,0.15660802329174137,0.1718800058619472,-0.22626966202002025,-0.3268728590115741,0.038522600224401654,0.38385432457999813,-1.356278127140932,-0.7904718526506855,-0.013443737550335693],"win":[-2.875984549379716,-0.762050452191435,-0.08336362521065849,-0.4122353962957359,-0.3701397372687917,-0.025354159720143172,-0.25213171493856995,0.5510712876755048,-1.2799780294700793,0.01787773290878461,-0.20170138891583508,0.43906121905547507,0.716926344240711,2.429942771609241,0.2324893319607503,-0.5020062670668357,0.2876999394060436,-0.7694134226433771,0.046362638822898684,-0.3446685708022543,-0.3446685708022533,-0.2800752891903324,-0.71720380193929,-0.5175516115275643,0.36427482992728855,-0.7875205595791905,0.8068557142899958,0.1964481059071532,1.0441143299381923,0.04714961835011706,0.3660741325455856,0.3180785936655989,-0.22931724221876343,0.13128062563210136,0.08352102623750166,0.38797528793580327,-0.2542214098741845,0.12369570714909602,0.620842484186187,0.21458223632977996,-0.23525265101017087]}
export function control(M,ctx,{intent},record,model,mode='toll',start=0){
  const P=masked(M),prior=truce(M,ctx,intent,()=>'base')
  let previous
  return live=>{
    const normal=prior(live),now=sense(P,live,previous)
    if(!now)return normal
    const {p,state}=now
    previous=state
    const forecast=risk(model,p),round=live.round,used=new Set()
    const note={round,forecast,change:p.change,town:p.town,zone:state.zones[0]??null,
      intent:state.teams.map(t=>[t.side,t.intent]),roles:state.roles.map(t=>[t.id,t.role,t.partner??null])}
    record(note)
    let end,done=false
    return {next(v=live){
      if(!end){
        const a=normal.next(v)
        if(a.kind!=='end')return a
        end=a
      }
      if(done||round<start||used.size>=4||mode==='flight'&&round>=start+4)return end
      const step=response(P,v,forecast,used,mode)
      if(!step){done=true;return end}
      const {action,reason}=step
      if(used.has(reason))throw Error('Duplicate end-of-turn intervention')
      used.add(reason)
      ctx.notify({round,stage:'toll',reason,action})
      record({round,step})
      return action
    }}
  }
}
export function driver(M,ctx,spec,record=()=>{}){
  return control(M,ctx,spec,record,weights)
}
