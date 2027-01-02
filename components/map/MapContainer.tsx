'use client'

import { forwardRef, useCallback, useEffect, useRef, useImperativeHandle } from 'react'
import Map from 'react-map-gl/mapbox'
import type { MapRef, ViewStateChangeEvent } from 'react-map-gl/mapbox'
import { useTheme } from 'next-themes'
import { CrashLayer } from './CrashLayer'
import type { SelectedCrash } from './CrashDetails'
import { useFilterContext } from '@/context/FilterContext'
import { useIsDesktop } from '@/lib/useIsDesktop'

const INTERACTIVE_LAYER_IDS = ['crashes-none', 'crashes-minor', 'crashes-major', 'crashes-death']

type SavedViewport = {
  center: [number, number]
  zoom: number
  bearing: number
  pitch: number
}

const DESKTOP_VIEW = { longitude: -122.336, latitude: 47.6062, zoom: 10.5 }
const MOBILE_VIEW = { longitude: -122.336, latitude: 47.6062, zoom: 10.25 }
const TARGET_ZOOM = 15.5
// Mapbox names the canvas itself, so an aria-label on <Map> never reaches the page.
const MAP_LOCALE = { 'Map.Title': 'Crash data map' }
// Mapbox fires `moveend` after resizing a still map, with the event that caused it if the caller passes one.
const RESIZE_EVENTS = ['resize', 'orientationchange']

// Mapbox fires `moveend` for a resize, which `handleMoveEnd` must be able to tell from a real move.
const resizeMap = (map: MapRef) => map.resize({ originalEvent: new Event('resize') })

type MapContainerProps = {
  /** The crash whose details are showing. The map flies to it, and back when it goes. */
  selectedCrash: SelectedCrash | null
  /** Called when a crash is pressed, or with `null` for a press on the map away from any crash. */
  onSelectCrash: (crash: SelectedCrash | null) => void
  /** Called when a camera move ends, whoever made it, with whether the map is now tilted. */
  onTiltChange?: (tilted: boolean) => void
}

export const MapContainer = forwardRef<MapRef, MapContainerProps>(function MapContainer(
  { selectedCrash, onSelectCrash, onTiltChange },
  ref
) {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768
  const initialViewState = isMobile ? MOBILE_VIEW : DESKTOP_VIEW

  const { resolvedTheme } = useTheme()
  const { filterState } = useFilterContext()
  const mapStyle = filterState.satellite
    ? 'mapbox://styles/mapbox/satellite-streets-v12'
    : resolvedTheme === 'dark'
      ? 'mapbox://styles/mapbox/dark-v11'
      : 'mapbox://styles/mapbox/light-v11'

  // Internal ref for viewport capture/restore; forwarded externally for the map controls
  const internalMapRef = useRef<MapRef | null>(null)
  useImperativeHandle(ref, () => internalMapRef.current!)

  // Mapbox measures its container once, then again only when the window resizes. The desktop panels
  // load separately and can narrow the container after that (#339).
  const attachMap = useCallback((map: MapRef | null) => {
    internalMapRef.current = map
    if (!map) return
    let timer: ReturnType<typeof setTimeout> | undefined
    // resize() clears the canvas and redraws it on the next frame. Observers run just before a paint,
    // so resizing right here could paint the map blank once.
    const observer = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(() => resizeMap(map), 0)
    })
    observer.observe(map.getContainer())
    return () => {
      observer.disconnect()
      clearTimeout(timer)
      internalMapRef.current = null
    }
  }, [])

  const savedViewportRef = useRef<SavedViewport | null>(null)
  // Tracks programmatic flyTo animations so onMoveEnd ignores them.
  const flyingRef = useRef(false)
  const flyingTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const isDesktop = useIsDesktop()
  // The crash last flown to and the zoom it got, so that crossing 768px only moves the padding.
  const flownRef = useRef<{ crash: SelectedCrash; zoom: number } | null>(null)

  const handleMoveEnd = useCallback(
    (e: ViewStateChangeEvent) => {
      // Before the early returns: our own flights tilt the map too (#392).
      onTiltChange?.(e.viewState.pitch > 0)
      if (flyingRef.current || !savedViewportRef.current) return
      // A resize isn't the user moving the map (#345).
      if (e.originalEvent && RESIZE_EVENTS.includes(e.originalEvent.type)) return
      const map = internalMapRef.current?.getMap()
      if (!map) return
      const center = map.getCenter()
      savedViewportRef.current = {
        center: [center.lng, center.lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      }
    },
    [onTiltChange]
  )

  const flyTo = useCallback((options: Parameters<MapRef['flyTo']>[0]) => {
    flyingRef.current = true
    clearTimeout(flyingTimerRef.current)
    flyingTimerRef.current = setTimeout(() => {
      flyingRef.current = false
    }, 900)
    internalMapRef.current?.getMap()?.flyTo({ ...options, duration: 800 })
  }, [])

  // Fly to the selected crash, and back to where the map was once nothing is selected.
  useEffect(() => {
    const mapRefValue = internalMapRef.current
    const map = mapRefValue?.getMap()
    if (!mapRefValue || !map) return
    if (!selectedCrash && !savedViewportRef.current) return

    // Save the view only once: going from crash to crash keeps the original.
    if (!savedViewportRef.current) {
      const center = map.getCenter()
      savedViewportRef.current = {
        center: [center.lng, center.lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      }
    }
    const saved = savedViewportRef.current
    // The panel has just narrowed or widened the map. Resize first, since a flight keeps the middle
    // it started with, and a tick later, so the cleared canvas is never painted (see `attachMap`).
    const timer = setTimeout(() => {
      resizeMap(mapRefValue)
      if (!selectedCrash) {
        flownRef.current = null
        savedViewportRef.current = null
        flyTo({ ...saved, padding: { top: 0, bottom: 0, left: 0, right: 0 } })
        return
      }
      // Below the desktop width the details are a sheet over the bottom half of the window.
      const padding = { top: 0, bottom: isDesktop ? 0 : window.innerHeight / 2, left: 0, right: 0 }
      if (flownRef.current?.crash !== selectedCrash) {
        flownRef.current = { crash: selectedCrash, zoom: (saved.zoom + TARGET_ZOOM) / 2 }
      } else if (!flyingRef.current) {
        // Same crash at another width: leave the view where the visitor put it. Marked as a resize
        // so that `handleMoveEnd` doesn't save it as the view to return to.
        map.jumpTo({ padding }, { originalEvent: new Event('resize') })
        return
      }
      flyTo({
        center: [selectedCrash.longitude, selectedCrash.latitude],
        zoom: flownRef.current.zoom,
        pitch: 45,
        padding,
      })
    }, 0)
    return () => clearTimeout(timer)
  }, [selectedCrash, isDesktop, flyTo])

  const handleMapClick = useCallback(
    (e: Parameters<NonNullable<React.ComponentProps<typeof Map>['onClick']>>[0]) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') {
        onSelectCrash(null)
        return
      }
      const coords = feature.geometry.coordinates as [number, number]
      const p = feature.properties as Record<string, string | number | null>

      onSelectCrash({
        longitude: coords[0],
        latitude: coords[1],
        colliRptNum: p.colliRptNum as string | null,
        severity: p.severity as string | null,
        injuryType: p.injuryType as string | null,
        mode: p.mode as string | null,
        crashDate: p.crashDate as string | null,
        time: p.time as string | null,
        involvedPersons: p.involvedPersons as number | null,
        city: p.city as string | null,
        county: p.county as string | null,
        jurisdiction: p.jurisdiction as string | null,
      })
    },
    [onSelectCrash]
  )

  return (
    <Map
      ref={attachMap}
      mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
      initialViewState={initialViewState}
      style={{ width: '100%', height: '100%' }}
      mapStyle={mapStyle}
      interactiveLayerIds={INTERACTIVE_LAYER_IDS}
      onClick={handleMapClick}
      onMoveEnd={handleMoveEnd}
      locale={MAP_LOCALE}
    >
      <CrashLayer />
    </Map>
  )
})
