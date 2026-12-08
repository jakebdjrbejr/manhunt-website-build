'use client'

import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl'
import circle from '@turf/circle'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { PlayArea } from '@/lib/types'

const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark'
const PRIMARY = '#3dff7a'

export interface PlayAreaMapProps {
  area: PlayArea
  onChange?: (area: PlayArea) => void
  editable?: boolean
  focusKey?: number
  className?: string
}

function areaGeoJSON(area: PlayArea) {
  return circle([area.lng, area.lat], area.radiusM / 1000, { steps: 96, units: 'kilometers' })
}

function areaBounds(area: PlayArea): [[number, number], [number, number]] {
  const dLat = area.radiusM / 111_320
  const dLng = area.radiusM / (111_320 * Math.cos((area.lat * Math.PI) / 180))
  return [
    [area.lng - dLng, area.lat - dLat],
    [area.lng + dLng, area.lat + dLat],
  ]
}

function createMarkerElement(editable: boolean) {
  const el = document.createElement('div')
  el.setAttribute('aria-hidden', 'true')
  el.style.cssText = `width:22px;height:22px;border-radius:9999px;background:${PRIMARY};border:3px solid #0b0d0b;box-shadow:0 0 0 2px ${PRIMARY}80,0 0 18px ${PRIMARY};cursor:${editable ? 'grab' : 'default'};`
  return el
}

export default function PlayAreaMapInner({ area, onChange, editable = false, focusKey = 0, className }: PlayAreaMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const areaRef = useRef(area)
  const onChangeRef = useRef(onChange)
  const loadedRef = useRef(false)

  areaRef.current = area
  onChangeRef.current = onChange

  useEffect(() => {
    if (!containerRef.current) return
    const initial = areaRef.current
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      bounds: areaBounds(initial),
      fitBoundsOptions: { padding: 40 },
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      cooperativeGestures: false,
    })
    mapRef.current = map
    map.touchZoomRotate.disableRotation()
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')

    const marker = new maplibregl.Marker({ element: createMarkerElement(editable), draggable: editable })
      .setLngLat([initial.lng, initial.lat])
      .addTo(map)
    markerRef.current = marker

    if (editable) {
      marker.on('drag', () => {
        const { lng, lat } = marker.getLngLat()
        const src = map.getSource('play-area') as GeoJSONSource | undefined
        src?.setData(areaGeoJSON({ ...areaRef.current, lat, lng }))
      })
      marker.on('dragend', () => {
        const { lng, lat } = marker.getLngLat()
        onChangeRef.current?.({ ...areaRef.current, lat, lng })
      })
      map.on('click', (e) => {
        onChangeRef.current?.({ ...areaRef.current, lat: e.lngLat.lat, lng: e.lngLat.lng })
      })
    }

    map.on('load', () => {
      loadedRef.current = true
      map.addSource('play-area', { type: 'geojson', data: areaGeoJSON(areaRef.current) })
      map.addLayer({
        id: 'play-area-fill',
        type: 'fill',
        source: 'play-area',
        paint: { 'fill-color': PRIMARY, 'fill-opacity': 0.12 },
      })
      map.addLayer({
        id: 'play-area-glow',
        type: 'line',
        source: 'play-area',
        paint: { 'line-color': PRIMARY, 'line-width': 10, 'line-opacity': 0.18, 'line-blur': 6 },
      })
      map.addLayer({
        id: 'play-area-line',
        type: 'line',
        source: 'play-area',
        paint: { 'line-color': PRIMARY, 'line-width': 2.5, 'line-dasharray': [2, 1.2] },
      })
    })

    const ro = new ResizeObserver(() => map.resize())
    ro.observe(containerRef.current)

    return () => {
      ro.disconnect()
      marker.remove()
      map.remove()
      mapRef.current = null
      loadedRef.current = false
    }
  }, [editable])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markerRef.current?.setLngLat([area.lng, area.lat])
    if (loadedRef.current) {
      const src = map.getSource('play-area') as GeoJSONSource | undefined
      src?.setData(areaGeoJSON(area))
    }
  }, [area])

  useEffect(() => {
    if (focusKey === 0) return
    mapRef.current?.fitBounds(areaBounds(areaRef.current), { padding: 40, duration: 700 })
  }, [focusKey])

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={editable ? 'Interactive map. Click or drag the marker to set the play-area centre.' : 'Map of the agreed play area'}
      className={className}
    />
  )
}
