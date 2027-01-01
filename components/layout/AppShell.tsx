'use client'

import { useRef, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@apollo/client/react'
import { Box, Eye, Heart, Info, Loader2, Minus, Plus, SlidersHorizontal } from 'lucide-react'
import type { MapRef } from 'react-map-gl/mapbox'
import { DateRangeErrorToast } from '@/components/layout/DateRangeErrorToast'
import { MapContainer } from '@/components/map/MapContainer'
import { MapLoadingOverlay } from '@/components/map/MapLoadingOverlay'
import type { InfoPanelView } from '@/components/info/InfoPanelBody'
import { SummaryBar, SummaryBarErrorFallback } from '@/components/summary/SummaryBar'
import { PanelErrorFallback } from '@/components/layout/PanelErrorFallback'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { useFilterContext, getActiveFilterLabels, hasNoSeverity } from '@/context/FilterContext'
import { GET_FILTER_OPTIONS, type GetFilterOptionsQuery } from '@/lib/graphql/queries'
import { useIsDesktop } from '@/lib/useIsDesktop'
import { useFocusOnPanelRemoval, usePanelFocus } from '@/lib/usePanelFocus'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { toast } from 'sonner'

const Sidebar = dynamic(() => import('@/components/sidebar/Sidebar').then((m) => m.Sidebar), {
  ssr: false,
})
const FilterOverlay = dynamic(
  () => import('@/components/overlay/FilterOverlay').then((m) => m.FilterOverlay),
  { ssr: false }
)
const InfoSidePanel = dynamic(
  () => import('@/components/info/InfoSidePanel').then((m) => m.InfoSidePanel),
  { ssr: false }
)
const InfoOverlay = dynamic(
  () => import('@/components/info/InfoOverlay').then((m) => m.InfoOverlay),
  { ssr: false }
)
const ExportButton = dynamic(
  () => import('@/components/export/ExportButton').then((m) => m.ExportButton),
  { ssr: false }
)

const mapFallback = (
  <div className="flex h-full w-full items-center justify-center bg-background">
    <div className="space-y-3 text-center">
      <p className="text-sm text-muted-foreground">Map failed to load.</p>
      <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
        Refresh
      </Button>
    </div>
  </div>
)

export function AppShell() {
  const isDesktop = useIsDesktop()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [overlayOpen, setOverlayOpen] = useState(false)
  const [infoPanelOpen, setInfoPanelOpen] = useState(true)
  const [infoOverlayOpen, setInfoOverlayOpen] = useState(false)
  const [infoPanelView, setInfoPanelView] = useState<InfoPanelView>('info')
  const [tilted, setTilted] = useState(false)
  const mapRef = useRef<MapRef>(null)
  const mapRegionRef = useRef<HTMLDivElement>(null)
  const filterTriggerRef = useRef<HTMLButtonElement>(null)
  // Either the about or the support button, whichever opened the mobile info overlay.
  const infoOpenerRef = useRef<HTMLButtonElement>(null)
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
  const panelFocusHandlers = useFocusOnPanelRemoval(isDesktop, mapRegionRef)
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

  // Widening past the mobile width (e.g. rotating a tablet) closes the overlays for good, so they
  // don't reopen by themselves when it narrows again.
  if (isDesktop && (overlayOpen || infoOverlayOpen)) {
    setOverlayOpen(false)
    setInfoOverlayOpen(false)
  }

  // Restore focus to trigger buttons when mobile overlays close. They're hidden at the desktop
  // width, so an overlay closed by widening hands focus to the map region instead.
  const prevOverlayOpenRef = useRef(false)
  const prevInfoOverlayOpenRef = useRef(false)
  useEffect(() => {
    if (prevOverlayOpenRef.current && !overlayOpen) {
      ;(isDesktop ? mapRegionRef : filterTriggerRef).current?.focus()
    }
    prevOverlayOpenRef.current = overlayOpen
  }, [overlayOpen, isDesktop])
  useEffect(() => {
    if (prevInfoOverlayOpenRef.current && !infoOverlayOpen) {
      ;(isDesktop ? mapRegionRef : infoOpenerRef).current?.focus()
    }
    prevInfoOverlayOpenRef.current = infoOverlayOpen
  }, [infoOverlayOpen, isDesktop])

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

  const closeInfoPanel = () => {
    setInfoPanelOpen(false)
    restoreInfoPanelFocus()
  }
  const closeFilterPanel = () => {
    setSidebarOpen(false)
    restoreFilterPanelFocus()
  }

  // Each panel's boundary is inside its open check, so closing and reopening a panel that threw
  // renders it again. That can't help if its code failed to download: React keeps that error until
  // the page is refreshed.
  return (
    <div className="flex w-full h-full">
      {/* Left: info panel (desktop, pinned) */}
      {isDesktop && infoPanelOpen && (
        <div className="contents" {...panelFocusHandlers}>
          <ErrorBoundary
            fallback={
              <PanelErrorFallback
                title="CrashMap"
                side="left"
                closeLabel="Close"
                closeButtonRef={attachInfoCloseButton}
                onClose={closeInfoPanel}
              />
            }
          >
            <InfoSidePanel
              closeButtonRef={attachInfoCloseButton}
              onClose={closeInfoPanel}
              view={infoPanelView}
              onSwitchView={setInfoPanelView}
            />
          </ErrorBoundary>
        </div>
      )}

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
          <MapContainer ref={mapRef} />
        </ErrorBoundary>

        {/* Center: dimmed loading overlay (below the z-10 controls; doesn't block the map) */}
        <MapLoadingOverlay isLoading={filterState.isLoading} />
        <DateRangeErrorToast failed={boundsError !== undefined} />

        {/* Top-left: info/about toggle + support */}
        <div className="absolute top-4 left-4 z-10 flex gap-2">
          {/* Desktop version */}
          <div className="hidden md:flex gap-2">
            <Button
              ref={infoPanelOpenerRef}
              variant="outline"
              size="icon"
              className="dark:bg-zinc-900 dark:border-zinc-700"
              onClick={(e) => {
                setInfoPanelView('info')
                setInfoPanelOpen(true)
                focusInfoPanel(e.currentTarget)
              }}
              aria-label="Open about panel"
            >
              <Info className="size-4" suppressHydrationWarning />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="dark:bg-zinc-900 dark:border-zinc-700"
              onClick={(e) => {
                setInfoPanelView('support')
                setInfoPanelOpen(true)
                focusInfoPanel(e.currentTarget)
              }}
              aria-label="Support this app"
            >
              <Heart className="size-4" suppressHydrationWarning />
            </Button>
          </div>
          {/* Mobile version */}
          <div className="md:hidden flex gap-2">
            <Button
              variant="outline"
              size="icon"
              className="dark:bg-zinc-900 dark:border-zinc-700"
              onClick={(e) => {
                infoOpenerRef.current = e.currentTarget
                setInfoPanelView('info')
                setInfoOverlayOpen(true)
              }}
              aria-label="Open about"
            >
              <Info className="size-4" suppressHydrationWarning />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="dark:bg-zinc-900 dark:border-zinc-700"
              onClick={(e) => {
                infoOpenerRef.current = e.currentTarget
                setInfoPanelView('support')
                setInfoOverlayOpen(true)
              }}
              aria-label="Support this app"
            >
              <Heart className="size-4" suppressHydrationWarning />
            </Button>
          </div>
        </div>

        {/* Top-right controls */}
        <div className="absolute top-4 right-4 z-10 flex gap-2">
          <Button
            variant={filterState.accessibleColors ? 'default' : 'outline'}
            size="icon"
            className={filterState.accessibleColors ? '' : 'dark:bg-zinc-900 dark:border-zinc-700'}
            onClick={() =>
              dispatch({
                type: 'SET_ACCESSIBLE_COLORS',
                payload: !filterState.accessibleColors,
              })
            }
            aria-label={
              filterState.accessibleColors
                ? 'Disable accessible colors'
                : 'Enable accessible colors'
            }
            title={
              filterState.accessibleColors
                ? 'Disable accessible colors'
                : 'Enable accessible colors'
            }
          >
            <Eye className="size-4" suppressHydrationWarning />
          </Button>
          <ThemeToggle className="dark:bg-zinc-900 dark:border-zinc-700" />
          {/* Sidebar toggle — desktop only */}
          <div className="hidden md:block">
            <Button
              ref={filterPanelOpenerRef}
              variant="outline"
              size="icon"
              className="dark:bg-zinc-900 dark:border-zinc-700"
              onClick={(e) => {
                setSidebarOpen(true)
                focusFilterPanel(e.currentTarget)
              }}
              aria-label="Open filters"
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
            </Button>
          </div>
          {/* Filter overlay toggle — mobile only */}
          <div className="md:hidden">
            <Button
              ref={filterTriggerRef}
              variant="outline"
              size="icon"
              className="dark:bg-zinc-900 dark:border-zinc-700"
              onClick={() => setOverlayOpen(true)}
              aria-label="Open filters"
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
            </Button>
          </div>
        </div>

        {/* Bottom-left: tilt + zoom controls */}
        <div className="absolute bottom-14 left-4 z-10 flex flex-col gap-2 md:bottom-6">
          <Button
            variant={tilted ? 'default' : 'outline'}
            size="icon"
            className={tilted ? '' : 'dark:bg-zinc-900 dark:border-zinc-700'}
            onClick={() => {
              const map = mapRef.current?.getMap()
              if (!map) return
              const isTilted = map.getPitch() > 0
              map.easeTo({ pitch: isTilted ? 0 : 45, duration: 1000 })
              setTilted(!isTilted)
            }}
            aria-label={tilted ? 'Reset to flat view' : 'Tilt map to 3D view'}
            title={tilted ? 'Reset to flat view' : 'Tilt map to 3D view'}
          >
            <Box className="size-4" suppressHydrationWarning />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="dark:bg-zinc-900 dark:border-zinc-700"
            onClick={() => mapRef.current?.getMap()?.zoomIn()}
            aria-label="Zoom in"
          >
            <Plus className="size-4" suppressHydrationWarning />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="dark:bg-zinc-900 dark:border-zinc-700"
            onClick={() => mapRef.current?.getMap()?.zoomOut()}
            aria-label="Zoom out"
          >
            <Minus className="size-4" suppressHydrationWarning />
          </Button>
        </div>

        <ErrorBoundary fallback={<SummaryBarErrorFallback />}>
          <SummaryBar
            activeFilters={getActiveFilterLabels(filterState)}
            announcedCount={countIsInOpenPanel ? null : filterState.totalCount}
            actions={isDesktop ? <ExportButton variant="icon" /> : undefined}
          />
        </ErrorBoundary>

        <ErrorBoundary fallback={null}>
          {/* Mobile overlays. Only below the desktop width: a hidden modal would block the page. */}
          {!isDesktop && overlayOpen && <FilterOverlay onClose={() => setOverlayOpen(false)} />}
          {!isDesktop && infoOverlayOpen && (
            <InfoOverlay
              onClose={() => setInfoOverlayOpen(false)}
              view={infoPanelView}
              onSwitchView={setInfoPanelView}
            />
          )}
        </ErrorBoundary>
      </div>

      {/* Right: filter panel (desktop, pinned) */}
      {isDesktop && sidebarOpen && (
        <div className="contents" {...panelFocusHandlers}>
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
                <p role="status" aria-live="polite" aria-atomic="true">
                  {filterState.totalCount !== null &&
                    `${filterState.totalCount.toLocaleString()} crashes`}
                </p>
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
