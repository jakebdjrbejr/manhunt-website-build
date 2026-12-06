import * as Location from 'expo-location'

/**
 * Call only after the player has chosen to join an active game and has
 * seen an in-app explanation. This requests foreground permission only.
 * Coordinates must be used for play-area safety checks, never to expose
 * a player's precise position to other players.
 */
export async function requestActiveGameLocationPermission() {
  const permission = await Location.requestForegroundPermissionsAsync()
  if (!permission.granted) return { granted: false as const }
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  })
  return {
    granted: true as const,
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
  }
}
