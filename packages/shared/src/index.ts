export type GameStatus = 'lobby' | 'active' | 'ended' | 'cancelled'
export type TeamRole = 'unassigned' | 'hunter' | 'hider'
export type PlayerGameStatus = 'active' | 'caught' | 'left' | 'removed'
export interface PlayerProfile { id:string; username:string; avatar_url:string|null }
export interface GameSummary { id:string; code:string; name:string; host_id:string; status:GameStatus; duration_minutes:number; created_at:string }
export const BRAND = { background:'#090b09', surface:'#141814', hider:'#b7ff35', hunter:'#ff4b4b', text:'#f5f7f2' } as const
