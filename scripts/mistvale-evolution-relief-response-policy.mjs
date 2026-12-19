// Pure choices for the pre-attack board; these are hypotheses, not a
// replacement controller. A non-acceptance keeps the chosen solo line.
export const names=['ready','stationary','half','armed','safe','company','range','unchanged','affordable','all','none']
export function choose(x,rule='ready'){
  if(!x)return false
  switch(rule){
    case 'ready':return x.role==='archer'&&x.front<=0&&x.fixed>0
    case 'stationary':return !x.changed&&x.front<=0
    case 'half':return x.fixed>=.5*x.free
    case 'armed':return x.fixed>0
    case 'safe':return x.front<=0
    case 'company':return x.company>=2
    case 'range':return x.role==='archer'
    case 'unchanged':return !x.changed
    case 'affordable':return x.balance>0
    case 'all':return true
    case 'none':return false
    default:throw Error('Unknown guard rule')
  }
}
export function mode(x,rule='ready',otherwise='solo'){
  if(!['solo','base'].includes(otherwise))throw Error('Invalid alternative')
  if(!x)return false
  if(choose(x,rule))return 'joint'
  return otherwise==='solo'&&x.changed?'solo':false
}
