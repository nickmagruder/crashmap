'use client'

import { useId, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import {
  useFilterContext,
  PRESET_LABELS,
  type DateFilter as DateChoice,
  type DatePreset,
  type FilterState,
  presetToDateRange,
} from '@/context/FilterContext'
import { checkRange } from '@/lib/dateRange'

/** The two input values for the date now in use. */
function inputsFor(date: DateChoice, bounds: FilterState['dataBounds']) {
  if (date.type === 'range') return { start: date.startDate, end: date.endDate }
  if (date.type === 'year') return { start: `${date.year}-01-01`, end: `${date.year}-12-31` }
  if (date.type === 'preset' && bounds) {
    const { startDate, endDate } = presetToDateRange(date.preset, bounds)
    return { start: startDate, end: endDate }
  }
  return { start: '', end: '' }
}

export function DateFilter() {
  const { filterState, dispatch } = useFilterContext()
  const labelId = useId()
  // Custom chosen in the select, before a date is changed. The filter keeps its old date.
  const [choosingCustom, setChoosingCustom] = useState(false)
  // What's been typed but not applied.
  const [draft, setDraft] = useState<{ start: string; end: string } | null>(null)
  const [error, setError] = useState<string>()

  const { dateFilter, dataBounds } = filterState
  // A range, and the single year an old link can carry, both read as Custom.
  const selectValue =
    choosingCustom || dateFilter.type === 'range' || dateFilter.type === 'year'
      ? 'custom'
      : dateFilter.type === 'preset'
        ? dateFilter.preset
        : 'none'

  const inUse = inputsFor(dateFilter, dataBounds)
  const shown = draft ?? inUse
  const startIsOutside =
    !!dataBounds && (shown.start < dataBounds.minDate || shown.start > dataBounds.maxDate)

  function discardDraft() {
    setDraft(null)
    setError(undefined)
  }

  function apply() {
    if (!draft) return
    if (draft.start === inUse.start && draft.end === inUse.end) return discardDraft()
    const result = checkRange(draft.start, draft.end, dataBounds)
    if (result === 'incomplete') return setError(undefined)
    if ('error' in result) return setError(result.error)
    dispatch({ type: 'SET_DATE_RANGE', payload: result })
    discardDraft()
  }

  function handleDateChange(value: string) {
    discardDraft()
    setChoosingCustom(value === 'custom')
    if (value === 'custom') return
    if (value === 'none') dispatch({ type: 'CLEAR_DATE' })
    else dispatch({ type: 'SET_DATE_PRESET', payload: value as DatePreset })
  }

  // Leaving the pair applies it; moving from one input to the other doesn't.
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) apply()
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter') apply()
  }

  function dateInput(key: 'start' | 'end', label: string, fieldError: string | undefined) {
    return (
      <Field label={label} error={fieldError}>
        <Input
          type="date"
          value={shown[key]}
          min={dataBounds?.minDate}
          max={dataBounds?.maxDate}
          onChange={(event) => {
            setDraft({ ...shown, [key]: event.target.value })
            // Which field an error sits under depends on the values it was raised for.
            setError(undefined)
          }}
        />
      </Field>
    )
  }

  return (
    <div className="space-y-2" role="group" aria-labelledby={labelId}>
      <p id={labelId} className="text-sm font-medium">
        Date
      </p>

      <Field label="Dates">
        <NativeSelect
          value={selectValue}
          onChange={(event) => handleDateChange(event.target.value)}
        >
          <option value="none">Choose dates</option>
          {Object.entries(PRESET_LABELS).map(([preset, label]) => (
            <option key={preset} value={preset}>
              {label}
            </option>
          ))}
          <option value="custom">Custom</option>
        </NativeSelect>
      </Field>

      {selectValue === 'custom' && (
        <div className="space-y-2" onBlur={handleBlur} onKeyDown={handleKeyDown}>
          {dateInput('start', 'Start date', startIsOutside ? error : undefined)}
          {dateInput('end', 'End date', startIsOutside ? undefined : error)}
        </div>
      )}
    </div>
  )
}
