import type { EmbeddedFrame, EmbeddedLevel, EmbeddedMode, EmbeddedNode, EmbeddedRun, EmbeddedSettings } from '../shared/embedded'
import { checkLabCases } from '../shared/numericLab'
export { numericGoalMet as embeddedGoalMet } from '../shared/numericLab'

export const embeddedDefaults: Record<EmbeddedMode, EmbeddedSettings> = {
  cycle: { power: 1, reading: 20, threshold: 25 },
  gpio: { pressed: 0, pin: 23, activeLow: 1 },
  adc: { mv: 1000, fullScale: 2000 },
  pwm: { duty: 50, periodMs: 20 },
  sampling: { first: 20, spike: 35, last: 20, threshold: 25, filter: 0 },
  uart: { byte: 65, txBaud: 9600, rxBaud: 9600, crossed: 1 },
  i2c: { address: 0x48, register: 0, pullups: 1 },
  spi: { cs: 0, command: 0x10, mode: 0 },
  station: { address: 0x48, threshold: 25, duty: 50, temp: 28 },
}

function frame(node: EmbeddedNode, zh: string, en: string, value: string | number, code: string, waves?: EmbeddedFrame['waves']): EmbeddedFrame {
  return { node, label: { zh, en }, value: String(value), code, ...(waves && { waves }) }
}

function hex(byte: number) {
  return '0x' + byte.toString(16).padStart(2, '0').toUpperCase()
}

function cycle({ power, reading, threshold }: EmbeddedSettings): EmbeddedRun {
  if (!power) {
    return { frames: [
      frame('pin', '开发板断电', 'Board power is off', '0 V', 'power = OFF'),
      frame('memory', '程序留在 Flash，RAM 读数消失', 'Flash keeps the program. The RAM reading is lost.', 'Flash ✓ · RAM —', 'temperature = NO_DATA'),
      frame('output', '报警灯熄灭', 'Alarm lamp goes dark', 'OFF', 'lamp = OFF'),
    ], outputs: { stored: -1, lamp: 0 } }
  }
  const lamp = Number(reading >= threshold)
  return { frames: [
    frame('memory', '上电，CPU 从 Flash 取程序', 'On power-up, the CPU fetches the program from flash', 'Flash → CPU', 'boot_from_flash()'),
    frame('sensor', '探头测量温度', 'The probe measures temperature', `${reading} °C`, 'sample = read_probe()'),
    frame('memory', '在 RAM 记下本次读数', 'Keep this reading in RAM', `${reading} °C`, 'temperature = sample'),
    frame('cpu', 'CPU 执行判断', 'CPU checks the threshold', `${reading} ≥ ${threshold} → ${lamp}`, `alarm = (temperature >= ${threshold})`),
    frame('output', '引脚驱动报警灯', 'The output pin drives the alarm lamp', lamp ? 'ON' : 'OFF', 'write_led(alarm)'),
  ], outputs: { stored: reading, lamp } }
}

function gpio({ pressed, pin, activeLow }: EmbeddedSettings): EmbeddedRun {
  const level = 1 - pressed
  const canDrive = Number(pin < 34)
  const request = Number(level === (activeLow ? 0 : 1))
  const lamp = canDrive * request
  return { frames: [
    frame('pin', '按钮输入接上拉，另一端接地', 'Pull up the button input. The button connects it to ground.', 'GPIO27 · 3.3 V', 'set_input_pullup(27)'),
    frame('sensor', pressed ? '按下接地，读到低电平' : '松开按钮，上拉到高电平', pressed ? 'Button down connects to ground' : 'Button up lets the pull-up hold the input high', `GPIO27 = ${level}`, 'level = read_pin(27)'),
    frame('cpu', '检查程序的点灯条件', 'Check the programmed light-on condition', `${level} == ${1-activeLow} → ${request}`, `request = (level == ${1-activeLow})`),
    frame('pin', canDrive ? 'LED 引脚可输出' : '此脚只能输入，无法驱动灯', canDrive ? 'This LED pin supports output' : 'An input-only pin cannot drive the lamp', `GPIO${pin}`, `can_drive = supports_output(${pin})`),
    frame('output', '观察外接 LED', 'Observe the external LED', lamp ? 'ON' : 'OFF', 'if can_drive: write_pin(led_pin, request)'),
  ], outputs: { level, canDrive, lamp } }
}

function adc({ mv, fullScale }: EmbeddedSettings): EmbeddedRun {
  const raw = Math.round(Math.min(1, mv / fullScale) * 4095)
  const saturated = Number(mv >= fullScale)
  return { frames: [
    frame('sensor', '传感器输出连续电压', 'The sensor produces an analog voltage', `${mv} mV`, 'voltage = sensor_output()'),
    frame('pin', '电压送到模拟输入', 'Voltage reaches the analog input', `GPIO34 · ${mv} mV`, 'connect(sensor, GPIO34)'),
    frame('cpu', '在实验标定的量程中取样', 'Sample against the calibrated range of this model', `0 … ${fullScale} mV`, `ratio = min(voltage / ${fullScale}, 1)`),
    frame('memory', saturated ? '到达量程上限' : '量化为最接近的 12 位码', saturated ? 'The reading reaches full scale' : 'Round to the nearest 12-bit code', `${raw} / 4095`, 'raw = round(ratio * 4095)'),
  ], outputs: { raw, saturated } }
}

function pwm({ duty, periodMs }: EmbeddedSettings): EmbeddedRun {
  const highMs = periodMs * duty / 100
  const frequency = 1000 / periodMs
  const bits = Array.from({ length: 100 }, (_, i) => Number(i < duty))
  return { frames: [
    frame('cpu', '定时器规定每个周期有多长', 'The timer sets the period', `${periodMs} ms`, `period_ms = ${periodMs}`),
    frame('cpu', '用占空比算点亮时间', 'Duty cycle sets the on-time', `${highMs} ms`, `high_ms = period_ms * ${duty} / 100`),
    frame('pin', '在输出脚观察一个完整周期', 'Watch one full period on the output pin', `${highMs} ms HIGH · ${periodMs - highMs} ms LOW`, 'pin = HIGH if phase_ms < high_ms else LOW', [{ pin: 'PWM', bits }]),
    frame('output', 'LED 重复这组亮灭节奏', 'The LED repeats this on/off pattern', `${duty}% · ${Number(frequency.toFixed(3))} Hz`, 'frequency_hz = 1000 / period_ms'),
  ], outputs: { highMs, frequency } }
}

function sampling({ first, spike, last, threshold, filter }: EmbeddedSettings): EmbeddedRun {
  const window = [first, first, first]
  const frames = [frame('memory', '用首个样本填好三个位置', 'Seed all three slots with the first sample', window.join(' · '), 'window = [first, first, first]')]
  let count = 0
  let reading = first
  for (const sample of [first, spike, last]) {
    window.shift()
    window.push(sample)
    reading = filter ? [...window].sort((a, b) => a - b)[1] : sample
    count += Number(reading >= threshold)
    frames.push(frame('sensor', '定时采样，移入最新读数', 'On the timer tick, slide in the newest sample', window.join(' · '), 'window = window[1:] + [sample()]'),
      { ...frame('cpu', filter ? '取三个数的中间值' : '直接取最新值', filter ? 'Take the median of the three values' : 'Use the newest reading directly', `${reading} °C`, filter ? 'reading = median(window)' : 'reading = window[-1]'),
        temperatureSample: { raw: sample, filtered: reading, threshold } },
      frame('output', '更新达到门槛的次数', 'Update the threshold count', `${reading} ≥ ${threshold} → Σ ${count}`, `count += int(reading >= ${threshold})`))
  }
  return { frames, outputs: { reading, peakAlarms: count } }
}

function uart({ byte, txBaud, rxBaud, crossed }: EmbeddedSettings): EmbeddedRun {
  const bits = Array.from({ length: 8 }, (_, i) => (byte >> i) & 1)
  const accepted = Number(Boolean(crossed) && txBaud === rxBaud)
  const frames = [
    frame('pin', crossed ? '同地，发送脚接对端接收脚' : '同地，但发送脚没有接到接收脚', crossed ? 'Shared ground, with TX connected to the other RX' : 'Shared ground, but TX does not reach the other RX', crossed ? 'TX → RX' : 'TX ⇏ RX', 'connect(tx, peer_input)'),
    frame('cpu', '两端各自用本地时钟计时', 'Each side sets its own bit timing', `TX ${txBaud} · RX ${rxBaud} Bd`, 'set_baud(tx_rate, rx_rate)'),
    frame('bus', '线路从空闲高电平拉低，开始一帧', 'Start the frame by pulling the idle line low', 'IDLE 1 → START 0', 'tx_bit(0)', [{ pin: 'TX', bits: [1, 0] }]),
  ]
  for (const [i, bit] of bits.entries()) {
    frames.push(frame('bus', `发送数据位 D${i}，低位在前`, `Send data bit D${i}, least significant first`, `D${i} = ${bit}`, `tx_bit((byte >> ${i}) & 1)`, [{ pin: 'TX', bits: [1, 0, ...bits.slice(0, i + 1)] }]))
  }
  frames.push(frame('bus', '结束位恢复高电平', 'The stop bit returns the line high', 'STOP 1', 'tx_bit(1)', [{ pin: 'TX', bits: [1, 0, ...bits, 1] }]),
    frame('output', accepted ? '接收器还原一个字节' : '当前接线和速率无法可靠接收', accepted ? 'The receiver reconstructs one byte' : 'This wiring and baud setting do not give a reliable byte', accepted ? hex(byte) : '—', 'received = receive_8n1()'))
  return { frames, outputs: { received: accepted ? byte : -1, accepted } }
}

function i2cByte(step: EmbeddedFrame, kind: 'address' | 'data', byte: number, acknowledged: boolean): EmbeddedFrame {
  const data = Array.from({ length: 8 }, (_, i) => (byte >> (7 - i)) & 1)
  const bits = [...data, acknowledged ? 0 : 1]
  const waves = [
    { pin: 'SCL', bits: bits.flatMap(() => [0, 1, 0]) },
    { pin: 'SDA', bits: bits.flatMap(bit => [bit, bit, bit]) },
  ]
  return { ...step, i2cByte: kind, waves }
}

// The teaching peripheral at 0x48 exposes a temperature and a humidity register.
// A register read writes its pointer, then changes direction with a repeated START.
function i2c(address: number, register: number, pullups: number, temperature = 26): EmbeddedRun {
  const frames = [frame('pin', '检查 SDA 和 SCL 的上拉', 'Check the pull-ups on SDA and SCL', pullups ? 'SDA 1 · SCL 1' : 'SDA ? · SCL ?', 'idle = read_bus()')]
  if (!pullups) {
    frames.push(frame('bus', '没有上拉，无法建立可靠的空闲电平', 'Without pull-ups the idle level is undefined', '—', 'abort_transfer()'))
    return { frames, outputs: { ack: 0, reading: -1 } }
  }
  const ack = Number(address === 0x48)
  frames.push(frame('bus', '起始后发送七位地址和写方向', 'Start, then send the 7-bit address and write direction', `S · ${hex(address)} W`, `i2c.start(${hex(address)}, WRITE)`, [{ pin: 'SCL', bits: [1, 1, 0] }, { pin: 'SDA', bits: [1, 0, 0] }]),
    i2cByte(frame('sensor', ack ? '第九拍，探头拉低 SDA 应答' : '第九拍，SDA 仍高，无设备应答', ack ? 'On clock 9 the probe pulls SDA low to acknowledge' : 'On clock 9 SDA stays high. No device acknowledged.', ack ? 'ACK · SDA 0' : 'NACK · SDA 1', 'address_ack = sample_ack()'), 'address', address << 1, Boolean(ack)))
  let reading = -1
  if (ack) {
    const knownRegister = register === 0 || register === 1
    frames.push(i2cByte(frame('memory', '写入寄存器指针', 'Write the register pointer', `${hex(register)} · ${knownRegister ? 'ACK' : 'NACK'}`, `i2c.write(${hex(register)})`), 'data', register, knownRegister))
    if (knownRegister) {
      reading = register === 0 ? temperature : 60
      frames.push(i2cByte(frame('bus', '重复起始，发送同一地址和读方向', 'Repeat START with the same address and the read direction', `Sr · ${hex(address)} R · ACK`, `i2c.restart(${hex(address)}, READ)`), 'address', (address << 1) | 1, true),
        frame('sensor', '探头送回一个数据字节', 'The probe returns one data byte', `${hex(reading)} · ${reading} ${register === 0 ? '°C' : '%RH'}`, 'value = i2c.read_byte()'),
        i2cByte(frame('bus', '主控用 NACK 表示只读这一个字节', 'The controller NACKs the last byte', 'NACK · SDA 1', 'i2c.nack()'), 'data', reading, false))
    }
  }
  frames.push(frame('bus', '停止传输，释放总线', 'Stop the transaction and release the bus', 'STOP', 'i2c.stop()', [{ pin: 'SCL', bits: [0, 1, 1] }, { pin: 'SDA', bits: [0, 0, 1] }]))
  return { frames, outputs: { ack, reading } }
}

function transferWaves(sent: number, reply?: number): NonNullable<EmbeddedFrame['waves']> {
  const samples = (value: number) => Array.from({ length: 8 }, (_, i) => (value >> (7 - i)) & 1).flatMap(bit => [bit, bit])
  const waves = [{ pin: 'SCLK', bits: Array.from({ length: 16 }, (_, i) => i % 2) }, { pin: 'MOSI', bits: samples(sent) }]
  if (reply !== undefined) waves.push({ pin: 'MISO', bits: samples(reply) })
  return waves
}

function spi({ cs, command, mode }: EmbeddedSettings): EmbeddedRun {
  const selected = Number(cs === 0)
  const frames = [frame('pin', selected ? '拉低 CS 选中传感器' : 'CS 为高，传感器未被选中', selected ? 'Pull CS low to select the sensor' : 'CS stays high. The sensor is not selected.', `CS = ${cs}`, `write_cs(${cs})`),
    frame('cpu', '设置时钟空闲电平和采样相位', 'Set the idle clock level and sample phase', `MODE ${mode} · CPOL ${mode >> 1} · CPHA ${mode & 1}`, `spi.set_mode(${mode})`)]
  let received = -1
  if (selected && mode === 0) {
    frames.push(frame('bus', '八拍把指令从 MOSI 送入器件', 'Clock the command into the device on MOSI', `MOSI ${hex(command)}`, `spi.transfer(${hex(command)})`, transferWaves(command)))
    if (command === 0x10 || command === 0x11) {
      received = command === 0x10 ? 42 : 85
      frames.push(frame('memory', '器件准备寄存器中的字节', 'The device prepares the register byte', hex(received), 'reply = registers[command]'),
        frame('bus', '再发八拍，MOSI 发空字节时 MISO 同时回数', 'Clock out a dummy byte on MOSI while MISO returns the data', `MOSI 00 ⇄ MISO ${hex(received)}`, 'received = spi.transfer(0x00)', transferWaves(0, received)))
    } else {
      frames.push(frame('memory', '模拟器件没有这个寄存器', 'The simulated device has no such register', '—', 'received = NO_DATA'))
    }
  } else {
    frames.push(frame('bus', selected ? '器件要求模式 0，无法可靠采样' : '器件未选中，MISO 不驱动线路', selected ? 'This device needs mode 0 to sample reliably' : 'The unselected device leaves MISO undriven', '—', 'received = NO_DATA'))
  }
  frames.push(frame('pin', '释放片选，结束本次传输', 'Release chip select to end the transfer', 'CS ↑ 1', 'write_cs(1)'))
  return { frames, outputs: { received, selected } }
}

function station({ address, threshold, duty, temp }: EmbeddedSettings): EmbeddedRun {
  const probe = i2c(address, 0, 1, temp)
  const { reading, ack: valid } = probe.outputs
  const alarm = Number(Boolean(valid) && reading >= threshold)
  const fanDuty = alarm ? duty : 0
  return { frames: [...probe.frames,
    frame('cpu', valid ? '检查本次读数是否达到门槛' : '读数无效，停止驱动输出', valid ? 'Check this reading against the threshold' : 'Missing reading. Switch the outputs off.', valid ? `${reading} ≥ ${threshold} → ${alarm}` : '—', `alarm = valid and reading >= ${threshold}`),
    frame('output', '更新报警灯和风扇驱动器', 'Update the alarm lamp and fan driver', `LED ${alarm} · PWM ${fanDuty}%`, `set_fan_pwm(${duty} if alarm else 0)`, [{ pin: 'PWM', bits: Array.from({ length: 100 }, (_, i) => Number(i < fanDuty)) }]),
  ], outputs: { reading, alarm, fanDuty, valid } }
}

const experiments: Record<EmbeddedMode, (settings: EmbeddedSettings) => EmbeddedRun> = {
  cycle, gpio, adc, pwm, sampling, uart, i2c: ({ address, register, pullups }) => i2c(address, register, pullups), spi, station,
}

export function runEmbedded(mode: EmbeddedMode, settings: EmbeddedSettings): EmbeddedRun {
  return experiments[mode]({ ...embeddedDefaults[mode], ...settings })
}

export function runEmbeddedChecks(lab: EmbeddedLevel['embedded'], settings: EmbeddedSettings) {
  return checkLabCases(lab, settings, inputs => runEmbedded(lab.mode, inputs).outputs)
}
