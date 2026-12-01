// Runs only packaged classroom recipes. Player programs use the game's restricted interpreter.
importScripts('/offline/python/pyodide.js')
const python = loadPyodide({ indexURL: new URL('/offline/python/', self.location.href).href })
let queued = Promise.resolve()

async function mount(py, name, remote = name) {
  const path = '/labs/' + name
  if (py.FS.analyzePath(path).exists) return
  const response = await fetch('/offline/labs/' + remote)
  if (!response.ok) throw new Error('Missing lab asset: ' + remote)
  py.FS.writeFile(path, new Uint8Array(await response.arrayBuffer()))
}

async function execute({ route, input }) {
  const py = await python
  py.FS.mkdirTree('/labs/fixtures')
  py.FS.mkdirTree('/labs/.cache')
  const data = route === 'data'
  const vision = route === 'vision'
  const needsImages = vision || ['opencv', 'yolox'].includes(input.recipe)
  const detects = input.recipe === 'yolox' || ['detect', 'boxes'].includes(input.mode)
    || (input.mode === 'project' && input.action === 'run')
  const packages = ['sqlite3']
  if (data || ['analysis', 'pandas'].includes(input.recipe)) packages.push('pandas')
  if (input.recipe === 'numpy') packages.push('numpy')
  if (needsImages) packages.push('opencv-python')
  await py.loadPackage(packages)
  await mount(py, 'runner.py')
  if (data) await Promise.all([mount(py, 'data_course.py'), mount(py, 'fixtures/station-readings.json')])
  if (vision) await mount(py, 'vision_course.py')
  if (detects || input.mode === 'project') {
    await mount(py, 'fixtures/labrador.jpg')
    if (vision) await mount(py, 'fixtures/astronaut.png')
  }
  if (detects) await mount(py, '.cache/object_detection_yolox_2022nov.onnx', 'model.onnx')
  py.globals.set('request_json', JSON.stringify(input))
  py.globals.set('route', route)
  // Only the validated JSON becomes input. No code in the request is evaluated.
  const result = JSON.parse(py.runPython(`
import json, sys
if '/labs' not in sys.path:
    sys.path.insert(0, '/labs')
request = json.loads(request_json)
if route == 'data':
    import data_course
    if 'tables' not in globals():
        fixture = json.loads(data_course.FIXTURE.read_text())
        raw = data_course.pd.DataFrame(fixture['rows'], columns=fixture['columns'])
        clean, _, _ = data_course.clean_readings(raw, dict(trim=True, dropMissing=True, deduplicate=True))
        tables = {'raw': raw, 'clean': clean}
    result = data_course.run_course(request, tables)
elif route == 'vision':
    import vision_course
    if 'workbench' not in globals():
        workbench = vision_course.Workbench(include_images=True)
    result = workbench.run(request)
else:
    import runner
    if request['recipe'] == 'sql':
        result = runner.sqlite_supplies(request['parameters'])
    else:
        result = runner.RECIPES[request['recipe']](request['parameters'])
json.dumps(result, allow_nan=False, separators=(',', ':'))
`))
  if (input.recipe === 'sql') {
    if (!self.warehouseSQL) importScripts('/offline/duckdb/warehouse-sql.js')
    return self.warehouseSQL.compare(result, input.parameters)
  }
  return result
}

self.onmessage = event => {
  const { id } = event.data
  queued = queued.then(async () => {
    try {
      self.postMessage({ id, result: await execute(event.data) })
    } catch (error) {
      console.error('Offline laboratory', error)
      self.postMessage({ id, error: 'lab-failed' })
    }
  })
}
