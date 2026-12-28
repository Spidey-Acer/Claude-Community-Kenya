/** Remove complete APP1 segments before the first scan. The scan itself is opaque.
 * Stage the cuts until the entire header checks out so a truncated header is a no-op.
 */
export function stripJpegApp1(bytes: Uint8Array): Uint8Array {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes
  // Canvas JPEGs end in EOI. Do not rewrite a partial scan.
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return bytes
  const cuts: [number, number][] = []
  let cursor = 2
  while (cursor < bytes.length) {
    if (bytes[cursor] !== 0xff) return bytes
    while (bytes[cursor] === 0xff) cursor++
    const start = cursor - 1
    const marker = bytes[cursor++]
    if (!marker || marker === 0xd9 || marker === 0xd8) return bytes
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (cursor + 2 > bytes.length) return bytes
    const length = bytes[cursor] * 256 + bytes[cursor + 1]
    if (length < 2 || cursor + length > bytes.length) return bytes
    cursor += length
    if (marker === 0xe1) cuts.push([start, cursor])
    if (marker !== 0xda) continue
    if (!cuts.length) return bytes
    const removed = cuts.reduce((n, [from, to]) => n + to - from, 0)
    const output = new Uint8Array(bytes.length - removed)
    let source = 0
    let target = 0
    for (const [from, to] of cuts) {
      output.set(bytes.subarray(source, from), target)
      target += from - source
      source = to
    }
    output.set(bytes.subarray(source), target)
    return output
  }
  return bytes
}
