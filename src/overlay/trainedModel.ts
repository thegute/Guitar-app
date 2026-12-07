// The trained tab reader's model (public/models/tab-crnn/tab_crnn.onnx, ~6.5 MB, inside the app: works offline).
// On the phone it runs NATIVELY (ONNX Runtime Android on several cores, TabCrnnNative.java via the overlay bridge),
// which is many times faster than the web view; anywhere else (or if that fails) ONNX Runtime Web in a worker.
// Rejects when neither works (the fast readers then carry on alone).
import type { CrnnRun } from '../scan/crnnRead'

let runP: Promise<CrnnRun> | null = null

function b64FromFloats(a: Float32Array): string {
  const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

function floatsFromB64(b64: string): Float32Array {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Float32Array(bytes.buffer)
}

function nativeRun(): CrnnRun | null {
  const br = typeof window !== 'undefined' ? window.KGOverlayBridge : undefined
  if (!br?.runTabCrnn || !br.hasTabCrnn?.()) return null
  let next = 1
  const waiting = new Map<number, { ok: (v: Awaited<ReturnType<CrnnRun>>) => void; no: (e: Error) => void }>()
  window.__kgCrnnResult = (id, res) => {
    const w = waiting.get(id)
    if (!w) return
    waiting.delete(id)
    if (!res.ok) return w.no(new Error(res.error || 'native reader failed'))
    const f = (k: string) => floatsFromB64(String(res[k] ?? ''))
    w.ok({ T: Number(res.T), heat: f('heat'), off: f('off'), frets: f('frets'), dur: f('dur'), dots: f('dots'), tup: f('tup'), grace: f('grace'), stroke: f('stroke') })
  }
  const run: CrnnRun & { native?: boolean } = (strip, W) =>
    new Promise((ok, no) => {
      const id = next++
      waiting.set(id, { ok, no })
      try {
        br.runTabCrnn!(id, b64FromFloats(strip), W)
      } catch (e) {
        waiting.delete(id)
        no(e instanceof Error ? e : new Error(String(e)))
      }
    })
  run.native = true
  return run
}

async function webRun(): Promise<CrnnRun> {
  const ort = await import('onnxruntime-web')
  if (import.meta.env.DEV) ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/'
  ort.env.wasm.numThreads = typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1
  // run the model in a background worker: a second of thinking must never freeze the hand or the snapshots
  ort.env.wasm.proxy = true
  const s = await ort.InferenceSession.create(`${import.meta.env.BASE_URL}models/tab-crnn/tab_crnn.onnx`, { executionProviders: ['wasm'] })
  return async (strip, W) => {
    const r = await s.run({ strip: new ort.Tensor('float32', strip, [1, 1, 160, W]) })
    const f = (k: string) => r[k].data as Float32Array
    return { T: W / 4, heat: f('heat'), off: f('off'), frets: f('frets'), dur: f('dur'), dots: f('dots'), tup: f('tup'), grace: f('grace'), stroke: f('stroke') }
  }
}

export function trainedRun(): Promise<CrnnRun> {
  runP ??= (async () => {
    const native = nativeRun()
    if (native) {
      // check it really works on this phone (a tiny strip); otherwise use the web copy
      try {
        await native(new Float32Array(160 * 64), 64)
        return native
      } catch {
        // fall through
      }
    }
    return webRun()
  })().catch(e => {
    runP = null
    throw e
  })
  return runP
}
