import { useEffect, useRef, useState } from 'react'

export function useReadAlong(lines: string[]) {
  const [active, setActive] = useState<number | null>(null)
  const [error, setError] = useState(false)
  const current = useRef<SpeechSynthesisUtterance | null>(null)

  function cancel() {
    if (!current.current) return
    current.current = null
    window.speechSynthesis.cancel()
  }

  useEffect(() => {
    setActive(null)
    setError(false)
    return cancel
  }, [lines])

  function read(only?: number) {
    const wasPlaying = current.current !== null
    cancel()
    setActive(null)
    if (wasPlaying && only === undefined) return
    const synth = window.speechSynthesis
    if (!synth || !window.SpeechSynthesisUtterance) {
      setError(true)
      return
    }
    setError(false)
    // Use actual playback events, not estimated timings. Some mobile voices
    // never send word boundaries, so each short phrase is one utterance.
    function play(index: number) {
      const speech = new SpeechSynthesisUtterance(lines[index])
      speech.lang = 'zh-CN'
      speech.rate = 0.88
      current.current = speech
      setActive(index)
      speech.onend = () => {
        if (current.current !== speech) return
        if (only === undefined && index + 1 < lines.length) play(index + 1)
        else {
          current.current = null
          setActive(null)
        }
      }
      speech.onerror = () => {
        if (current.current !== speech) return
        current.current = null
        setActive(null)
        setError(true)
      }
      synth.speak(speech)
    }
    play(only ?? 0)
  }
  return { active, read, error }
}
