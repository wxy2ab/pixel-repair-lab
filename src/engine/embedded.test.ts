import assert from 'node:assert/strict'
import { test } from 'node:test'
import { embeddedIssues, type EmbeddedLevel, type EmbeddedSettings } from '../shared/embedded'
import { embeddedDefaults, runEmbedded, runEmbeddedChecks } from './embedded'

test('complete traces show a labelled operation and code at every step without changing inputs', () => {
  for (const mode of Object.keys(embeddedDefaults) as (keyof typeof embeddedDefaults)[]) {
    const initial = Object.freeze({ ...embeddedDefaults[mode] })
    const run = runEmbedded(mode, initial)
    assert.deepEqual(run, runEmbedded(mode, {}))
    assert.ok(run.frames.length >= 3)
    assert.ok(run.frames.every(step => step.label.zh && step.label.en && step.node && step.code && step.value))
  }
})

test('power resets volatile data, the alarm includes its threshold, and GPIO input-only pins cannot light an LED', () => {
  assert.deepEqual(runEmbedded('cycle', { reading: 25 }).outputs, { stored: 25, lamp: 1 })
  assert.deepEqual(runEmbedded('cycle', { reading: 25, power: 0 }).outputs, { stored: -1, lamp: 0 })
  assert.deepEqual(runEmbedded('gpio', { pressed: 1 }).outputs, { level: 0, canDrive: 1, lamp: 1 })
  assert.deepEqual(runEmbedded('gpio', { pressed: 1, pin: 34 }).outputs, { level: 0, canDrive: 0, lamp: 0 })
  assert.equal(runEmbedded('gpio', { pressed: 0, activeLow: 0 }).outputs.lamp, 1)
})

test('ideal ADC clips at its configured full scale and PWM has the calculated high/low times', () => {
  assert.deepEqual(runEmbedded('adc', {}).outputs, { raw: 2048, saturated: 0 })
  assert.deepEqual(runEmbedded('adc', { mv: 2500, fullScale: 2000 }).outputs, { raw: 4095, saturated: 1 })
  assert.equal(runEmbedded('adc', { mv: 0 }).outputs.raw, 0)
  for (const duty of [0, 25, 100]) {
    const run = runEmbedded('pwm', { duty, periodMs: 40 })
    assert.deepEqual(run.outputs, { highMs: duty * 0.4, frequency: 25 })
    const bits = run.frames.find(step => step.waves)?.waves?.[0].bits ?? []
    assert.equal(bits.length, 100)
    assert.equal(bits.reduce((sum, bit) => sum + bit, 0), duty)
  }
})

test('the moving median suppresses an isolated spike but responds to sustained heat', () => {
  assert.deepEqual(runEmbedded('sampling', {}).outputs, { reading: 20, peakAlarms: 1 })
  assert.deepEqual(runEmbedded('sampling', { filter: 1 }).outputs, { reading: 20, peakAlarms: 0 })
  assert.deepEqual(runEmbedded('sampling', { filter: 1 }).frames.flatMap(step => step.temperatureSample ?? []), [
    { raw: 20, filtered: 20, threshold: 25 }, { raw: 35, filtered: 20, threshold: 25 }, { raw: 20, filtered: 20, threshold: 25 },
  ])
  assert.deepEqual(runEmbedded('sampling', { filter: 1, last: 30 }).outputs, { reading: 30, peakAlarms: 1 })
})

test('UART transmits 8N1 LSB-first and needs the RX path and compatible settings', () => {
  const run = runEmbedded('uart', { byte: 0x41 })
  assert.deepEqual(run.outputs, { received: 65, accepted: 1 })
  assert.deepEqual(run.frames.filter(step => step.waves).at(-1)?.waves?.[0].bits,
    [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1]) // idle, start, D0…D7, stop
  const faults: EmbeddedSettings[] = [{ crossed: 0 }, { rxBaud: 19200 }]
  for (const settings of faults) {
    assert.deepEqual(runEmbedded('uart', settings).outputs, { received: -1, accepted: 0 })
  }
})

test('I²C handles missing pull-ups, address NACK and register selection separately', () => {
  const run = runEmbedded('i2c', { register: 1 })
  assert.deepEqual(run.outputs, { ack: 1, reading: 60 })
  const readAddress = run.frames.find(step => step.value.includes('Sr · 0x48 R'))
  assert.deepEqual(readAddress?.waves?.find(lane => lane.pin === 'SDA')?.bits.filter((_, i) => i % 3 === 1),
    [1, 0, 0, 1, 0, 0, 0, 1, 0]) // 0x48, read, address ACK
  assert.equal(run.frames.find(step => step.code === 'i2c.nack()')?.waves?.[1].bits.at(-1), 1)
  assert.deepEqual(runEmbedded('i2c', { address: 0x49 }).outputs, { ack: 0, reading: -1 })
  assert.deepEqual(runEmbedded('i2c', { register: 2 }).outputs, { ack: 1, reading: -1 })
  assert.deepEqual(runEmbedded('i2c', { pullups: 0 }).outputs, { ack: 0, reading: -1 })
})

test('SPI chip select and clock mode gate a full-duplex byte exchange', () => {
  const run = runEmbedded('spi', { command: 0x11 })
  assert.deepEqual(run.outputs, { received: 85, selected: 1 })
  const waves = run.frames.find(step => step.waves?.some(wave => wave.pin === 'MISO'))?.waves
  assert.deepEqual(waves?.map(wave => wave.pin), ['SCLK', 'MOSI', 'MISO'])
  assert.deepEqual(waves?.[2].bits.filter((_, index) => index % 2 === 1), [0, 1, 0, 1, 0, 1, 0, 1])
  assert.deepEqual(runEmbedded('spi', { cs: 1 }).outputs, { received: -1, selected: 0 })
  assert.deepEqual(runEmbedded('spi', { mode: 3 }).outputs, { received: -1, selected: 1 })
  assert.equal(runEmbedded('spi', { command: 0 }).outputs.received, -1)
})

const label = { zh: '工况', en: 'Condition' }
const stationLevel: EmbeddedLevel = {
  version: 1, kind: 'embedded', id: 'sample-station', order: 1, stage: 'challenge',
  title: label, concept: label, brief: label, hints: [],
  embedded: {
    mode: 'station', initial: { temp: 20, threshold: 30 },
    controls: [{ key: 'threshold', label, options: [25, 30].map(value => ({ value, label })) }],
    goal: { valid: 1, alarm: 0 }, solution: { threshold: 25 },
    cases: [{ label, inputs: { temp: 25 }, goal: { alarm: 1, fanDuty: 50 } }],
  },
}

test('the same controller settings run against every fixed environment and faults switch the fan off', () => {
  const lab = stationLevel.embedded
  assert.deepEqual(embeddedIssues(stationLevel), [])
  assert.deepEqual(runEmbeddedChecks(lab, {}).map(check => check.passed), [true, false])
  assert.deepEqual(runEmbeddedChecks(lab, { threshold: 25 }).map(check => check.passed), [true, true])
  assert.deepEqual(runEmbedded('station', { address: 0x49 }).outputs, { reading: -1, alarm: 0, fanDuty: 0, valid: 0 })
  const check = (patch: Partial<typeof lab>) => embeddedIssues({ ...stationLevel, embedded: { ...lab, ...patch } }).map(issue => issue.path)
  assert.ok(check({ solution: { threshold: 22 } }).includes('/embedded/solution/threshold'))
  assert.ok(check({ cases: [{ label, inputs: { threshold: 25 }, goal: { valid: 1 } }] }).includes('/embedded/cases/0/inputs/threshold'))
  assert.ok(check({ solution: { threshold: 30 } }).includes('/embedded/cases/0/goal'))
  assert.ok(check({ goal: { imaginary: 1 } }).includes('/embedded/goal'))
  assert.ok(check({ initial: { temp: 20, threshold: 25 } }).includes('/embedded/initial'))
})
