'use client'

import { useId } from 'react'
import { SeverityDot } from '@/components/map/SeverityDot'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useFilterContext, type SeverityBucket } from '@/context/FilterContext'

const BUCKETS: SeverityBucket[] = ['Death', 'Major Injury', 'Minor Injury']

interface SeverityCheckboxProps {
  bucket: SeverityBucket
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

// The label fills the rest of the row, so the whole 44px row toggles the box.
function SeverityCheckbox({ bucket, label, checked, onChange }: SeverityCheckboxProps) {
  // The filter bar and the filter sheet both render these, so the ids can't be fixed.
  const id = useId()

  return (
    <div className="flex items-center">
      {/* The 20px box sits in a 44px square: pull the square left to line the box up. */}
      <Checkbox
        id={id}
        className="-ml-3"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <Label
        htmlFor={id}
        className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 text-sm font-normal"
      >
        <SeverityDot bucket={bucket} />
        {label}
      </Label>
    </div>
  )
}

export function SeverityFilter() {
  const { filterState, dispatch } = useFilterContext()

  function toggleBucket(bucket: SeverityBucket, checked: boolean) {
    const next = checked
      ? [...filterState.severity, bucket]
      : filterState.severity.filter((s) => s !== bucket)
    dispatch({ type: 'SET_SEVERITY', payload: next })
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium">Severity</legend>
      {BUCKETS.map((bucket) => (
        <SeverityCheckbox
          key={bucket}
          bucket={bucket}
          label={bucket}
          checked={filterState.severity.includes(bucket)}
          onChange={(checked) => toggleBucket(bucket, checked)}
        />
      ))}

      {/* No Injury opt-in — separate from default severity filter */}
      <div className="border-t">
        <SeverityCheckbox
          bucket="None"
          label="No Injury / Unknown"
          checked={filterState.includeNoInjury}
          onChange={() => dispatch({ type: 'TOGGLE_NO_INJURY' })}
        />
      </div>
    </fieldset>
  )
}
