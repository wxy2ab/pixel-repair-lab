import { useEffect, useMemo, useState } from 'react'
import { embeddedDefaults, runEmbedded, runEmbeddedChecks } from '../engine/embedded'
import { embeddedLabels, type EmbeddedFrame, type EmbeddedLevel, type EmbeddedMode, type EmbeddedSettings } from '../shared/embedded'
import type { Locale, Localized } from '../shared/types'
import { CommandDesk } from './Classroom'
import { DeviceWindow } from './DeviceWindow'
import './embedded-lesson.css'

type NodeId = EmbeddedFrame['node']
type Props = { level: EmbeddedLevel; locale: Locale; onComplete: () => void; onMistake?: () => void }

const names = (zh: string, en: string): Localized => ({ zh, en })
const instruments: Record<EmbeddedMode, Localized> = {
  cycle: names('单片机运行观察台', 'Microcontroller cycle monitor'),
  gpio: names('GPIO 引脚测试台', 'GPIO pin tester'),
  adc: names('ADC 读数表', 'ADC meter'),
  pwm: names('PWM 示波器', 'PWM oscilloscope'),
  sampling: names('传感器采样记录仪', 'Sensor data logger'),
  uart: names('UART 串口监视器', 'UART serial monitor'),
  i2c: names('I²C 总线分析仪', 'I²C bus analyzer'),
  spi: names('SPI 总线分析仪', 'SPI bus analyzer'),
  station: names('温度巡检站', 'Temperature monitoring station'),
}
const nodeLabels: Record<NodeId, Localized> = {
  sensor: names('传感器', 'Sensor'), memory: names('存储器', 'Memory'), cpu: names('处理器', 'CPU'),
  pin: names('引脚', 'Pins'), bus: names('通信总线', 'Bus'), output: names('输出', 'Output'),
}
const specialNodes: Partial<Record<EmbeddedMode, Partial<Record<NodeId, Localized>>>> = {
  gpio: { sensor: names('按钮', 'Button'), pin: names('GPIO', 'GPIO') },
  adc: { cpu: names('转换器', 'ADC') },
  pwm: { cpu: names('定时器', 'Timer'), pin: names('PWM 引脚', 'PWM pin') },
  sampling: { memory: names('采样窗口', 'Sample window'), output: names('报警计数', 'Alert count') },
  uart: { cpu: names('位时钟', 'Bit timing'), bus: names('TX 线路', 'TX line'), output: names('接收器', 'Receiver') },
  i2c: { bus: names('SDA · SCL', 'SDA · SCL'), memory: names('探头寄存器', 'Probe register') },
  spi: { bus: names('SPI 总线', 'SPI bus'), memory: names('器件寄存器', 'Device register') },
  station: { sensor: names('温度探头', 'Temp probe'), memory: names('探头寄存器', 'Probe register'),
    bus: names('SDA · SCL', 'SDA · SCL'), output: names('灯和风扇', 'Lamp & fan') },
}

function numberLabel(n: number | undefined, locale: Locale) {
  if (n === undefined) return '—'
  return n === -1 ? names('无读数', 'No reading')[locale] : String(n)
}

function SignalBoard({ mode, frames, cursor, locale, onRecall }: {
  mode: EmbeddedMode; frames: EmbeddedFrame[]; cursor: number; locale: Locale; onRecall: (index: number) => void
}) {
  const nodes = [...new Set(frames.map(frame => frame.node))]
  const visible = frames.slice(0, cursor + 1)
  const active = frames[cursor]
  const waveFrame = visible.findLast(frame => frame.waves?.length)
  const waves = waveFrame?.waves
  const i2cByte = waveFrame?.i2cByte
  return <>
    <div className="embedded-pcb" role="group" aria-label={names('实验信号通路', 'Experimental signal path')[locale]}>
      <div className="embedded-pcb-head"><b>ESP32</b><span>DevKitC</span></div>
      <div className="embedded-nodes">
        {nodes.map(node => {
          const index = visible.findLastIndex(frame => frame.node === node)
          const last = visible[index]
          const name = (specialNodes[mode]?.[node] ?? nodeLabels[node])[locale]
          return <button type="button" key={node} className="embedded-module" data-node={node}
            disabled={!last} aria-label={last ? name + ' · ' + last.label[locale] : name}
            onClick={() => onRecall(index)} data-active={active?.node === node} data-seen={Boolean(last)}>
            <span className="embedded-module-icon" aria-hidden="true"><i /></span>
            <b>{name}</b><span className="embedded-module-value">{last?.value ?? '—'}</span>
          </button>
        })}
      </div>
    </div>
    {waves && <div className="embedded-scope" aria-label={names('引脚波形', 'Pin waveform')[locale]}>
      {waves.map(wave => {
        const cells = mode === 'uart' ? 11 : wave.bits.length
        const width = cells * 12
        const grid = i2cByte ? 9 : Math.min(cells, 16)
        let labels: string[] = []
        if (mode === 'uart') labels = ['Idle', 'Start', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'Stop']
        if (i2cByte && wave.pin === 'SDA') {
          labels = i2cByte === 'address' ? ['A6', 'A5', 'A4', 'A3', 'A2', 'A1', 'A0', 'R/W'] : ['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0']
          labels.push(wave.bits.at(-1) === 0 ? 'ACK' : 'NACK')
        }
        const path = wave.bits.map((bit, i) => (i === 0 ? 'M0 ' : 'V') + (bit ? 4 : 24) + ' H' + (i + 1) * 12).join(' ')
        return <div key={wave.pin} className="embedded-wave">
          <b>{wave.pin}</b><svg role="img" aria-label={wave.pin + ' ' + wave.bits.join(' ')}
            viewBox={`0 0 ${width} 28`} preserveAspectRatio="none">
            {i2cByte && <rect x={width * 8/9} y="0" width={width/9} height="28" />}
            {Array.from({ length: grid }, (_, i) => <line key={i} x1={width * i / grid} x2={width * i / grid} y1="0" y2="28" />)}
            <path d={path} vectorEffect="non-scaling-stroke" />
          </svg>
          {labels.length > 0 && <div className="embedded-wave-axis" data-byte={i2cByte}
            style={{ gridTemplateColumns: `repeat(${labels.length},minmax(0,1fr))` }}>
            {labels.map(label => <span key={label}>{label}</span>)}
          </div>}
        </div>
      })}
    </div>}
  </>
}

function OutputDisplay({ mode, outputs, locale }: { mode: EmbeddedMode; outputs: Record<string, number>; locale: Locale }) {
  if (mode === 'adc') return <div className="embedded-adc">
    <span>ADC · 12 bit</span><div><meter aria-label={embeddedLabels.raw[locale]} value={outputs.raw} min={0} max={4095} />
      <small><b>0</b><b>{outputs.raw} / 4095</b></small></div>
  </div>
  if (mode !== 'cycle' && mode !== 'gpio' && mode !== 'station') return null
  const lit = Boolean(mode === 'station' ? outputs.alarm : outputs.lamp)
  return <div className="embedded-actuators">
    <span className="embedded-led" data-lit={lit} aria-hidden="true" />
    <b>{lit ? names('灯亮', 'Lamp on')[locale] : names('灯灭', 'Lamp off')[locale]}</b>
    {mode === 'station' && <>
      <span className="embedded-fan" data-spinning={outputs.fanDuty > 0} aria-hidden="true">✣</span>
      <b>{names('风扇', 'Fan')[locale]} · {outputs.fanDuty}%</b>
    </>}
  </div>
}

function SamplingPlot({ frames, cursor, settings, locale }: {
  frames: EmbeddedFrame[]; cursor: number; settings: EmbeddedSettings; locale: Locale
}) {
  const samples = frames.slice(0, cursor + 1).flatMap(frame => frame.temperatureSample ? [frame.temperatureSample] : [])
  if (!samples.length) return null
  const { first, spike, last, threshold } = settings
  const min = Math.floor((Math.min(first, spike, last, threshold) - 1) / 5) * 5
  const max = Math.ceil((Math.max(first, spike, last, threshold) + 1) / 5) * 5
  const x = (index: number) => 37 + index * 112
  const y = (value: number) => 65 - 52 * (value - min) / (max - min)
  const series = [
    { key: 'raw', label: names('探头采样', 'Probe samples')[locale] },
    { key: 'filtered', label: names('程序读数', 'Program readings')[locale] },
  ] as const
  const label = series.map(({ key, label }) => label + ' ' + samples.map(sample => sample[key]).join(', ') + ' °C').join(' · ')
  return <div className="embedded-sample-plot">
    <div className="embedded-plot-key">{series.map(item => <span key={item.key} data-series={item.key}>{item.label}</span>)}
      <span data-series="threshold">{names('门槛', 'Threshold')[locale]} {threshold} °C</span></div>
    <svg role="img" aria-label={label} viewBox="0 0 286 85">
      <text x="0" y="16">{max}°</text><text x="0" y="68">{min}°</text>
      <line x1="23" x2="278" y1={y(threshold)} y2={y(threshold)} className="embedded-threshold" />
      {[0, 1, 2].map(i => <text key={i} x={x(i)} y="80" textAnchor="middle">{i + 1}</text>)}
      {series.map(({ key }) => <g key={key} data-series={key}>
        <polyline points={samples.map((sample, i) => x(i) + ',' + y(sample[key])).join(' ')} />
        {samples.map((sample, i) => <circle key={i} cx={x(i)} cy={y(sample[key])} r={key === 'raw' ? 4 : 2} />)}
      </g>)}
    </svg>
  </div>
}

function Readings({ goal, outputs, locale }: { goal?: Record<string, number>; outputs?: Record<string, number>; locale: Locale }) {
  const entries = Object.keys(goal ?? outputs ?? {})
  if (!entries.length) return null
  return <table className="embedded-readings">
    <thead><tr><th scope="col">{names('测量项', 'Measure')[locale]}</th>
      {goal && <th scope="col">{names('目标', 'Target')[locale]}</th>}
      <th scope="col">{names('实测', 'Measured')[locale]}</th></tr></thead>
    <tbody>{entries.map(key => <tr key={key} data-match={goal && outputs ? goal[key] === outputs[key] : undefined}>
      <th scope="row">{embeddedLabels[key]?.[locale] ?? key}</th>
      {goal && <td>{numberLabel(goal[key], locale)}</td>}
      <td><span>{numberLabel(outputs?.[key], locale)}</span>
        {goal && outputs && <small aria-label={goal[key] === outputs[key] ? names('符合目标', 'Matches')[locale] : names('与目标不同', 'Different')[locale]}>
          {goal[key] === outputs[key] ? '✓' : '≠'}
        </small>}
      </td>
    </tr>)}</tbody>
  </table>
}

function EmbeddedBench({ level, locale, onComplete, onMistake }: Props) {
  const { embedded } = level
  const [settings, setSettings] = useState(() => ({ ...embeddedDefaults[embedded.mode], ...embedded.initial }))
  const [scenarioIndex, setScenarioIndex] = useState(0)
  const [cursor, setCursor] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [checks, setChecks] = useState<ReturnType<typeof runEmbeddedChecks>>()
  const scenario = embedded.cases?.[scenarioIndex - 1]
  const trialSettings = useMemo(() => ({ ...settings, ...scenario?.inputs }), [settings, scenario])
  const run = useMemo(() => runEmbedded(embedded.mode, trialSettings), [embedded.mode, trialSettings])
  const end = run.frames.length - 1
  const finished = cursor === end
  const frame = run.frames[cursor]
  const passed = checks?.every(check => check.passed)
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      const next = Math.min(end, cursor + 1)
      setCursor(next)
      if (next === end) setPlaying(false)
    }, 850)
    return () => window.clearTimeout(timer)
  }, [playing, end, cursor])

  function resetTrace() {
    setPlaying(false)
    setCursor(-1)
    setChecks(undefined)
  }
  function play() {
    if (!playing && (finished || cursor === -1)) setCursor(0)
    setPlaying(!playing)
  }
  function step(direction: number) {
    setPlaying(false)
    setCursor(Math.max(-1, Math.min(end, cursor + direction)))
  }
  function verify() {
    if (!finished || checks) return
    const results = runEmbeddedChecks(embedded, settings)
    setChecks(results)
    if (results.every(result => result.passed)) onComplete()
    else onMistake?.()
  }
  return <div className="classroom-split embedded-bench" data-testid="embedded-bench">
    <DeviceWindow kind="instrument" locale={locale} title={instruments[embedded.mode][locale]}>
      <SignalBoard mode={embedded.mode} frames={run.frames} cursor={cursor} locale={locale} onRecall={index => {
        setPlaying(false)
        setCursor(index)
      }} />
      {embedded.mode === 'sampling' && <SamplingPlot frames={run.frames} cursor={cursor} settings={trialSettings} locale={locale} />}
      {finished && <OutputDisplay mode={embedded.mode} outputs={run.outputs} locale={locale} />}
      <div className="embedded-trace" aria-live={playing ? 'off' : 'polite'}>
        <div className="embedded-trace-head"><b>{frame?.label[locale] ?? names('等待运行', 'Ready to run')[locale]}</b>
          <span>{cursor + 1} / {run.frames.length}</span></div>
        <output data-testid="embedded-frame-value">{frame?.value ?? '—'}</output>
        <div className="embedded-source"><span>{names('伪代码', 'Pseudocode')[locale]}</span><code>{frame?.code ?? '—'}</code></div>
      </div>
      <div className="embedded-transport">
        <button type="button" className="primary-button" data-testid="embedded-play" onClick={play}>
          {playing ? names('暂停', 'Pause')[locale] : finished ? names('重新播放', 'Replay')[locale]
            : cursor >= 0 ? names('继续播放', 'Resume')[locale] : names('运行实验', 'Run experiment')[locale]}</button>
        <button type="button" className="subtle-button" onClick={() => step(-1)} disabled={cursor <= 0}>
          {names('上一步', 'Previous step')[locale]}</button>
        <button type="button" className="subtle-button" data-testid="embedded-step" onClick={() => step(1)} disabled={finished}>
          {names('执行一步', 'Step once')[locale]}</button>
      </div>
    </DeviceWindow>
    <CommandDesk locale={locale}>
      <div className="embedded-controls">
        {Boolean(embedded.cases?.length) && <label className="embedded-scenario">
          {names('试运行工况', 'Test conditions')[locale]}
          <select value={scenarioIndex} onChange={event => {
            setScenarioIndex(Number(event.target.value))
            resetTrace()
          }}>
            <option value={0}>{names('起始工况', 'Starting conditions')[locale]}</option>
            {embedded.cases?.map((item, index) => <option key={index} value={index + 1}>{item.label[locale]}</option>)}
          </select>
        </label>}
        {embedded.controls.map(control => <fieldset key={control.key} data-control={control.key}>
          <legend>{control.label[locale]}</legend>
          <div className="embedded-choices">{control.options.map(option => <button key={option.value}
            type="button" className="subtle-button" aria-pressed={settings[control.key] === option.value}
            onClick={() => {
              if (settings[control.key] === option.value) return
              resetTrace()
              setSettings({ ...settings, [control.key]: option.value })
            }}>{option.label[locale]}</button>)}</div>
        </fieldset>)}
        <button type="button" className="subtle-button embedded-reset" onClick={() => {
          resetTrace()
          setScenarioIndex(0)
          setSettings({ ...embeddedDefaults[embedded.mode], ...embedded.initial })
        }}>{names('复位实验台', 'Reset bench')[locale]}</button>
        <Readings locale={locale} goal={scenario?.goal ?? embedded.goal} outputs={finished ? run.outputs : undefined} />
        <button type="button" className="primary-button embedded-check" data-testid="embedded-check" disabled={!finished || Boolean(checks)} onClick={verify}>
          {embedded.goal ? names('验证实验', 'Check experiment')[locale] : names('记录观察', 'Record observations')[locale]}</button>
        {checks && <div className="embedded-report">
          <p role="status" data-task-success={passed || undefined} data-pass={passed}>{passed
            ? embedded.goal ? names('实测结果都符合目标。', 'All readings match the targets.')[locale] : names('本次观察已记录。', 'Observation recorded.')[locale]
            : names('看看哪项读数和目标不同。调整设置，再运行一次。', 'Find the reading that differs. Adjust a setting and run again.')[locale]}</p>
          {checks.length > 1 && checks.map((check, i) => <section key={i} className="embedded-case" data-pass={check.passed}>
            <h3><span>{check.passed ? '✓' : '≠'}</span> {check.label?.[locale] ?? names('起始工况', 'Starting conditions')[locale]}</h3>
            <Readings locale={locale} goal={check.goal} outputs={check.outputs} />
          </section>)}
        </div>}
      </div>
    </CommandDesk>
  </div>
}

export default function EmbeddedLesson(props: Props) {
  return <EmbeddedBench key={props.level.id} {...props} />
}
