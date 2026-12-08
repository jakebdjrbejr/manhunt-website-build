export type GameStatus = 'lobby' | 'active' | 'ended' | 'cancelled'
export type MemberRole = 'unassigned' | 'hunter' | 'hider'
export type MemberStatus = 'active' | 'caught' | 'left' | 'removed'
export type HunterSelection = 'random' | 'host_pick'
export type CatchStatus = 'pending' | 'confirmed' | 'disputed' | 'upheld' | 'rejected'

export interface Profile {
  id: string
  username: string
  avatar_url: string | null
  bio: string | null
  games_played: number
  wins: number
  losses: number
  catches: number
  tokens: number
  is_banned?: boolean
  created_at: string
}

export interface PublicProfile {
  username: string
  avatar_url: string | null
}

export interface Game {
  id: string
  code: string
  name: string
  description: string
  host_id: string
  min_players: number
  max_players: number
  hunter_count: number
  duration_minutes: number
  hunter_selection: HunterSelection
  is_public: boolean
  feature_settings?: { miniGames: string[]; abilities: string[]; notifications: boolean } | null
  rules: string
  center_lat: number
  center_lng: number
  radius_m: number
  status: GameStatus
  player_count: number
  winner: 'hunters' | 'hiders' | null
  end_reason: string | null
  started_at: string | null
  ends_at: string | null
  ended_at: string | null
  created_at: string
  feature_settings?: GameFeatureSettings | null
  host?: PublicProfile | null
}

export interface GameFeatureSettings {
  miniGames: string[]
  abilities: string[]
  notifications: boolean
}

export interface GameMember {
  game_id: string
  user_id: string
  role: MemberRole
  is_ready: boolean
  status: MemberStatus
  joined_at: string
  profile: PublicProfile | null
}

export interface GameCatch {
  id: string
  game_id: string
  hunter_id: string
  hider_id: string
  status: CatchStatus
  dispute_reason: string | null
  created_at: string
  resolved_at: string | null
}

export interface Announcement {
  id: string
  title: string
  body: string
  category: 'update' | 'feature' | 'news' | 'notice'
  is_pinned: boolean
  is_published: boolean
  created_at: string
  updated_at: string
}

export interface Achievement {
  id: string
  name: string
  description: string
  icon: string
}

export interface PlayArea {
  lat: number
  lng: number
  radiusM: number
}

export const DEFAULT_AREA: PlayArea = { lat: 51.5079, lng: -0.0877, radiusM: 400 }
