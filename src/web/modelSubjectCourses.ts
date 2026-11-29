import type { Localized } from '../shared/types'
import type { Course } from './LearningCourse'

function subject(id: string, units: string[], prerequisites: string[], icon: string, name: Localized, path: Localized): Course {
  return {
    id, units, prerequisites, icon, path, syllabus: true,
    name: { zh: '人工智能 · ' + name.zh, en: 'AI · ' + name.en },
    title: { zh: name.zh + '课程', en: name.en },
    start: { zh: '开始学习' + name.zh, en: 'Start ' + name.en },
    resume: { zh: '继续学习' + name.zh, en: 'Continue ' + name.en },
    review: { zh: '复习' + name.zh, en: 'Review ' + name.en },
  }
}

export const modelSubjectCourses = [
  subject('ai-math', ['ai-math', 'ai-math-methods'], ['numpy', 'statistics'], 'Σ',
    { zh: '工程数学', en: 'Engineering mathematics' },
    { zh: '把样本写成向量，比较距离和概率，再用误差调整模型。', en: 'Represent a sample as a vector, compare distances and probabilities, then use errors to adjust a model.' }),
  subject('ai-neural', ['ai-neural', 'ai-neural-training'], ['ai-math'], 'ƒ',
    { zh: '人工神经网络', en: 'Artificial neural networks' },
    { zh: '从一个神经元的输出追踪到整层梯度，训练网络，再用新样本检验它。', en: 'Trace a signal through a neuron, follow gradients back through the layers, and test a trained network on new examples.' }),
  subject('ai-rnn-cnn', ['ai-rnn-cnn', 'ai-sequence-design'], ['ai-neural'], '▦',
    { zh: 'RNN 与 CNN', en: 'RNNs and CNNs' },
    { zh: '用记忆保留前一拍的信号，再用移动的窗口从图像中找特征。', en: 'Carry signals across time with memory and locate image features with a moving window.' }),
  subject('ai-rl', ['ai-rl', 'ai-rl-planning'], ['ai-math'], '↻',
    { zh: '强化学习', en: 'Reinforcement learning' },
    { zh: '让派送车从一次奖励学起，把以后可能发生的事也算进今天的选择。', en: 'Start with one delivery reward and learn how possible future outcomes change the choice made today.' }),
  subject('ai-transformer', ['ai-transformer', 'ai-transformer-systems'], ['ai-neural'], '◇',
    { zh: 'Transformer 模型与 LLM', en: 'Transformers and LLMs' },
    { zh: '把维修工单拆成词元，追踪各个头读取的线索，观察解码器逐词生成。', en: 'Split a ticket into tokens, trace the evidence read by different heads, and watch a decoder generate one token at a time.' }),
]
