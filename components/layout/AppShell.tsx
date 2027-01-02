'use client'

import { useCallback, useRef, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@apollo/client/react'
import { Box, Eye, Heart, Info, Loader2, Minus, Plus, SlidersHorizontal } from 'lucide-react'
import type { MapRef } from 'react-map-gl/mapbox'
import { DateRangeErrorToast } from '@/components/layout/DateRangeErrorToast'
import type { SelectedCrash } from '@/components/map/CrashDetails'
import { CrashPanel } from '@/components/map/CrashPanel'
import { MapContainer } from '@/components/map/MapContainer'
import { MapControlButton, MAP_CONTROL_SURFACE } from '@/components/map/MapControlButton'
import { MapLoadingOverlay } from '@/components/map/MapLoadingOverlay'
import type { InfoPanelView } from '@/components/info/InfoPanel'
import { SummaryBar, SummaryBarErrorFallback } from '@/components/summary/SummaryBar'
import { PanelErrorFallback } from '@/components/layout/PanelErrorFallback'
import { Button } from '@/components/ui/button'
import { StatusMessage } from '@/components/ui/status-message'
import { ThemeToggle } from '@/components/theme-toggle'
import { useFilterContext, getActiveFilterLabels, hasNoSeverity } from '@/context/FilterContext'
import { GET_FILTER_OPTIONS, type GetFilterOptionsQuery } from '@/lib/graphql/queries'
import { useIsDesktop } from '@/lib/useIsDesktop'
import { useFocusOnPanelRemoval, usePanelFocus } from '@/lib/usePanelFocus'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { toast } from 'sonner'

const FiltersBar = dynamic(
  () => import('@/components/filters/FiltersBar').then((m) => m.FiltersBar),
  { ssr: false }
)
const FilterSheet = dynamic(
  () => import('@/components/filters/FilterSheet').then((m) => m.FilterSheet),
  { ssr: false }
)
const InfoPanel = dynamic(() => import('@/components/info/InfoPanel').then((m) => m.InfoPanel), {
  ssr: false,
})

const mapFallback = (
  <div className="flex h-full w-full items-center justify-center bg-background">
    <StatusMessage tone="error" className="max-w-[calc(100%-2rem)]">
      <p className="mb-2">Map failed to load.</p>
      <Button variant="ghost" onClick={() => window.location.reload()}>
        Refresh
      </Button>
    </StatusMessage>
  </div>
)

/** A panel the visitor can open. */
type OpenPanel = InfoPanelView | 'filters' | 'crash'

export function AppShell() {
  const isDesktop = useIsDesktop()
  // The panel the visitor opened. With none, About shows beside the map until it's been closed,
  // and nothing shows on narrow screens, where a sheet must never open by itself.
  const [openPanel, setOpenPanel] = useState<OpenPanel | null>(null)
  const [aboutClosed, setAboutClosed] = useState(false)
  const [aboutFocusRequest, setAboutFocusRequest] = useState(0)
  // Remounts the panel when it's reopened, so one that threw gets another try.
  const [aboutAttempt, setAboutAttempt] = useState(0)
  const [wasDesktop, setWasDesktop] = useState(isDesktop)
  const [tilted, setTilted] = useState(false)
  // Only selected while its panel is the open one, so that opening another drops it.
  const [crash, setCrash] = useState<SelectedCrash | null>(null)
  const selectedCrash = openPanel === 'crash' ? crash : null
  const restoreMapFocusRef = useRef(false)
  const mapRef = useRef<MapRef>(null)
  const mapRegionRef = useRef<HTMLDivElement>(null)
  const filterTriggerRef = useRef<HTMLButtonElement>(null)
  // The "Open about" button shown on narrow screens.
  const mobileAboutRef = useRef<HTMLButtonElement>(null)
  const restoreAboutFocusRef = useRef(false)
  const {
    attachCloseButton: attachInfoCloseButton,
    defaultOpenerRef: infoPanelOpenerRef,
    focusPanel: focusInfoPanel,
    restoreFocus: restoreInfoPanelFocus,
  } = usePanelFocus()
  const filterBarFocusHandlers = useFocusOnPanelRemoval(isDesktop, filterTriggerRef)
  const aboutFocusHandlers = useFocusOnPanelRemoval(isDesktop, mobileAboutRef)
  const filterTriggerFocusHandlers = useFocusOnPanelRemoval(isDesktop, mapRegionRef, 'desktop')
  const { filterState, dispatch } = useFilterContext()

  // Fetch min/max crash date bounds immediately so CrashLayer does not wait for the filters' DateFilter.
  const { data: boundsData, error: boundsError } =
    useQuery<GetFilterOptionsQuery>(GET_FILTER_OPTIONS)
  useEffect(() => {
    const { minDate, maxDate } = boundsData?.filterOptions ?? {}
    if (minDate && maxDate) {
      dispatch({ type: 'SET_DATE_BOUNDS', payload: { minDate, maxDate } })
    }
  }, [boundsData, dispatch])

  // Crossing the breakpoint closes a sheet that's about to appear or disappear: narrowing mustn't
  // turn the About panel into one, and widened filters mustn't reopen when it narrows again. Crash
  // details stay open. Done while rendering, so that no sheet shows.
  if (isDesktop !== wasDesktop) {
    setWasDesktop(isDesktop)
    if (openPanel !== null && openPanel !== 'crash' && (openPanel === 'filters') === isDesktop) {
      setOpenPanel(null)
    }
  }
  const shownPanel = openPanel ?? (isDesktop && !aboutClosed ? 'about' : null)
  const aboutOpen = shownPanel === 'about' || shownPanel === 'support'
  const aboutView: InfoPanelView = shownPanel === 'support' ? 'support' : 'about'
  const overlayOpen = shownPanel === 'filters'

  // Restore focus to the trigger button when the filter sheet closes. It's not there at the
  // desktop width, so a sheet closed by widening hands focus to the map region instead. About
  // replacing the sheet takes focus itself.
  const prevOverlayOpenRef = useRef(false)
  useEffect(() => {
    if (prevOverlayOpenRef.current && !overlayOpen && (isDesktop || !aboutOpen)) {
      ;(isDesktop ? mapRegionRef : filterTriggerRef).current?.focus()
    }
    prevOverlayOpenRef.current = overlayOpen
  }, [overlayOpen, isDesktop, aboutOpen])

  // DetailPanel returns focus to whatever had it when the panel opened. That is the wrong button if
  // another one was pressed since, and no button for a panel that was open when the page loaded.
  useEffect(() => {
    if (aboutOpen || !restoreAboutFocusRef.current) return
    restoreAboutFocusRef.current = false
    restoreInfoPanelFocus()
    if (document.activeElement === document.body) {
      ;(isDesktop ? infoPanelOpenerRef : mobileAboutRef).current?.focus()
    }
  }, [aboutOpen, isDesktop, restoreInfoPanelFocus, infoPanelOpenerRef])

  // Warn if no dates are selected, since that can be confusing. Dismiss when they do select some.
  useEffect(() => {
    if (filterState.dateFilter.type === 'none') {
      toast.warning('No dates selected — use the filters to select a date range', {
        id: 'no-dates-selected',
        duration: Infinity,
      })
    } else {
      toast.dismiss('no-dates-selected')
    }
  }, [filterState.dateFilter.type])

  // Same for severities: with every box unchecked the map is empty (#208).
  const noSeverity = hasNoSeverity(filterState)
  useEffect(() => {
    if (noSeverity) {
      toast.warning('No severities selected — use the filters to choose at least one', {
        id: 'no-severity-selected',
        duration: Infinity,
      })
    } else {
      toast.dismiss('no-severity-selected')
    }
  }, [noSeverity])

  // The filter bar and the open sheet each announce the count themselves.
  const countIsAnnouncedElsewhere = isDesktop || overlayOpen

  const openAbout = (view: InfoPanelView, opener: HTMLElement) => {
    setOpenPanel(view)
    setAboutClosed(false)
    setAboutFocusRequest((n) => n + 1)
    if (!aboutOpen) setAboutAttempt((n) => n + 1)
    // Only for the fallback's close button, should the panel fail.
    focusInfoPanel(opener)
  }
  const closeAbout = () => {
    restoreAboutFocusRef.current = true
    setOpenPanel(null)
    setAboutClosed(true)
  }
  const closeCrash = useCallback(() => {
    // The panel takes the focused element with it, so hand focus back to the map.
    const focused = document.activeElement
    restoreMapFocusRef.current =
      focused === document.body || focused?.closest('[data-slot="detail-panel"], aside') != null
    setOpenPanel(null)
  }, [])
  const selectCrash = useCallback(
    (next: SelectedCrash | null) => {
      if (!next) {
        if (selectedCrash) closeCrash()
        return
      }
      setCrash(next)
      setOpenPanel('crash')
      // About mustn't come back by itself once the details close.
      setAboutClosed(true)
    },
    [selectedCrash, closeCrash]
  )
  useEffect(() => {
    if (selectedCrash || !restoreMapFocusRef.current) return
    restoreMapFocusRef.current = false
    mapRef.current?.getMap()?.getCanvas().focus({ preventScroll: true })
  }, [selectedCrash])
  // The filter sheet's fallback takes focus as the sheet would have.
  const focusOnAttach = useCallback((node: HTMLButtonElement | null) => node?.focus(), [])
  const closeFilterSheet = () => setOpenPanel(null)
  const crashCount = (
    <p role="status" aria-live="polite" aria-atomic="true">
      {filterState.totalCount !== null && `${filterState.totalCount.toLocaleString()} crashes`}
    </p>
  )
  // Each panel's boundary is inside its open check, so closing and reopening a panel that threw
  // renders it again. That can't help if its code failed to download: React keeps that error until
  // the page is refreshed.
  return (
    <div className="flex w-full h-full">
      {/* The filter bar (from the desktop width) above the map */}
      <div role="main" className="flex min-w-0 flex-1 flex-col">
        {isDesktop && (
          <div className="contents" {...filterBarFocusHandlers}>
            <ErrorBoundary
              fallback={
                <div
                  role="group"
                  aria-label="Filters"
                  className="border-b px-3 py-3 text-sm text-muted-foreground"
                >
                  {/* The summary bar leaves the count to this bar. */}
                  {crashCount}
                  <p role="alert">
                    Something went wrong in the filters. Refresh the page to bring them back.
                  </p>
                </div>
              }
            >
              <FiltersBar />
            </ErrorBoundary>
          </div>
        )}

        {/* Center: map + overlays + controls */}
        <div
          ref={mapRegionRef}
          id="map-region"
          role="region"
          aria-label="Crash map"
          className="relative min-h-0 flex-1 outline-none"
          tabIndex={-1}
        >
          <ErrorBoundary fallback={mapFallback}>
            <MapContainer
              ref={mapRef}
              selectedCrash={selectedCrash}
              onSelectCrash={selectCrash}
              onTiltChange={setTilted}
            />
          </ErrorBoundary>

          {/* Center: dimmed loading overlay (below the z-10 controls; doesn't block the map) */}
          <MapLoadingOverlay isLoading={filterState.isLoading} />
          <DateRangeErrorToast failed={boundsError !== undefined} />

          {/* One row, so the two groups wrap instead of covering each other or a side panel */}
          <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex flex-wrap items-start justify-between gap-2">
            {/* Top-left: info/about toggle + support */}
            <div className="pointer-events-auto flex gap-2">
              {/* Desktop version */}
              <div className="hidden md:flex gap-2">
                <MapControlButton
                  ref={infoPanelOpenerRef}
                  onClick={(e) => openAbout('about', e.currentTarget)}
                  label="Open about panel"
                >
                  <Info className="size-4" suppressHydrationWarning />
                </MapControlButton>
                <MapControlButton
                  onClick={(e) => openAbout('support', e.currentTarget)}
                  label="Support this app"
                >
                  <Heart className="size-4" suppressHydrationWarning />
                </MapControlButton>
              </div>
              {/* Mobile version */}
              <div className="md:hidden flex gap-2">
                <MapControlButton
                  ref={mobileAboutRef}
                  onClick={(e) => openAbout('about', e.currentTarget)}
                  label="Open about"
                >
                  <Info className="size-4" suppressHydrationWarning />
                </MapControlButton>
                <MapControlButton
                  onClick={(e) => openAbout('support', e.currentTarget)}
                  label="Support this app"
                >
                  <Heart className="size-4" suppressHydrationWarning />
                </MapControlButton>
              </div>
            </div>

            {/* Top-right controls */}
            <div className="pointer-events-auto ml-auto flex max-w-full flex-wrap justify-end gap-2">
              <MapControlButton
                onClick={() =>
                  dispatch({
                    type: 'SET_ACCESSIBLE_COLORS',
                    payload: !filterState.accessibleColors,
                  })
                }
                label="Accessible colors"
                pressed={filterState.accessibleColors}
              >
                <Eye className="size-4" suppressHydrationWarning />
              </MapControlButton>
              <ThemeToggle className={MAP_CONTROL_SURFACE} />
              {/* Filter sheet toggle. From the desktop width the filter bar is always there. */}
              {!isDesktop && (
                <div className="md:hidden" {...filterTriggerFocusHandlers}>
                  <MapControlButton
                    ref={filterTriggerRef}
                    onClick={() => setOpenPanel('filters')}
                    label="Open filters"
                  >
                    {filterState.isLoading ? (
                      <Loader2
                        className="size-4 motion-safe:animate-spin"
                        aria-hidden="true"
                        suppressHydrationWarning
                      />
                    ) : (
                      <SlidersHorizontal className="size-4" suppressHydrationWarning />
                    )}
                  </MapControlButton>
                </div>
              )}
            </div>
          </div>

          {/* Bottom-left: tilt + zoom controls */}
          <div className="absolute bottom-14 left-4 z-10 flex flex-col gap-2 md:bottom-6">
            <MapControlButton
              onClick={() => {
                const map = mapRef.current?.getMap()
                if (!map) return
                const isTilted = map.getPitch() > 0
                map.easeTo({ pitch: isTilted ? 0 : 45, duration: 1000 })
                setTilted(!isTilted)
              }}
              label="Tilt map"
              pressed={tilted}
            >
              <Box className="size-4" suppressHydrationWarning />
            </MapControlButton>
            <MapControlButton onClick={() => mapRef.current?.getMap()?.zoomIn()} label="Zoom in">
              <Plus className="size-4" suppressHydrationWarning />
            </MapControlButton>
            <MapControlButton onClick={() => mapRef.current?.getMap()?.zoomOut()} label="Zoom out">
              <Minus className="size-4" suppressHydrationWarning />
            </MapControlButton>
          </div>

          <ErrorBoundary fallback={<SummaryBarErrorFallback />}>
            <SummaryBar
              activeFilters={getActiveFilterLabels(filterState)}
              announcedCount={countIsAnnouncedElsewhere ? null : filterState.totalCount}
            />
          </ErrorBoundary>

          {/* The phone's filter sheet. Only below the desktop width, where the filter bar isn't. */}
          {!isDesktop && overlayOpen && (
            <ErrorBoundary
              fallback={
                <PanelErrorFallback
                  title="Filters"
                  side="bottom"
                  closeLabel="Close"
                  closeButtonRef={focusOnAttach}
                  onClose={closeFilterSheet}
                >
                  {/* The summary bar leaves the count to this sheet while it's open. */}
                  {crashCount}
                </PanelErrorFallback>
              }
            >
              <FilterSheet open onClose={closeFilterSheet} />
            </ErrorBoundary>
          )}
        </div>
      </div>

      {/* Right of the map: one panel at a time, a column beside it or a sheet on narrow screens */}
      {selectedCrash && (
        <ErrorBoundary
          fallback={
            <PanelErrorFallback
              title="Crash details"
              side="right"
              closeLabel="Close"
              closeButtonRef={focusOnAttach}
              onClose={closeCrash}
            />
          }
        >
          <CrashPanel crash={selectedCrash} onClose={closeCrash} />
        </ErrorBoundary>
      )}
      <div className="contents" {...aboutFocusHandlers}>
        <ErrorBoundary
          key={aboutAttempt}
          fallback={
            aboutOpen ? (
              <PanelErrorFallback
                title={aboutView === 'support' ? 'Support CrashMap' : 'About CrashMap'}
                side="right"
                closeLabel="Close"
                closeButtonRef={attachInfoCloseButton}
                onClose={closeAbout}
              />
            ) : null
          }
        >
          <InfoPanel
            view={aboutView}
            open={aboutOpen}
            onClose={closeAbout}
            onSwitchView={setOpenPanel}
            focusRequest={aboutFocusRequest}
          />
        </ErrorBoundary>
      </div>
    </div>
  )
}
