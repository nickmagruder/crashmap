'use client'

import { useCallback, useRef, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@apollo/client/react'
import { Box, Eye, Heart, Info, Loader2, Minus, Plus, SlidersHorizontal } from 'lucide-react'
import type { MapRef } from 'react-map-gl/mapbox'
import { DateRangeErrorToast } from '@/components/layout/DateRangeErrorToast'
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
import {
  useFocusFromRemovedSidePanel,
  useFocusOnPanelRemoval,
  usePanelFocus,
} from '@/lib/usePanelFocus'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { toast } from 'sonner'

const Sidebar = dynamic(() => import('@/components/sidebar/Sidebar').then((m) => m.Sidebar), {
  ssr: false,
})
const FilterSheet = dynamic(
  () => import('@/components/filters/FilterSheet').then((m) => m.FilterSheet),
  { ssr: false }
)
const InfoPanel = dynamic(() => import('@/components/info/InfoPanel').then((m) => m.InfoPanel), {
  ssr: false,
})
const ExportButton = dynamic(
  () => import('@/components/export/ExportButton').then((m) => m.ExportButton),
  { ssr: false }
)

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

export function AppShell() {
  const isDesktop = useIsDesktop()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [overlayOpen, setOverlayOpen] = useState(false)
  // `null` until the visitor opens or closes the panel: it starts open beside the map, and closed on
  // narrow screens, where a sheet must never open by itself.
  const [aboutChoice, setAboutChoice] = useState<boolean | null>(null)
  const [aboutView, setAboutView] = useState<InfoPanelView>('about')
  const [aboutFocusRequest, setAboutFocusRequest] = useState(0)
  // Remounts the panel when it's reopened, so one that threw gets another try.
  const [aboutAttempt, setAboutAttempt] = useState(0)
  const [wasDesktop, setWasDesktop] = useState(isDesktop)
  const [tilted, setTilted] = useState(false)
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
  const {
    attachCloseButton: attachFilterCloseButton,
    defaultOpenerRef: filterPanelOpenerRef,
    focusPanel: focusFilterPanel,
    restoreFocus: restoreFilterPanelFocus,
  } = usePanelFocus()
  const filterPanelRef = useRef<HTMLDivElement>(null)
  useFocusFromRemovedSidePanel(isDesktop, filterPanelRef, filterTriggerRef)
  const aboutFocusHandlers = useFocusOnPanelRemoval(isDesktop, mobileAboutRef)
  const { filterState, dispatch } = useFilterContext()

  // Fetch min/max crash date bounds immediately so CrashLayer does not wait for Sidebar/DateFilter.
  const { data: boundsData, error: boundsError } =
    useQuery<GetFilterOptionsQuery>(GET_FILTER_OPTIONS)
  useEffect(() => {
    const { minDate, maxDate } = boundsData?.filterOptions ?? {}
    if (minDate && maxDate) {
      dispatch({ type: 'SET_DATE_BOUNDS', payload: { minDate, maxDate } })
    }
  }, [boundsData, dispatch])

  // Narrowing closes a panel the visitor had opened. Done while rendering, so that no sheet shows.
  if (isDesktop !== wasDesktop) {
    setWasDesktop(isDesktop)
    if (!isDesktop && aboutChoice === true) setAboutChoice(null)
  }
  const aboutOpen = aboutChoice ?? isDesktop

  // Widening past the mobile width (e.g. rotating a tablet) closes the sheet for good, so it
  // doesn't reopen by itself when it narrows again.
  if (isDesktop && overlayOpen) setOverlayOpen(false)

  // Restore focus to the trigger button when the filter sheet closes. It's hidden at the desktop
  // width, so a sheet closed by widening hands focus to the map region instead.
  const prevOverlayOpenRef = useRef(false)
  useEffect(() => {
    if (prevOverlayOpenRef.current && !overlayOpen) {
      ;(isDesktop ? mapRegionRef : filterTriggerRef).current?.focus()
    }
    prevOverlayOpenRef.current = overlayOpen
  }, [overlayOpen, isDesktop])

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

  const countIsInOpenPanel = isDesktop ? sidebarOpen : overlayOpen

  const openAbout = (view: InfoPanelView, opener: HTMLElement) => {
    setAboutView(view)
    setAboutChoice(true)
    setAboutFocusRequest((n) => n + 1)
    if (!aboutOpen) setAboutAttempt((n) => n + 1)
    // Only for the fallback's close button, should the panel fail.
    focusInfoPanel(opener)
  }
  const closeAbout = () => {
    restoreAboutFocusRef.current = true
    setAboutChoice(false)
  }
  // The filter sheet's fallback takes focus as the sheet would have.
  const focusOnAttach = useCallback((node: HTMLButtonElement | null) => node?.focus(), [])
  const closeFilterSheet = () => setOverlayOpen(false)
  const crashCount = (
    <p role="status" aria-live="polite" aria-atomic="true">
      {filterState.totalCount !== null && `${filterState.totalCount.toLocaleString()} crashes`}
    </p>
  )
  const closeFilterPanel = () => {
    setSidebarOpen(false)
    restoreFilterPanelFocus()
  }

  // Each panel's boundary is inside its open check, so closing and reopening a panel that threw
  // renders it again. That can't help if its code failed to download: React keeps that error until
  // the page is refreshed.
  return (
    <div className="flex w-full h-full">
      {/* Left: about panel, a column beside the map or a sheet on narrow screens */}
      <div className="contents" {...aboutFocusHandlers}>
        <ErrorBoundary
          key={aboutAttempt}
          fallback={
            aboutOpen ? (
              <PanelErrorFallback
                title={aboutView === 'support' ? 'Support CrashMap' : 'About CrashMap'}
                side="left"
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
            onSwitchView={setAboutView}
            focusRequest={aboutFocusRequest}
          />
        </ErrorBoundary>
      </div>

      {/* Center: map + overlays + controls */}
      <div
        ref={mapRegionRef}
        id="map-region"
        role="main"
        className="flex-1 relative outline-none"
        tabIndex={-1}
        style={{ minWidth: 0 }}
      >
        <ErrorBoundary fallback={mapFallback}>
          <MapContainer ref={mapRef} onTiltChange={setTilted} />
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
            {/* Sidebar toggle — desktop only */}
            <div className="hidden md:block">
              <MapControlButton
                ref={filterPanelOpenerRef}
                onClick={(e) => {
                  setSidebarOpen(true)
                  focusFilterPanel(e.currentTarget)
                }}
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
            {/* Filter overlay toggle — mobile only */}
            <div className="md:hidden">
              <MapControlButton
                ref={filterTriggerRef}
                onClick={() => setOverlayOpen(true)}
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
            announcedCount={countIsInOpenPanel ? null : filterState.totalCount}
            actions={isDesktop ? <ExportButton variant="icon" /> : undefined}
          />
        </ErrorBoundary>

        {/* The phone's filter sheet. Only below the desktop width, where the side panel isn't. */}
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

      {/* Right: filter panel (desktop, pinned) */}
      {isDesktop && sidebarOpen && (
        <div className="contents" ref={filterPanelRef}>
          <ErrorBoundary
            fallback={
              <PanelErrorFallback
                title="Filters"
                side="right"
                closeLabel="Close filters"
                closeButtonRef={attachFilterCloseButton}
                onClose={closeFilterPanel}
              >
                {/* The summary bar leaves the count to this panel while it's open. */}
                {crashCount}
              </PanelErrorFallback>
            }
          >
            <Sidebar closeButtonRef={attachFilterCloseButton} onClose={closeFilterPanel} />
          </ErrorBoundary>
        </div>
      )}
    </div>
  )
}
