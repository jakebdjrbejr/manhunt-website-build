'use client'

import { useState } from 'react'
import { Brain, CheckCircle2, Gamepad2, KeyRound, RotateCcw, Search, Sparkles, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Mode = 'hide_seek' | 'quick_quiz' | 'memory_match' | 'code_breaker' | 'scavenger_clues'
const modes: { id: Mode; name: string; description: string; icon: typeof Gamepad2 }[] = [
  { id: 'hide_seek', name: 'Virtual Hide & Seek', description: 'Pick a hiding spot, then see if the seeker finds you.', icon: Search },
  { id: 'quick_quiz', name: 'Quick Quiz', description: 'Answer five questions and build your score.', icon: Brain },
  { id: 'memory_match', name: 'Memory Sequence', description: 'Remember the sequence and repeat it.', icon: Sparkles },
  { id: 'code_breaker', name: 'Code Breaker', description: 'Crack a four-digit code using clues.', icon: KeyRound },
  { id: 'scavenger_clues', name: 'Scavenger Clues', description: 'Solve five short riddles inside the app.', icon: Search },
]
const quiz = [
  { q: 'Which planet is known as the Red Planet?', a: ['Venus', 'Mars', 'Jupiter', 'Mercury'], correct: 1 },
  { q: 'How many sides does a hexagon have?', a: ['Five', 'Six', 'Seven', 'Eight'], correct: 1 },
  { q: 'Which ocean is the largest?', a: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], correct: 3 },
  { q: 'What is the chemical symbol for water?', a: ['CO2', 'O2', 'H2O', 'NaCl'], correct: 2 },
  { q: 'Which animal is the largest living mammal?', a: ['Elephant', 'Blue whale', 'Giraffe', 'Orca'], correct: 1 },
]
const riddles = [
  { q: 'I have keys but no locks, and space but no rooms. What am I?', a: 'keyboard', hint: 'You might use me to type.' },
  { q: 'What has a face and two hands but no arms or legs?', a: 'clock', hint: 'It helps you tell the time.' },
  { q: 'What gets wetter the more it dries?', a: 'towel', hint: 'You might use it after a shower.' },
  { q: 'What has many teeth but cannot bite?', a: 'comb', hint: 'You use it on your hair.' },
  { q: 'What goes up but never comes down?', a: 'age', hint: 'Everyone has one.' },
]
const sequence = ['🔵', '🟣', '🟢', '🟠']
const code = '4826'

export function MiniGamesArcade() {
  const [mode, setMode] = useState<Mode>('hide_seek')
  const [started, setStarted] = useState(false)
  const [score, setScore] = useState(0)
  const [step, setStep] = useState(0)
  const [message, setMessage] = useState('')
  const [choice, setChoice] = useState<number | null>(null)
  const [hideSpot, setHideSpot] = useState<number | null>(null)
  const [seekGuess, setSeekGuess] = useState<number | null>(null)
  const [guess, setGuess] = useState('')
  const [riddleAnswer, setRiddleAnswer] = useState('')
  const [showHint, setShowHint] = useState(false)
  const [memoryInput, setMemoryInput] = useState<string[]>([])
  const [memoryShow, setMemoryShow] = useState(false)

  const finished = started && (((mode === 'quick_quiz' || mode === 'scavenger_clues') && step >= 5) || (mode === 'memory_match' && step > 0) || (mode === 'code_breaker' && score > 0) || (mode === 'hide_seek' && seekGuess !== null))
  const reset = (next: Mode = mode) => {
    setMode(next); setStarted(false); setScore(0); setStep(0); setMessage('')
    setChoice(null); setHideSpot(null); setSeekGuess(null); setGuess('')
    setRiddleAnswer(''); setShowHint(false); setMemoryInput([]); setMemoryShow(false)
  }
  const begin = () => { reset(mode); setStarted(true) }
  const answerQuiz = (index: number) => {
    if (choice !== null) return
    setChoice(index)
    const right = index === quiz[step].correct
    if (right) setScore(s => s + 1)
    setMessage(right ? 'Correct! +1 point' : 'Not quite — keep going!')
  }
  const nextQuiz = () => { setChoice(null); setMessage(''); setStep(s => s + 1) }
  const answerRiddle = () => {
    const right = riddleAnswer.trim().toLowerCase() === riddles[step].a
    if (right) setScore(s => s + 1)
    setMessage(right ? 'Exactly right! +1 point' : 'Not quite. Try again or use a hint.')
    if (right) setStep(s => s + 1)
    setRiddleAnswer(''); setShowHint(false)
  }
  const submitCode = () => {
    if (guess === code) { setScore(1); setMessage('Code cracked! You win!') }
    else setMessage(guess.split('').filter((d, i) => code[i] === d).length + ' digits are in the correct position. Try again.')
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <aside className="grid content-start gap-2">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Choose a mini-game</p>
        {modes.map(({ id, name, description, icon: Icon }) => (
          <button key={id} onClick={() => reset(id)} className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${mode === id ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/60'}`}>
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" />
            <span><span className="block text-sm font-semibold">{name}</span><span className="mt-1 block text-xs text-muted-foreground">{description}</span></span>
          </button>
        ))}
      </aside>

      <section className="min-h-[430px] rounded-2xl border border-border bg-card p-5 sm:p-7">
        {!started ? (
          <div className="flex min-h-[380px] flex-col items-center justify-center text-center">
            <span className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Gamepad2 className="size-8" /></span>
            <h2 className="text-2xl font-bold">{modes.find(m => m.id === mode)?.name}</h2>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">{modes.find(m => m.id === mode)?.description}</p>
            <Button className="mt-6" onClick={begin}>Start mini-game</Button>
            <p className="mt-4 text-xs text-muted-foreground">Practice mode · Scores are currently kept on this screen only.</p>
          </div>
        ) : (
          <div className="mx-auto max-w-xl">
            <div className="mb-6 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{modes.find(m => m.id === mode)?.name}</span>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold"><Trophy className="mr-1 inline size-3.5" /> {score} points</span>
            </div>

            {mode === 'hide_seek' && (
              <div className="space-y-5">
                <h3 className="text-xl font-bold">Choose your virtual hiding spot</h3>
                <p className="text-sm text-muted-foreground">This is a fictional board game. Pick one of the nine rooms, then the virtual seeker makes a guess.</p>
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 9 }, (_, i) => <button key={i} disabled={hideSpot !== null} onClick={() => { setHideSpot(i); setMessage('You picked Room ' + (i + 1) + '. Now choose where the seeker looks.') }} className={`aspect-square rounded-xl border text-sm font-semibold ${hideSpot === i ? 'border-primary bg-primary/15' : 'border-border bg-muted/40 hover:border-primary'}`}>{hideSpot === i ? '🙈' : 'Room ' + (i + 1)}</button>)}
                </div>
                {hideSpot !== null && seekGuess === null && <><p className="text-sm font-medium">Seeker: pick a room to search.</p><div className="grid grid-cols-3 gap-2">{Array.from({ length: 9 }, (_, i) => <Button key={i} variant="outline" onClick={() => { setSeekGuess(i); setScore(i === hideSpot ? 0 : 1); setMessage(i === hideSpot ? 'Found you! The seeker wins this round.' : 'You escaped! The seeker searched the wrong room.') }}>Search {i + 1}</Button>)}</div></>}
                {seekGuess !== null && <p className="rounded-xl bg-muted p-4 text-sm font-semibold">{message}</p>}
              </div>
            )}

            {mode === 'quick_quiz' && !finished && <div className="space-y-5">
              <div className="text-xs text-muted-foreground">QUESTION {step + 1} OF 5</div><h3 className="text-xl font-bold">{quiz[step].q}</h3>
              <div className="grid gap-2">{quiz[step].a.map((a, i) => <button key={a} disabled={choice !== null} onClick={() => answerQuiz(i)} className={`rounded-xl border p-3 text-left text-sm transition-colors ${choice === i ? (i === quiz[step].correct ? 'border-green-500 bg-green-500/10' : 'border-destructive bg-destructive/10') : 'border-border hover:border-primary'}`}>{a}</button>)}</div>
              {message && <p className="text-sm font-medium">{message}</p>}
              {choice !== null && <Button onClick={nextQuiz}>{step === 4 ? 'See results' : 'Next question'}</Button>}
            </div>}

            {mode === 'memory_match' && <div className="space-y-5">
              <h3 className="text-xl font-bold">Remember this sequence</h3><p className="text-sm text-muted-foreground">Study the four symbols, then enter them in the same order.</p>
              <div className="flex justify-center gap-3 rounded-xl bg-muted p-6 text-4xl">{sequence.map((s, i) => <span key={i}>{s}</span>)}</div>
              <div className="grid grid-cols-4 gap-2">{sequence.map((s, i) => <Button key={i} variant="outline" disabled={step > 0} onClick={() => { const next = [...memoryInput, s]; setMemoryInput(next); if (next.length === sequence.length) { const ok = next.every((v, j) => v === sequence[j]); setScore(ok ? 1 : 0); setMessage(ok ? 'Perfect memory! You got the sequence.' : 'Not quite. Reset and try again.'); setStep(1) } }}>{s}</Button>)}</div>
              <p className="text-sm text-muted-foreground">Your answer: {memoryInput.join(' ') || '—'}</p>{message && <p className="font-semibold">{message}</p>}
            </div>}

            {mode === 'code_breaker' && <div className="space-y-5">
              <h3 className="text-xl font-bold">Crack the four-digit code</h3><p className="text-sm text-muted-foreground">The code uses four different digits. Each guess tells you how many digits are in exactly the right position.</p>
              <input aria-label="Four digit code guess" inputMode="numeric" maxLength={4} value={guess} onChange={e => setGuess(e.target.value.replace(/\D/g, '').slice(0,4))} className="h-14 w-full rounded-xl border border-border bg-background text-center font-mono text-2xl tracking-[0.5em]" placeholder="••••" />
              <Button onClick={submitCode} disabled={guess.length !== 4}>Check code</Button>{message && <p className="rounded-xl bg-muted p-3 text-sm">{message}</p>}
            </div>}

            {mode === 'scavenger_clues' && !finished && <div className="space-y-5">
              <div className="text-xs text-muted-foreground">CLUE {step + 1} OF 5</div><h3 className="text-xl font-bold">{riddles[step].q}</h3>
              <input value={riddleAnswer} onChange={e => setRiddleAnswer(e.target.value)} onKeyDown={e => e.key === 'Enter' && answerRiddle()} placeholder="Your answer…" className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" />
              <div className="flex flex-wrap gap-2"><Button onClick={answerRiddle} disabled={!riddleAnswer.trim()}>Submit answer</Button><Button variant="outline" onClick={() => setShowHint(true)}>Need a hint?</Button></div>
              {showHint && <p className="text-sm text-muted-foreground">Hint: {riddles[step].hint}</p>}{message && <p className="text-sm font-medium">{message}</p>}
            </div>}

            {finished && <div className="flex min-h-[300px] flex-col items-center justify-center text-center"><CheckCircle2 className="size-14 text-primary" /><h3 className="mt-4 text-2xl font-bold">Challenge complete!</h3><p className="mt-2 text-muted-foreground">You scored {score} out of 5.</p><Button onClick={() => reset(mode)} className="mt-6"><RotateCcw className="size-4" /> Play again</Button></div>}
            {!finished && <div className="mt-8 flex justify-end"><Button variant="ghost" onClick={() => reset(mode)}><RotateCcw className="size-4" /> Restart</Button></div>}
          </div>
        )}
      </section>
    </div>
  )
}
