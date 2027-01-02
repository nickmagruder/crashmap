'use client'

import { Field } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'
import { useFilterContext, type ModeFilter as Mode } from '@/context/FilterContext'

// The empty string stands for "all", which the filter state holds as null.
export function ModeFilter() {
  const { filterState, dispatch } = useFilterContext()

  return (
    <Field label="Mode">
      <NativeSelect
        value={filterState.mode ?? ''}
        onChange={(event) =>
          dispatch({ type: 'SET_MODE', payload: (event.target.value || null) as Mode })
        }
      >
        <option value="">All</option>
        <option value="Bicyclist">Bicyclist</option>
        <option value="Pedestrian">Pedestrian</option>
      </NativeSelect>
    </Field>
  )
}
