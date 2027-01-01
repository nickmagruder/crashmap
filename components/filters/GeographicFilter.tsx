'use client'

import { useId } from 'react'
import { useQuery } from '@apollo/client/react'
import { Loader2 } from 'lucide-react'
import { Field } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { useFilterContext } from '@/context/FilterContext'
import {
  GET_COUNTIES,
  GET_CITIES,
  type GetCountiesQuery,
  type GetCitiesQuery,
} from '@/lib/graphql/queries'

// Washington is the only state in the dataset — hardcode it for all county/city queries.
const WASHINGTON = 'Washington'

interface LocationSelectProps {
  label: string
  allLabel: string
  value: string | null
  options: string[]
  loading: boolean
  disabled: boolean
  onChange: (value: string | null) => void
}

// The empty string stands for "all", which the filter state holds as null.
function LocationSelect({
  label,
  allLabel,
  value,
  options,
  loading,
  disabled,
  onChange,
}: LocationSelectProps) {
  return (
    <Field label={label}>
      <NativeSelect
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
        disabled={disabled || options.length === 0}
      >
        {loading ? (
          <option value={value ?? ''} disabled>
            Loading…
          </option>
        ) : (
          <>
            <option value="">{allLabel}</option>
            {/* A link can name a value that isn't listed. Without its own option the select
                would read "All" while that value still filters the map. */}
            {value && !options.includes(value) && <option value={value}>{value}</option>}
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </>
        )}
      </NativeSelect>
    </Field>
  )
}

export function GeographicFilter() {
  const { filterState, dispatch } = useFilterContext()
  const locationLabelId = useId()
  const controlsLabelId = useId()

  // Always load all counties for Washington (no state selector in UI).
  const { data: countiesData, loading: countiesLoading } = useQuery<GetCountiesQuery>(
    GET_COUNTIES,
    { variables: { state: WASHINGTON } }
  )

  // Always load all cities for Washington — decoupled from county selection.
  const { data: citiesData, loading: citiesLoading } = useQuery<GetCitiesQuery>(GET_CITIES, {
    variables: { state: WASHINGTON },
  })

  const counties = countiesData?.filterOptions?.counties ?? []
  const cities = citiesData?.filterOptions?.cities ?? []

  const isDisabled = filterState.updateWithMovement
  // Map Controls wait until at least one of the two lists has arrived or failed.
  const isFirstLoad = countiesLoading && citiesLoading && !countiesData && !citiesData

  function handleCountyChange(value: string | null) {
    dispatch({ type: 'SET_COUNTY', payload: value })
  }

  function handleCityChange(value: string | null) {
    dispatch({ type: 'SET_CITY', payload: value })
  }

  function handleMovementToggle(checked: boolean) {
    dispatch({ type: 'SET_UPDATE_WITH_MOVEMENT', payload: checked })
  }

  function handleSatelliteToggle(checked: boolean) {
    dispatch({ type: 'SET_SATELLITE', payload: checked })
  }

  function handleAccessibleColorsToggle(checked: boolean) {
    dispatch({ type: 'SET_ACCESSIBLE_COLORS', payload: checked })
  }

  return (
    <div className="space-y-4">
      {/* Location selectors */}
      <div
        className="space-y-2"
        role="group"
        aria-labelledby={locationLabelId}
        aria-busy={countiesLoading || citiesLoading}
      >
        <div className="flex items-center gap-1.5">
          <p id={locationLabelId} className="text-sm font-medium">
            Location
          </p>
          {(countiesLoading || citiesLoading) && (
            <Loader2
              className="size-3 motion-safe:animate-spin text-muted-foreground"
              aria-hidden="true"
              suppressHydrationWarning
            />
          )}
        </div>

        <LocationSelect
          label="County"
          allLabel="All counties"
          value={filterState.county}
          options={counties}
          loading={countiesLoading && !countiesData}
          disabled={isDisabled}
          onChange={handleCountyChange}
        />
        <LocationSelect
          label="City"
          allLabel="All cities"
          value={filterState.city}
          options={cities}
          loading={citiesLoading && !citiesData}
          disabled={isDisabled}
          onChange={handleCityChange}
        />
      </div>

      {/* Map Controls */}
      {!isFirstLoad && (
        <div className="space-y-2" role="group" aria-labelledby={controlsLabelId}>
          <p id={controlsLabelId} className="text-sm font-medium">
            Map Controls
          </p>
          <div className="flex items-center gap-2">
            <Switch
              id="update-with-movement"
              checked={filterState.updateWithMovement}
              onCheckedChange={handleMovementToggle}
            />
            <Label htmlFor="update-with-movement" className="text-sm cursor-pointer">
              Update search as map moves
            </Label>
          </div>
          {filterState.updateWithMovement && (
            <p className="text-xs text-muted-foreground">
              Showing crashes within the current viewport. Pan or zoom to update results.
            </p>
          )}
          <div className="flex items-center gap-2">
            <Switch
              id="satellite-view"
              checked={filterState.satellite}
              onCheckedChange={handleSatelliteToggle}
            />
            <Label htmlFor="satellite-view" className="text-sm cursor-pointer">
              Satellite view
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="accessible-colors"
              checked={filterState.accessibleColors}
              onCheckedChange={handleAccessibleColorsToggle}
            />
            <Label htmlFor="accessible-colors" className="text-sm cursor-pointer">
              Accessible colors
            </Label>
          </div>
        </div>
      )}
    </div>
  )
}
