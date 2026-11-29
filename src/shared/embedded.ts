import { embeddedDefaults, runEmbeddedChecks } from '../engine/embedded'
import type { Issue, LevelMetadata, Localized } from './types'
import type { NumericLab } from './numericLab'

export type EmbeddedMode = 'cycle' | 'gpio' | 'adc' | 'pwm' | 'sampling' | 'uart' | 'i2c' | 'spi' | 'station'
export type EmbeddedSettings = Record<string, number>
export type EmbeddedNode = 'sensor' | 'memory' | 'cpu' | 'pin' | 'bus' | 'output'
export type EmbeddedFrame = {
  node: EmbeddedNode; label: Localized; value: string; code: string
  waves?: { pin: string; bits: number[] }[]
  i2cByte?: 'address' | 'data'
  temperatureSample?: { raw: number; filtered: number; threshold: number }
}
export type EmbeddedRun = { frames: EmbeddedFrame[]; outputs: EmbeddedSettings }
export type EmbeddedLevel = LevelMetadata & {
  kind: 'embedded'
  stage: 'demo' | 'exercise' | 'challenge'
  courseFinal?: true
  embedded: NumericLab<EmbeddedMode>
}

export { embeddedDefaults }
export { embeddedGoalMet } from '../engine/embedded'

export const embeddedLabels: Record<string, Localized> = {
  power: { zh: '供电', en: 'Power' },
  threshold: { zh: '报警温度 (°C)', en: 'Alarm threshold (°C)' },
  reading: { zh: '传感器读数', en: 'Sensor reading' },
  stored: { zh: 'RAM 中的温度 (°C)', en: 'Temperature in RAM (°C)' },
  lamp: { zh: '指示灯（1 表示亮）', en: 'Lamp (1 = on)' },
  pressed: { zh: '按钮状态', en: 'Button state' },
  pin: { zh: 'LED 引脚', en: 'LED pin' },
  activeLow: { zh: '点灯条件', en: 'Light-on condition' },
  level: { zh: '按钮引脚电平', en: 'Button pin level' },
  canDrive: { zh: '引脚可输出（1 表示可以）', en: 'Output capable (1 = yes)' },
  mv: { zh: '传感器电压 (mV)', en: 'Sensor voltage (mV)' },
  fullScale: { zh: '模拟量程 (mV)', en: 'Simulated full scale (mV)' },
  raw: { zh: '12 位 ADC 读数', en: '12-bit ADC reading' },
  saturated: { zh: '达到满量程（1 表示是）', en: 'At full scale (1 = yes)' },
  duty: { zh: '占空比 (%)', en: 'Duty cycle (%)' },
  periodMs: { zh: '周期 (ms)', en: 'Period (ms)' },
  highMs: { zh: '每周期高电平 (ms)', en: 'High time per period (ms)' },
  frequency: { zh: '频率 (Hz)', en: 'Frequency (Hz)' },
  first: { zh: '第一次采样 (°C)', en: 'First sample (°C)' },
  spike: { zh: '第二次采样 (°C)', en: 'Second sample (°C)' },
  last: { zh: '第三次采样 (°C)', en: 'Third sample (°C)' },
  filter: { zh: '滤波方式', en: 'Filter' },
  peakAlarms: { zh: '达到门槛的次数', en: 'Readings at or above threshold' },
  byte: { zh: '发送字节', en: 'Transmit byte' },
  txBaud: { zh: '发送波特率', en: 'Transmit baud rate' },
  rxBaud: { zh: '接收波特率', en: 'Receive baud rate' },
  crossed: { zh: 'TX、RX 接线', en: 'TX/RX wiring' },
  received: { zh: '接收到的字节', en: 'Received byte' },
  accepted: { zh: '可靠接收（1 表示是）', en: 'Reliable reception (1 = yes)' },
  address: { zh: '七位设备地址', en: '7-bit device address' },
  register: { zh: '待读寄存器', en: 'Register to read' },
  pullups: { zh: '总线上拉电阻', en: 'Bus pull-up resistors' },
  ack: { zh: '地址应答（1 表示收到）', en: 'Address ACK (1 = received)' },
  cs: { zh: '片选电平', en: 'Chip select level' },
  command: { zh: '寄存器指令', en: 'Register command' },
  mode: { zh: 'SPI 时钟模式', en: 'SPI clock mode' },
  selected: { zh: '传输时选中器件（1 表示是）', en: 'Device selected during transfer (1 = yes)' },
  temp: { zh: '探头温度 (°C)', en: 'Probe temperature (°C)' },
  alarm: { zh: '报警灯（1 表示亮）', en: 'Alarm lamp (1 = on)' },
  fanDuty: { zh: '风扇 PWM 占空比 (%)', en: 'Fan PWM duty (%)' },
  valid: { zh: '有效读数（1 表示有效）', en: 'Valid reading (1 = yes)' },
}

function validSetting(key: string, value: number): boolean {
  if (!Number.isInteger(value)) return false
  switch (key) {
    case 'power': case 'pressed': case 'activeLow': case 'filter': case 'crossed': case 'pullups': case 'cs':
      return value === 0 || value === 1
    case 'pin': return [18, 19, 21, 22, 23, 25, 26, 32, 33, 34, 35, 36, 39].includes(value)
    case 'mv': return value >= 0 && value <= 3300
    case 'fullScale': return value > 0 && value <= 3300
    case 'duty': return value >= 0 && value <= 100
    case 'periodMs': return value >= 1 && value <= 1000
    case 'txBaud': case 'rxBaud': return value > 0 && value <= 1000000
    case 'address': return value >= 0 && value <= 127
    case 'register': case 'command': case 'byte': return value >= 0 && value <= 255
    case 'mode': return value >= 0 && value <= 3
    default: return value >= 0 && value <= 125
  }
}

export function embeddedIssues(level: EmbeddedLevel): Issue[] {
  const { mode, controls, initial, goal, solution, cases = [] } = level.embedded
  const issues: Issue[] = []
  function issue(path: string, message: string) {
    issues.push({ path, code: 'embedded-config', message })
  }
  const defaults = embeddedDefaults[mode]
  const keys = new Set<string>()
  for (const [key, value] of Object.entries(initial)) {
    if (!Object.hasOwn(defaults, key) || !validSetting(key, value)) issue('/embedded/initial/' + key, 'Use an input and value supported by this instrument.')
  }
  for (const [index, control] of controls.entries()) {
    const values = control.options.map(option => option.value)
    if (keys.has(control.key) || !Object.hasOwn(defaults, control.key)) {
      issue('/embedded/controls/' + index, 'Use a distinct input supported by this instrument.')
    }
    if (new Set(values).size !== values.length || !values.includes(initial[control.key] ?? defaults[control.key]) || !values.every(value => validSetting(control.key, value))) {
      issue('/embedded/controls/' + index + '/options', 'Offer distinct supported values including the starting selection.')
    }
    keys.add(control.key)
  }
  if (level.courseFinal && level.stage !== 'challenge') issue('/courseFinal', 'Mark only a challenge as the course finale.')
  if (level.stage === 'demo') {
    if (goal || solution || cases.length) issue('/embedded', 'Leave the demonstration open for experiments.')
    return issues
  }
  if (!goal || !Object.keys(goal).length || !solution) {
    issue('/embedded', 'Provide measurable output goals and a playable reference solution.')
    return issues
  }
  for (const [key, value] of Object.entries(solution)) {
    if (!controls.find(control => control.key === key)?.options.some(option => option.value === value)) {
      issue('/embedded/solution/' + key, 'Choose an input value available to the learner.')
    }
  }
  for (const [index, scenario] of cases.entries()) {
    for (const [key, value] of Object.entries(scenario.inputs)) {
      if (!Object.hasOwn(defaults, key) || keys.has(key) || !validSetting(key, value)) {
        issue('/embedded/cases/' + index + '/inputs/' + key, 'Vary an instrument input that the player does not control.')
      }
    }
  }
  if (!issues.length) {
    for (const [index, check] of runEmbeddedChecks(level.embedded, { ...initial, ...solution }).entries()) {
      if (!check.passed) issue(index === 0 ? '/embedded/goal' : '/embedded/cases/' + (index - 1) + '/goal', 'The reference settings must produce every requested output.')
    }
    if (runEmbeddedChecks(level.embedded, initial).every(check => check.passed)) issue('/embedded/initial', 'Start the exercise with a change left to make.')
  }
  return issues
}
