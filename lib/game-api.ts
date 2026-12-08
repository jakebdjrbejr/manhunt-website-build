'use client'

import { createClient } from '@/lib/supabase/client'
import type { Game, GameCatch, GameMember } from '@/lib/types'

export interface ChallengeRound {
  id: string
  mini_game: string
  status: 'open' | 'closed'
  public_prompt: Record<string, unknown>
  created_at: string
  closed_at: string | null
  results: { userId: string; username: string; score: number; solved: boolean; attempts: number }[]
  my_abilities: string[]
}

const GAME_COLUMNS =
  'id, code, name, description, host_id, min_players, max_players, hunter_count, duration_minutes, hunter_selection, is_public, feature_settings, rules, center_lat, center_lng, radius_m, status, player_count, winner, end_reason, started_at, ends_at, ended_at, created_at, feature_settings, host:profiles(username, avatar_url)'

export { GAME_COLUMNS }

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

export async function fetchGameByCode(code: string): Promise<Game | null> {
  const res = await createClient().from('games').select(GAME_COLUMNS).eq('code', code.toUpperCase()).maybeSingle()
  return unwrap(res) as unknown as Game | null
}

export async function fetchGame(id: string): Promise<Game | null> {
  const res = await createClient().from('games').select(GAME_COLUMNS).eq('id', id).maybeSingle()
  return unwrap(res) as unknown as Game | null
}

export async function fetchMembers(gameId: string): Promise<GameMember[]> {
  const res = await createClient()
    .from('game_members')
    .select('game_id, user_id, role, is_ready, status, joined_at, profile:profiles(username, avatar_url)')
    .eq('game_id', gameId)
    .order('joined_at', { ascending: true })
  return (unwrap(res) ?? []) as unknown as GameMember[]
}

export async function fetchCatches(gameId: string): Promise<GameCatch[]> {
  const res = await createClient()
    .from('game_catches')
    .select('id, game_id, hunter_id, hider_id, status, dispute_reason, created_at, resolved_at')
    .eq('game_id', gameId)
    .order('created_at', { ascending: false })
  return (unwrap(res) ?? []) as GameCatch[]
}

export async function fetchPublicLobbies(): Promise<Game[]> {
  const res = await createClient()
    .from('games')
    .select(GAME_COLUMNS)
    .eq('is_public', true)
    .in('status', ['lobby', 'active'])
    .order('created_at', { ascending: false })
    .limit(30)
  return (unwrap(res) ?? []) as unknown as Game[]
}

async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await createClient().rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export interface CreateGameInput {
  name: string
  description: string
  minPlayers: number
  maxPlayers: number
  hunterCount: number
  durationMinutes: number
  hunterSelection: 'random' | 'host_pick'
  isPublic: boolean
  rules: string
  lat: number
  lng: number
  radiusM: number
}

export const gameApi = {
  create: (i: CreateGameInput) =>
    rpc<{ id: string; code: string }>('create_game', {
      p_name: i.name,
      p_description: i.description,
      p_min_players: i.minPlayers,
      p_max_players: i.maxPlayers,
      p_hunter_count: i.hunterCount,
      p_duration_minutes: i.durationMinutes,
      p_hunter_selection: i.hunterSelection,
      p_is_public: i.isPublic,
      p_rules: i.rules,
      p_center_lat: i.lat,
      p_center_lng: i.lng,
      p_radius_m: Math.round(i.radiusM),
    }),
  join: (code: string) => rpc<{ id: string; code: string }>('join_game', { p_code: code }),
  leave: (gameId: string) => rpc('leave_game', { p_game: gameId }),
  setReady: (gameId: string, ready: boolean) => rpc('set_ready', { p_game: gameId, p_ready: ready }),
  kick: (gameId: string, userId: string) => rpc('kick_player', { p_game: gameId, p_user: userId }),
  assignRole: (gameId: string, userId: string, role: 'hunter' | 'hider' | 'unassigned') =>
    rpc('assign_role', { p_game: gameId, p_user: userId, p_role: role }),
  start: (gameId: string) => rpc('start_game', { p_game: gameId }),
  end: (gameId: string, winner: 'hunters' | 'hiders' | null) => rpc('end_game', { p_game: gameId, p_winner: winner }),
  emergencyStop: (gameId: string, reason: string) => rpc('emergency_stop', { p_game: gameId, p_reason: reason }),
  saveFeatureSettings: (gameId: string, settings: { miniGames: string[]; abilities: string[]; notifications: boolean }) =>
    rpc('save_game_feature_settings', { p_game: gameId, p_settings: settings }),
  issueCatchCode: (gameId: string, hiderId: string) =>
    rpc<string>('issue_catch_code', { p_game: gameId, p_hider: hiderId }),
  confirmCatchCode: (gameId: string, code: string) =>
    rpc('confirm_catch_code', { p_game: gameId, p_code: code }),
  getDevConfig: () => rpc<Record<string, unknown>>('get_dev_game_config', {}),
  getPlayerConfig: () => rpc<{ abilities: { id: string; name: string; description: string; enabled: boolean; cost: number; cooldownSeconds: number }[] }>('get_player_game_config', {}),
  purchaseAbility: (ability: string) => rpc<{ tokens: number; quantity: number }>('purchase_game_ability', { p_ability: ability }),
  consumeAbility: (ability: string) => rpc<number>('consume_game_ability', { p_ability: ability }),
  saveDevConfig: (config: Record<string, unknown>) => rpc<Record<string, unknown>>('save_dev_game_config', { p_config: config }),
  checkTimer: (gameId: string) => rpc<string>('check_game_timer', { p_game: gameId }),
  reportCatch: (gameId: string, hiderId: string) => rpc<string>('report_catch', { p_game: gameId, p_hider: hiderId }),
  respondCatch: (catchId: string, confirm: boolean, reason: string) =>
    rpc('respond_catch', { p_catch: catchId, p_confirm: confirm, p_reason: reason }),
  resolveCatch: (catchId: string, uphold: boolean) => rpc('resolve_catch', { p_catch: catchId, p_uphold: uphold }),
  reportPlayer: async (reportedUserId: string, gameId: string | null, reason: string, details: string) => {
    const { error } = await createClient()
      .from('player_reports')
      .insert({ reported_user_id: reportedUserId, game_id: gameId, reason, details })
    if (error) throw new Error(error.message)
  },
  getChallenges: (gameId: string) =>
    rpc<{ rounds: ChallengeRound[] }>('get_game_challenges', { p_game: gameId }),
  startChallenge: (gameId: string, miniGame: string) =>
    rpc('start_challenge_round', { p_game: gameId, p_mini_game: miniGame }),
  submitChallenge: (roundId: string, answer: Record<string, unknown>) =>
    rpc<{ score: number; solved: boolean; feedback: string; attempts: number }>('submit_challenge_answer', { p_round: roundId, p_answer: answer }),
  closeChallenge: (roundId: string) => rpc('close_challenge_round', { p_round: roundId }),
  useChallengeAbility: (roundId: string, ability: string) =>
    rpc<{ ability: string; effect: string; remaining: number }>('use_challenge_ability', { p_round: roundId, p_ability: ability }),
}
