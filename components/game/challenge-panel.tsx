'use client'

import useSWR from 'swr'
import { useState } from 'react'
import { Gamepad2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { gameApi, type ChallengeRound } from '@/lib/game-api'
import { ABILITY_LABELS, MINI_GAME_LABELS, featureLabel } from '@/lib/features'

const SYMBOLS = [
  { id: 'blue', label: 'Blue' },
  { id: 'purple', label: 'Purple' },
  { id: 'green', label: 'Green' },
  { id: 'orange', label: 'Orange' },
]

export function ChallengePanel({
  gameId,
  isHost,
  miniGames,
  abilities,
}: {
  gameId: string
  isHost: boolean
  miniGames: string[]
  abilities: string[]
}) {
  const { data, mutate, isLoading } = useSWR(['game-challenges', gameId], () => gameApi.getChallenges(gameId), { refreshInterval: 4000 })
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [quiz, setQuiz] = useState<number[]>([])
  const [clues, setClues] = useState<string[]>(['', '', '', '', ''])
  const [memory, setMemory] = useState<string[]>([])
  const [guess, setGuess] = useState('')
  const rounds = data?.rounds ?? []
  const open = rounds.find((round) => round.status === 'open') ?? null

  async function run(action: () => Promise<unknown>, success?: string) {
    setBusy(true)
    try {
      const result = await action()
      if (success) toast.success(success)
      if (result && typeof result === 'object' && 'feedback' in result) {
        setFeedback(String((result as { feedback: string }).feedback))
      }
      if (result && typeof result === 'object' && 'effect' in result) {
        setFeedback(String((result as { effect: string }).effect))
        toast.success(String((result as { effect: string }).effect))
      }
      await mutate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That action could not be completed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center gap-2">
        <Gamepad2 className="size-4 text-primary" />
        <h2 className="font-semibold">Mini-games</h2>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">Scores are checked on the server. Practice mode on the mini-games page is separate and does not count.</p>
      {isLoading && <p className="text-sm text-muted-foreground">Loading challenges…</p>}
      {!open && (
        <div className="grid gap-2 sm:grid-cols-2">
          {miniGames.length === 0 && <p className="text-sm text-muted-foreground">No mini-games were enabled for this game.</p>}
          {miniGames.map((id) => (
            <Button key={id} variant="outline" disabled={!isHost || busy} onClick={() => void run(() => gameApi.startChallenge(gameId, id), `${featureLabel(MINI_GAME_LABELS, id)} started`)}>
              {isHost ? `Start ${featureLabel(MINI_GAME_LABELS, id)}` : featureLabel(MINI_GAME_LABELS, id)}
            </Button>
          ))}
          {!isHost && miniGames.length > 0 && <p className="text-xs text-muted-foreground sm:col-span-2">Waiting for the host to start a challenge.</p>}
        </div>
      )}
      {open && <OpenRound round={open} isHost={isHost} abilities={abilities} busy={busy} feedback={feedback} quiz={quiz} setQuiz={setQuiz} clues={clues} setClues={setClues} memory={memory} setMemory={setMemory} guess={guess} setGuess={setGuess} run={run} />}
      {rounds.some((round) => round.status === 'closed') && (
        <div className="mt-4 grid gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recent results</h3>
          {rounds.filter((round) => round.status === 'closed').slice(0, 3).map((round) => (
            <p key={round.id} className="text-sm text-muted-foreground">
              {featureLabel(MINI_GAME_LABELS, round.mini_game)} · {round.results.map((result) => `${result.username} ${result.score}`).join(', ') || 'No scores'}
            </p>
          ))}
        </div>
      )}
    </section>
  )
}

function OpenRound({
  round, isHost, abilities, busy, feedback, quiz, setQuiz, clues, setClues, memory, setMemory, guess, setGuess, run,
}: {
  round: ChallengeRound
  isHost: boolean
  abilities: string[]
  busy: boolean
  feedback: string
  quiz: number[]
  setQuiz: (value: number[]) => void
  clues: string[]
  setClues: (value: string[]) => void
  memory: string[]
  setMemory: (value: string[]) => void
  guess: string
  setGuess: (value: string) => void
  run: (action: () => Promise<unknown>, success?: string) => Promise<void>
}) {
  const prompt = round.public_prompt
  const questions = Array.isArray(prompt.questions) ? prompt.questions as { q: string; a: string[] }[] : []
  const clueList = Array.isArray(prompt.clues) ? prompt.clues as { q: string }[] : []
  const sequence = Array.isArray(prompt.sequence) ? prompt.sequence as string[] : []

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{featureLabel(MINI_GAME_LABELS, round.mini_game)}</h3>
        {isHost && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => gameApi.closeChallenge(round.id), 'Challenge closed')}>Close challenge</Button>}
      </div>
      {round.mini_game === 'hide_seek' && (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 9 }, (_, room) => (
            <Button key={room} variant="outline" disabled={busy} onClick={() => void run(() => gameApi.submitChallenge(round.id, { room }))}>Room {room + 1}</Button>
          ))}
        </div>
      )}
      {round.mini_game === 'quick_quiz' && (
        <div className="grid gap-4">
          {questions.map((question, index) => (
            <div key={question.q}>
              <p className="mb-2 text-sm font-medium">{index + 1}. {question.q}</p>
              <div className="grid gap-1">
                {question.a.map((choice, choiceIndex) => (
                  <button key={choice} type="button" className={`rounded-lg border px-3 py-2 text-left text-sm ${quiz[index] === choiceIndex ? 'border-primary bg-primary/10' : 'border-border'}`} onClick={() => { const next = [...quiz]; next[index] = choiceIndex; setQuiz(next) }}>{choice}</button>
                ))}
              </div>
            </div>
          ))}
          <Button disabled={busy || quiz.length < 5 || quiz.some((value) => value === undefined)} onClick={() => void run(() => gameApi.submitChallenge(round.id, { answers: quiz }))}>Submit answers</Button>
        </div>
      )}
      {round.mini_game === 'memory_match' && (
        <div className="grid gap-3">
          <p className="text-sm">Sequence: {sequence.join(' · ')}</p>
          <p className="text-sm text-muted-foreground">Your entry: {memory.join(' · ') || '—'}</p>
          <div className="flex flex-wrap gap-2">
            {SYMBOLS.map((symbol) => (
              <Button key={symbol.id} variant="outline" disabled={busy || memory.length >= 4} onClick={() => setMemory([...memory, symbol.id])}>{symbol.label}</Button>
            ))}
            <Button variant="ghost" disabled={busy} onClick={() => setMemory([])}>Clear</Button>
          </div>
          <Button disabled={busy || memory.length !== 4} onClick={() => void run(() => gameApi.submitChallenge(round.id, { sequence: memory }))}>Submit sequence</Button>
        </div>
      )}
      {round.mini_game === 'code_breaker' && (
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Four digit guess" inputMode="numeric" maxLength={4} value={guess} onChange={(event) => setGuess(event.target.value.replace(/\D/g, '').slice(0, 4))} className="h-10 w-32 rounded-lg border border-border bg-background px-3 font-mono tracking-[0.3em]" placeholder="••••" />
          <Button disabled={busy || guess.length !== 4} onClick={() => void run(() => gameApi.submitChallenge(round.id, { guess }))}>Check guess</Button>
        </div>
      )}
      {round.mini_game === 'scavenger_clues' && (
        <div className="grid gap-3">
          {clueList.map((clue, index) => (
            <label key={clue.q} className="grid gap-1 text-sm">
              {index + 1}. {clue.q}
              <input value={clues[index] ?? ''} onChange={(event) => { const next = [...clues]; next[index] = event.target.value; setClues(next) }} className="h-10 rounded-lg border border-border bg-background px-3" />
            </label>
          ))}
          <Button disabled={busy} onClick={() => void run(() => gameApi.submitChallenge(round.id, { answers: clues }))}>Submit clues</Button>
        </div>
      )}
      {feedback && <p className="rounded-xl bg-muted p-3 text-sm">{feedback}</p>}
      <div className="flex flex-wrap gap-2">
        {abilities.map((ability) => (
          <Button key={ability} size="sm" variant="secondary" disabled={busy || round.my_abilities.includes(ability)} onClick={() => void run(() => gameApi.useChallengeAbility(round.id, ability))}>
            {round.my_abilities.includes(ability) ? `${featureLabel(ABILITY_LABELS, ability)} used` : `Use ${featureLabel(ABILITY_LABELS, ability)}`}
          </Button>
        ))}
      </div>
      <div className="grid gap-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Scores</h3>
        {round.results.length === 0 && <p className="text-sm text-muted-foreground">No scores yet.</p>}
        {round.results.map((result) => (
          <p key={result.userId} className="text-sm">{result.username} · {result.score}/5{result.attempts > 1 ? ` · ${result.attempts} guesses` : ''}</p>
        ))}
      </div>
    </div>
  )
}
