import { GENERALS, type General } from '../../src/web/minigames/dragon-claw/generals'
import officers from './art/officers.webp'

export function Portrait({ general }: {general: General}) {
  const col = GENERALS.findIndex(g => g.id === general.id) % 5
  return <span aria-hidden="true" style={{ display:'block', width:'100%', aspectRatio:'1',
    backgroundImage:'url(' + officers + ')', backgroundSize:'500% 200%', backgroundPosition:col * 25 + '% ' + general.side * 100 + '%' }} />
}
