// Public expedition seeds are disjoint from the earlier 331-million lessons.
// Independent salting avoids binding a faction to one terrain size or goal.
import {M,mix} from './mistvale-ehp-runtime.mjs'

export function qMap(index){
  if(!Number.isInteger(index)||index<0||index>=100000)throw new RangeError('Invalid Q map index')
  const seed=431000000+index
  const draw=(i,n)=>mix(seed^Math.imul(i,0x9e3779b9))%n
  const config={
    seed,length:1,race:draw(1,6),size:1+draw(2,2),difficulty:1+draw(3,2),
    sides:draw(4,4)?2:3,mode:draw(5,2)?'war':'city',
    victory:draw(6,2)?'leaders':'eliminate',
    richness:1+draw(7,3),buildings:2+draw(8,4),
    frontier:draw(9,4)?'off':'sanctums',neutral:'off',fog:'off',
  }
  if(config.mode==='city'&&!draw(10,4))
    config.project=['trade','beacon','either'][draw(11,3)]
  if(!draw(12,3))config.townLimits={actions:1+draw(13,3),trade:1+draw(14,2)}
  return M.createExpedition(config)
}
