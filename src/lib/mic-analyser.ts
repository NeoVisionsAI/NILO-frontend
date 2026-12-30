/** Nivel RMS 0–1 a partir del dominio temporal del analizador. */
export function sampleMicLevel(analyser: AnalyserNode): number {
  const binCount = analyser.fftSize
  const data = new Uint8Array(binCount)
  analyser.getByteTimeDomainData(data)
  let sum = 0
  for (let i = 0; i < binCount; i += 1) {
    const v = (data[i]! - 128) / 128
    sum += v * v
  }
  const rms = Math.sqrt(sum / binCount)
  return Math.min(1, rms * 3.2)
}

export function connectMicAnalyser(
  audioContext: AudioContext,
  stream: MediaStream,
): AnalyserNode {
  const source = audioContext.createMediaStreamSource(stream)
  const analyser = audioContext.createAnalyser()
  analyser.fftSize = 1024
  analyser.smoothingTimeConstant = 0.72
  source.connect(analyser)
  return analyser
}