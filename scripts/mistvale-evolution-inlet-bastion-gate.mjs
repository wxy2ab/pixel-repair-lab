// Predeclared, public round-four screen. No terminal metric, previous
// game or future sight is a feature. The incumbent runs on abstention.
export function gate(x){
  if(!x||x.round!==4||x.unseen||x.holes<3||x.usStep<=x.themStep)return 'incumbent'
  if(x.usAdvance>=3&&x.usStep<=3.5)return 'incumbent'
  if(x.shelter>=4&&x.us4===0&&x.them4>=4)return 'evade-late'
  return 'guard-late'
}
