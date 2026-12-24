// Sounds wait as 16-bit samples, half the memory, until the first time they are played. Pure.
export function pack(samples) {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, samples[i])) * 32767;
  return out;
}

export function unpack(packed, out = new Float32Array(packed.length)) {
  for (let i = 0; i < packed.length; i++) out[i] = packed[i] / 32767;
  return out;
}
