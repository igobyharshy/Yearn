import { useCallback, useEffect, useRef, useState } from 'react'
import Close from '~icons/material-symbols/close-rounded'
import Pause from '~icons/material-symbols/pause-rounded'
import Play from '~icons/material-symbols/play-arrow-rounded'
import Stop from '~icons/material-symbols/stop-rounded'
import { useFile } from '@/lib/files'
import { haptic } from '@/lib/haptics'
import { YearnError } from '@/lib/supabase'
import { Button, IconButton, Loading } from '@/ui'
import styles from './Voice.module.css'

export const LONGEST = 60
const BARS = 44
const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** Records up to a minute. The sound stays on the device until the answer is sent. */
export function Recorder({ onDone, onCancel, onError }: { onDone: (blob: Blob) => void; onCancel: () => void; onError: (e: Error) => void }) {
  const [seconds, setSeconds] = useState(0)
  const [live, setLive] = useState(false)
  const bars = useRef<HTMLDivElement>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const keep = useRef(false)
  const handlers = useRef({ onDone, onError, onCancel })
  handlers.current = { onDone, onError, onCancel }

  useEffect(() => {
    let gone = false
    let stream: MediaStream | null = null
    let context: AudioContext | null = null
    let frame = 0
    let timer: ReturnType<typeof setInterval> | undefined
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      } catch (e) {
        const refused = (e as Error).name === 'NotAllowedError'
        if (!gone) handlers.current.onError(new YearnError(refused ? 'Yearn cannot use the microphone. Allow it in your device settings, then try again.' : 'No microphone was found.', 'microphone'))
        return
      }
      if (gone) return stream.getTracks().forEach((t) => t.stop())
      const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t))
      const r = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48_000 })
      recorder.current = r
      const parts: Blob[] = []
      r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
      r.onstop = () => {
        stream?.getTracks().forEach((t) => t.stop())
        if (keep.current && parts.length) handlers.current.onDone(new Blob(parts, { type: r.mimeType.split(';')[0] }))
      }
      r.start(1000)
      haptic.tap()
      setLive(true)
      const began = performance.now()
      timer = setInterval(() => {
        const s = (performance.now() - began) / 1000
        setSeconds(Math.min(s, LONGEST))
        if (s >= LONGEST) { keep.current = true; if (r.state !== 'inactive') r.stop() }
      }, 200)
      // The bars follow the voice, so you can see that it is listening.
      context = new AudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      context.createMediaStreamSource(stream).connect(analyser)
      const data = new Uint8Array(analyser.fftSize)
      const levels: number[] = Array.from({ length: BARS }, () => 0.06)
      let last = 0
      const draw = (now: number) => {
        frame = requestAnimationFrame(draw)
        if (now - last < 70) return
        last = now
        analyser.getByteTimeDomainData(data)
        let peak = 0
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128)
        levels.push(Math.max(0.06, Math.min(1, peak * 1.8)))
        levels.shift()
        bars.current?.childNodes.forEach((b, i) => { (b as HTMLElement).style.transform = `scaleY(${levels[i]})` })
      }
      frame = requestAnimationFrame(draw)
    })()
    return () => {
      gone = true
      clearInterval(timer)
      cancelAnimationFrame(frame)
      void context?.close()
      if (recorder.current?.state === 'recording') recorder.current.stop()
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const stop = () => { keep.current = true; if (recorder.current?.state === 'recording') recorder.current.stop() }
  return (
    <div className={styles.recorder} role="group" aria-label="Recording">
      <IconButton label="Throw away" onPress={onCancel}><Close /></IconButton>
      {live ? <div ref={bars} className={styles.bars} aria-hidden>{Array.from({ length: BARS }, (_, i) => <i key={i} style={{ transform: 'scaleY(0.06)' }} />)}</div>
        : <div className={styles.bars}><Loading size={28} label="Waiting for the microphone" /></div>}
      <span className="title-s nums" role="timer">{clock(seconds)}</span>
      <Button size="s" icon={<Stop />} isDisabled={!live} onPress={stop}>Stop</Button>
    </div>
  )
}

const shapes = new Map<string, { peaks: number[]; seconds: number }>()

async function shapeOf(url: string): Promise<{ peaks: number[]; seconds: number }> {
  const response = await fetch(url)
  const context = new OfflineAudioContext(1, 1, 22_050)
  const audio = await context.decodeAudioData(await response.arrayBuffer())
  const data = audio.getChannelData(0)
  const step = Math.max(1, Math.floor(data.length / BARS))
  const raw = Array.from({ length: BARS }, (_, i) => {
    let peak = 0
    for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j += 8) peak = Math.max(peak, Math.abs(data[j]!))
    return peak
  })
  const top = Math.max(...raw, 0.01)
  return { peaks: raw.map((p) => Math.max(0.1, p / top)), seconds: audio.duration }
}

/** Plays a voice answer. The bars are its real shape, and pressing one jumps there. */
export function VoicePlayer({ path, name }: { path: string; name: string }) {
  const { url, error, refetch } = useFile(path)
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const [shape, setShape] = useState(() => shapes.get(path) ?? null)
  useEffect(() => {
    if (!url || shapes.has(path)) return
    let gone = false
    void shapeOf(url).then((s) => { shapes.set(path, s); if (!gone) setShape(s) }, () => undefined)
    return () => { gone = true }
  }, [url, path])
  const length = shape?.seconds ?? 0
  const toggle = useCallback(() => {
    const a = audio.current
    if (!a) return
    if (a.paused) void a.play().catch(() => setPlaying(false))
    else a.pause()
  }, [])
  if (error) return <p className={styles.failed}>This voice note did not load. <Button look="text" size="s" onPress={() => void refetch()}>Try again</Button></p>
  return (
    <div className={styles.player} role="group" aria-label={`Voice note from ${name}`}>
      <IconButton label={playing ? 'Pause' : 'Play'} look="filled" className={styles.play} isDisabled={!url} onPress={toggle}>{playing ? <Pause /> : <Play />}</IconButton>
      <div className={styles.wave}>
        <div className={styles.bars} aria-hidden>
          {(shape?.peaks ?? Array.from({ length: BARS }, () => 0.1)).map((p, i) => <i key={i} data-on={(length > 0 && (i + 0.5) / BARS <= at / length) || undefined} style={{ transform: `scaleY(${p})` }} />)}
        </div>
        <input type="range" className={styles.seek} aria-label="Position" min={0} max={length || 1} step={0.1} value={Math.min(at, length || 1)} aria-valuetext={`${clock(at)} of ${clock(length)}`}
          onChange={(e) => { const t = Number(e.target.value); setAt(t); if (audio.current) audio.current.currentTime = t }} />
      </div>
      <span className="label-l nums">{clock(playing || at > 0 ? at : length)}</span>
      {url && <audio ref={audio} src={url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setAt(0) }} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />}
    </div>
  )
}
