'use client'

import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useFilterContext } from '@/context/FilterContext'

interface MapOptionProps {
  label: string
  checked: boolean
  hint?: string
  onCheckedChange: (checked: boolean) => void
}

// The label fills the rest of the row, so the whole 44px row toggles the switch.
function MapOption({ label, checked, hint, onCheckedChange }: MapOptionProps) {
  // The filter bar and the filter sheet both render these, so the ids can't be fixed.
  const id = useId()
  const hintId = `${id}-hint`

  return (
    <div>
      <div className="flex items-center">
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-describedby={hint ? hintId : undefined}
        />
        <Label
          htmlFor={id}
          className="flex min-h-11 flex-1 cursor-pointer items-center pl-2 text-sm"
        >
          {label}
        </Label>
      </div>
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

// `inline` puts the switches side by side, for the filter bar.
export function MapOptions({ inline = false }: { inline?: boolean }) {
  const { filterState, dispatch } = useFilterContext()

  return (
    <fieldset>
      <legend className="text-sm font-medium">Map options</legend>
      <div className={inline ? 'flex flex-wrap items-start gap-x-4 [&>div]:max-w-64' : undefined}>
        <MapOption
          label="Update search as map moves"
          checked={filterState.updateWithMovement}
          hint={
            filterState.updateWithMovement
              ? 'Showing crashes within the current viewport. Pan or zoom to update results.'
              : undefined
          }
          onCheckedChange={(checked) =>
            dispatch({ type: 'SET_UPDATE_WITH_MOVEMENT', payload: checked })
          }
        />
        <MapOption
          label="Satellite view"
          checked={filterState.satellite}
          onCheckedChange={(checked) => dispatch({ type: 'SET_SATELLITE', payload: checked })}
        />
        <MapOption
          label="Accessible colors"
          checked={filterState.accessibleColors}
          onCheckedChange={(checked) =>
            dispatch({ type: 'SET_ACCESSIBLE_COLORS', payload: checked })
          }
        />
      </div>
    </fieldset>
  )
}
