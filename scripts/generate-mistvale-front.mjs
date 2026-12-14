import {generateFront} from './mistvale-front-data.mjs'
await generateFront(Number(process.argv[2]??4),process.argv.includes('--resume'))
