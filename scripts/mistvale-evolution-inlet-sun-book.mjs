import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {extend} from './mistvale-evolution-inlet-unlock.mjs'
import {saveBook} from './mistvale-evolution-inlet-book.mjs'

const parent='1c6750de4196020c2efe9ce208b4361e849a968003e67396ef4c571f34491679'
const priorHash='4a78e4e148c385053c391746adaf54e1b14ba997e519eb916dcb6b9c55d4b709'
const inputs=[
  [
    "inlet-bridge-surge-v2",
    "2ce7e734a0e8e5f78780bbb5d1f18092183ccb3bdf0941828b5dfbeb0d3096c7",
    "legacy",
    "e6360dde1072fb0ee848b6b4913a06554a4a1886cb250b6238c3f03fa97902da"
  ]
]
if(import.meta.main){
  const revision=version([...sources('mistvale-evolution-inlet-sun-book.mjs')])
  console.log(JSON.stringify(saveBook(extend(parent,priorHash,inputs,revision),process.argv.includes('--verify'))))
}
