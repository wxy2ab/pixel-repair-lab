// This tiny table is the only part of the offline plan selector needed
// at game time. The ongoing seat driver still re-evaluates the live map.
export function lookup(config,policy){
  const {sides,fog,size}=config
  return policy[sides+'/'+fog+'/'+size]?.pick??'base'
}
