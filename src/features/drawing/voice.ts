import { useEffect, useRef, useState } from 'react'

type Recognition = {
  lang: string
  start(): void
  abort(): void
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onend: () => void
  onerror: (event: { error: string }) => void
}
type Recognizer = new () => Recognition
type SpeechWindow = Window & {
  SpeechRecognition?: Recognizer
  webkitSpeechRecognition?: Recognizer
}

export function useVoice(command: (text: string) => string | null) {
  const receive = useRef(command)
  useEffect(() => {
    receive.current = command
  }, [command])
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [error, setError] = useState('')
  const microphone = useRef<Recognition | null>(null)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const conversation = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  function silence() {
    window.clearTimeout(timer.current)
    const recognition = microphone.current
    microphone.current = null
    recognition?.abort()
    if (utterance.current) {
      utterance.current = null
      window.speechSynthesis.cancel()
    }
    setSpeaking(false)
  }
  function stop(message = '') {
    conversation.current = false
    silence()
    setListening(false)
    setError(message)
  }
  useEffect(() => {
    function hide() {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      stop()
    }
  }, [])

  function listen() {
    silence()
    setError('')
    const browser = window as SpeechWindow
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
    if (!Recognition) return stop('这个浏览器无法识别语音，请打字或点选小动物。')
    try {
      const mic = new Recognition()
      microphone.current = mic
      mic.lang = 'zh-CN'
      mic.onerror = ({ error }) => {
        if (microphone.current !== mic) return
        stop(
          error === 'not-allowed' || error === 'service-not-allowed'
            ? '没有麦克风权限。可以允许访问后再试，或直接打字。'
            : error === 'network'
              ? '语音识别连接失败，可以打字或点选动物。'
              : '没听清，请再点一次语音对话。',
        )
      }
      mic.onend = () => {
        if (microphone.current === mic) stop()
      }
      mic.onresult = (event) => {
        if (microphone.current !== mic) return
        const text = event.results[0]?.[0]?.transcript.trim()
        silence()
        const answer = text && receive.current(text)
        if (answer) speak(answer)
        else stop()
      }
      conversation.current = true
      setListening(true)
      timer.current = window.setTimeout(() => stop('对话已暂停，想继续时再点语音对话。'), 20000)
      mic.start()
    } catch {
      stop('麦克风暂时无法使用，可以打字或点选小动物。')
    }
  }

  function speak(text: string) {
    silence()
    setError('')
    const failure = () => stop('暂时无法朗读，可以跟着文字和线条画。')
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return failure()
    const speech = new SpeechSynthesisUtterance(text)
    speech.lang = 'zh-CN'
    speech.rate = 0.86
    utterance.current = speech
    setSpeaking(true)
    speech.onend = () => {
      if (utterance.current !== speech) return
      utterance.current = null
      setSpeaking(false)
      // Reopen only after our own reply has finished, so it cannot be heard as a command.
      if (conversation.current) listen()
    }
    speech.onerror = () => {
      if (utterance.current === speech) failure()
    }
    timer.current = window.setTimeout(failure, 40000)
    try {
      window.speechSynthesis.speak(speech)
    } catch {
      failure()
    }
  }
  return { listening, speaking, error, listen, speak, stop }
}
