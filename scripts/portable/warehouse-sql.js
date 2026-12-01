import { BROWSER_RUNTIME, createDuckDB, VoidLogger } from 'duckdb-wasm'

let engine
async function openDatabase() {
  const url = new URL('/offline/duckdb/duckdb-mvp.wasm', self.location.href).href
  const db = await createDuckDB({ mvp: { mainModule: url } }, new VoidLogger(), BROWSER_RUNTIME)
  await db.instantiate()
  db.open({ maximumThreads: 1 })
  return db
}

export async function compare(sqlite, { minimum, zone }) {
  engine ??= openDatabase().catch(error => { engine = undefined; throw error })
  const db = await engine
  const connection = db.connect()
  try {
    connection.query('CREATE TEMP TABLE supplies(item TEXT, zone TEXT, stock INTEGER)')
    const insert = connection.prepare('INSERT INTO supplies VALUES (?, ?, ?)')
    try { for (const row of sqlite.input) insert.query(...row) } finally { insert.close() }
    const query = connection.prepare(sqlite.query)
    try {
      const result = query.query(minimum, zone, zone)
      const duckRows = result.toArray().map(({ item, zone, stock }) => [item, zone, stock])
      return { ...sqlite, engine: sqlite.engine + ' · DuckDB ' + db.getVersion(), duckRows,
        comparisonMatches: JSON.stringify(sqlite.rows) === JSON.stringify(duckRows) }
    } finally { query.close() }
  } finally { connection.close() }
}
