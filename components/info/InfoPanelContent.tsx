'use client'

import { ExternalLink } from 'lucide-react'
import { PanelCredit } from './PanelCredit'
import { SeverityDot } from '@/components/map/SeverityDot'
import type { SeverityBucket } from '@/context/FilterContext'

const resources = [
  {
    href: 'https://wabikes.org/',
    label: 'Washington Bikes: The Political Voice for People Who Bike',
  },
  {
    href: 'https://www.seattlegreenways.org/',
    label: 'Seattle Neighborhood Greenways',
  },
  {
    href: 'https://spokanereimagined.org/',
    label: 'Spokane Reimagined',
  },
  {
    href: 'https://www.safest.org/',
    label: 'Safe Streets Pierce County',
  },
  {
    href: 'https://www.cityofvancouver.us/business/planning-development-and-zoning/transportation-planning/complete-streets/',
    label: 'Vancouver Complete Streets',
  },
]

const MAP_KEY: { bucket: SeverityBucket; label: string }[] = [
  { bucket: 'Death', label: 'Fatal' },
  { bucket: 'Major Injury', label: 'Major Injury' },
  { bucket: 'Minor Injury', label: 'Minor Injury' },
  { bucket: 'None', label: 'No Injury / Unknown' },
]

interface InfoPanelContentProps {
  onSwitchView?: () => void
}

export function InfoPanelContent({ onSwitchView }: InfoPanelContentProps) {
  return (
    <div className="space-y-6">
      <PanelCredit />

      <section>
        <p className="text-sm text-muted-foreground leading-relaxed">
          This map is dedicated to all victims of traffic violence and their loved ones, across
          Washington State and the world. Traffic violence is an epidemic that leaves countless
          lives irreparably damaged or ended far too soon. I hope this can be used as a tool to
          conceptualize and ingrain the true scale of the damage this violence bares on our
          communities. For each dot on this map, let&apos;s fight for safe streets.
        </p>
      </section>

      <section>
        <h3 className="text-sm font-semibold mb-2">The Data</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">The current data range is:</p>
        <p className="text-sm text-muted-foreground leading-relaxed">2015 - Nov 2026</p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Each record represents a reported crash involving at least one &quot;pedacyclist&quot; or
          pedestrian with a known location. Crashes are classified by the most severe injury to any
          person involved. Currently includes data from Washington State. In the case of duplicate
          reports, I used the most vulnerable mode listed on the report(pedestrian &gt; bicycle &gt;
          car). All data is from WSDOT, mirroring the data from the{' '}
          <a
            href="https://remoteapps.wsdot.wa.gov/highwaysafety/collision/data/portal/public/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline inline-flex items-center gap-0.5"
          >
            WSDOT Crash Data Portal
            <span className="sr-only"> (opens in new window)</span>
            <ExternalLink
              className="size-3 flex-shrink-0"
              aria-hidden="true"
              suppressHydrationWarning
            />
          </a>
          , which is compiled from police reports.
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed mt-3">
          Find this project on{' '}
          <a
            href="https://github.com/nickmagruder/crashmap"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline inline-flex items-center gap-0.5"
          >
            GitHub
            <span className="sr-only"> (opens in new window)</span>
            <ExternalLink
              className="size-3 flex-shrink-0"
              aria-hidden="true"
              suppressHydrationWarning
            />
          </a>
          .
        </p>
      </section>

      {onSwitchView && (
        <button
          onClick={onSwitchView}
          className="text-sm text-primary hover:underline flex items-center gap-1"
        >
          <span aria-hidden="true">❤️</span> Support this App
        </button>
      )}

      <section>
        <h3 className="text-sm font-semibold mb-3">Map Key</h3>
        <ul className="space-y-2">
          {MAP_KEY.map(({ bucket, label }) => (
            <li key={bucket} className="flex items-center gap-2.5">
              <SeverityDot bucket={bucket} />
              <span className="text-sm text-muted-foreground">{label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-sm font-semibold mb-2">
          <span aria-hidden="true">📣</span> Get Involved!
        </h3>
        <ul className="space-y-2.5">
          {resources.map(({ href, label }) => (
            <li key={href}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary inline-flex items-center gap-1 hover:underline"
              >
                {label}
                <span className="sr-only"> (opens in new window)</span>
                <ExternalLink
                  className="size-3 flex-shrink-0"
                  aria-hidden="true"
                  suppressHydrationWarning
                />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-sm font-semibold mb-2">Data Disclaimer</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          This data is self-collected from publicly available state transportation department
          records. It may be incomplete, contain errors, or not reflect the most recent crashes. It
          should not be used as the sole basis for safety decisions or policy.
        </p>
      </section>
      <section>
        <p className="text-xs text-muted-foreground/60 mt-0.5">
          Version 0.7.3 &middot; Updated 11/17/2026
        </p>
        <p className="text-xs text-muted-foreground/60 mt-0.5">© Copyright 2026 Nick Magruder</p>
      </section>
    </div>
  )
}
