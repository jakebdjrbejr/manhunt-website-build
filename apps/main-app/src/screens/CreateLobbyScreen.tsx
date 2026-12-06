import React, { useState } from 'react'
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { manhuntApi } from '../lib/api'

type Props = { isPublic?: boolean; onCancel: () => void; onCreated: (gameId: string) => Promise<void> }

const green = '#b7ff35'
const field = { backgroundColor: '#0b0e0b', borderColor: '#343d30', borderWidth: 1, borderRadius: 11, padding: 14, color: '#fff', fontSize: 15 } as const
const label = { color: '#a4ada0', fontSize: 12, marginBottom: 5 } as const
const button = { backgroundColor: green, borderRadius: 11, padding: 15, alignItems: 'center' as const, marginTop: 8 }
const secondary = { ...button, backgroundColor: 'transparent', borderWidth: 1, borderColor: '#46513f' }

export default function CreateLobbyScreen({ isPublic = false, onCancel, onCreated }: Props) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [minPlayers, setMinPlayers] = useState('4')
  const [maxPlayers, setMaxPlayers] = useState('12')
  const [hunters, setHunters] = useState('1')
  const [duration, setDuration] = useState('30')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [radius, setRadius] = useState('300')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const input = (value: string, change: (v: string) => void, placeholder: string, numeric = false, maxLength = 80) => (
    <TextInput value={value} onChangeText={change} placeholder={placeholder} placeholderTextColor="#737b70"
      keyboardType={numeric ? 'decimal-pad' : 'default'} maxLength={maxLength} style={field} />
  )

  async function submit() {
    const min = Number(minPlayers), max = Number(maxPlayers), hunterCount = Number(hunters)
    const minutes = Number(duration), lat = Number(latitude), lng = Number(longitude), radiusMetres = Number(radius)
    if (name.trim().length < 3) return setError('Game name must be at least 3 characters.')
    if (!latitude.trim() || !longitude.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
      return setError('Enter approximate coordinates for the supervised public venue. Never use a home or private address.')
    if (![min, max, hunterCount, minutes, radiusMetres].every(Number.isInteger) || min < 2 || max < min || max > 50 || hunterCount < 1 || hunterCount >= min)
      return setError('Check the player limits and hunter count.')
    if (minutes < 5 || minutes > 240 || radiusMetres < 50 || radiusMetres > 5000)
      return setError('Duration must be 5–240 minutes and radius 50–5000 metres.')

    setBusy(true); setError('')
    try {
    const data = await manhuntApi<{ id?: string }>('create_game', {
      p_name: name.trim(), p_description: description.trim(), p_min_players: min, p_max_players: max,
      p_hunter_count: hunterCount, p_duration_minutes: minutes, p_hunter_selection: 'random',
      p_is_public: isPublic,
      p_rules: 'Use only the agreed supervised public venue. This is a stationary clue-and-checkpoint game: stay with your team, do not follow or approach other players, and never use roads or private property. Anyone can stop or leave at any time.',
      p_center_lat: lat, p_center_lng: lng, p_radius_m: radiusMetres,
    })
    setBusy(false)
    const id = data?.id
    if (!id) return setError('The game was created, but its ID was not returned. Refresh your games.')
    await onCreated(id)
    } catch (e) { setBusy(false); setError(e instanceof Error ? e.message : 'Could not create game.') }
  }

  return <View style={{ backgroundColor: '#141814', borderColor: '#293126', borderWidth: 1, borderRadius: 20, padding: 19, gap: 11, marginBottom: 13 }}>
    <Text style={{ color: green, fontSize: 10, fontWeight: '900', letterSpacing: 2 }}>{isPublic ? 'NEW PUBLIC GAME' : 'NEW PRIVATE GAME'}</Text>
    <Text style={{ color: '#f6f8f3', fontSize: 25, fontWeight: '900' }}>{isPublic ? 'Create a public game' : 'Create a private game'}</Text>
    <Text style={{ color: '#a4ada0', fontSize: 13, lineHeight: 20 }}>Choose a supervised public venue. Use only its approximate centre — never your home, a private address or your live location. MANHUNT does not show live player positions.</Text>
    {input(name, setName, 'Game name (3–60 characters)', false, 60)}
    {input(description, setDescription, 'Description (optional)', false, 500)}
    {input(minPlayers, setMinPlayers, 'Minimum players', true, 2)}
    {input(maxPlayers, setMaxPlayers, 'Maximum players', true, 2)}
    {input(hunters, setHunters, 'Checkpoint team members', true, 2)}
    {input(duration, setDuration, 'Duration in minutes', true, 3)}
    <Text style={{ color: '#f4f7f0', fontWeight: '900', fontSize: 14 }}>SUPERVISED PUBLIC VENUE CENTRE</Text>
    {input(latitude, setLatitude, 'Approximate latitude', true, 16)}
    {input(longitude, setLongitude, 'Approximate longitude', true, 16)}
    {input(radius, setRadius, 'Play-area radius in metres (50–5000)', true, 4)}
    {!!error && <Text style={{ color: '#ffd6a0', fontSize: 12, lineHeight: 18 }}>{error}</Text>}
    <TouchableOpacity onPress={submit} disabled={busy} style={[button, busy && { opacity: 0.6 }]}>
      {busy ? <ActivityIndicator color="#10130b" /> : <Text style={{ color: '#10130b', fontWeight: '900', letterSpacing: 1 }}>{isPublic ? 'PUBLISH PUBLIC GAME' : 'CREATE PRIVATE GAME'}</Text>}
    </TouchableOpacity>
    <TouchableOpacity onPress={onCancel} disabled={busy} style={secondary}>
      <Text style={{ color: '#e6ecdf', fontWeight: '900', letterSpacing: 1 }}>CANCEL</Text>
    </TouchableOpacity>
  </View>
}
