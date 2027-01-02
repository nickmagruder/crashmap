'use client'

import { useId, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { format, parseISO, isBefore, isAfter } from 'date-fns'
import type { DateRange } from '@daypicker/react'
import { CalendarIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  useFilterContext,
  PRESET_LABELS,
  type DatePreset,
  presetToDateRange,
} from '@/context/FilterContext'

const Calendar = dynamic(() => import('@/components/ui/calendar').then((m) => m.Calendar), {
  ssr: false,
})

const DATE_DISPLAY_FORMAT = 'MM/dd/yyyy'

export function DateFilter() {
  const { filterState, dispatch } = useFilterContext()
  const labelId = useId()
  const popoverRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  // Custom chosen in the select, before any range is picked. The filter keeps its old date.
  const [choosingCustom, setChoosingCustom] = useState(false)
  const [pendingRange, setPendingRange] = useState<DateRange | undefined>()
  const [month, setMonth] = useState<Date>(() => new Date())

  const selectedPreset =
    filterState.dateFilter.type === 'preset' ? filterState.dateFilter.preset : null
  const selectedRange = filterState.dateFilter.type === 'range' ? filterState.dateFilter : null
  const dataBounds = filterState.dataBounds
  const dateType = filterState.dateFilter.type
  // A range, and the single year an old link can carry, both read as Custom.
  const selectValue =
    choosingCustom || dateType === 'range' || dateType === 'year'
      ? 'custom'
      : (selectedPreset ?? 'none')

  const activePresetRange =
    selectedPreset && dataBounds ? presetToDateRange(selectedPreset, dataBounds) : null

  const calendarSelected: DateRange | undefined =
    pendingRange ??
    (activePresetRange
      ? { from: parseISO(activePresetRange.startDate), to: parseISO(activePresetRange.endDate) }
      : selectedRange
        ? { from: parseISO(selectedRange.startDate), to: parseISO(selectedRange.endDate) }
        : undefined)

  const rangeLabel = activePresetRange
    ? `${format(parseISO(activePresetRange.startDate), DATE_DISPLAY_FORMAT)} – ${format(parseISO(activePresetRange.endDate), DATE_DISPLAY_FORMAT)}`
    : selectedRange
      ? `${format(parseISO(selectedRange.startDate), DATE_DISPLAY_FORMAT)} – ${format(parseISO(selectedRange.endDate), DATE_DISPLAY_FORMAT)}`
      : 'Custom range…'

  const canClear = !!(selectedRange || selectedPreset || pendingRange?.from)

  function validateRange(from: Date, to: Date): string | null {
    if (isBefore(to, from)) return 'Start date must be before end date'
    if (dataBounds) {
      const min = parseISO(dataBounds.minDate)
      const max = parseISO(dataBounds.maxDate)
      if (isBefore(from, min))
        return `Data starts ${format(min, DATE_DISPLAY_FORMAT)} — no earlier records available`
      if (isAfter(to, max))
        return `Data ends ${format(max, DATE_DISPLAY_FORMAT)} — no later records available`
    }
    return null
  }

  function doCommit(from: Date, to: Date): boolean {
    const error = validateRange(from, to)
    if (error) {
      toast.error(error)
      return false
    }
    dispatch({
      type: 'SET_DATE_RANGE',
      payload: {
        startDate: format(from, 'yyyy-MM-dd'),
        endDate: format(to, 'yyyy-MM-dd'),
      },
    })
    return true
  }

  function handleDateChange(value: string) {
    setChoosingCustom(value === 'custom')
    if (value === 'custom') return
    setPendingRange(undefined)
    if (value === 'none') dispatch({ type: 'CLEAR_DATE' })
    else dispatch({ type: 'SET_DATE_PRESET', payload: value as DatePreset })
  }

  function handleRangeSelect(range: DateRange | undefined) {
    // DayPicker (v9 and v10) sets from === to on the first click; treat that as start-only
    if (range?.from && range?.to && range.from.getTime() === range.to.getTime()) {
      setPendingRange({ from: range.from, to: undefined })
      return
    }
    setPendingRange(range)
    if (range?.from && range?.to) {
      const committed = doCommit(range.from, range.to)
      if (committed) {
        setPendingRange(undefined)
        setChoosingCustom(false)
        setOpen(false)
      }
    }
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      if (activePresetRange) {
        setMonth(parseISO(activePresetRange.startDate))
      } else if (selectedRange) {
        setMonth(parseISO(selectedRange.startDate))
      }
    }
    if (!next) setPendingRange(undefined)
    setOpen(next)
  }

  function handleMonthChange(newMonth: Date) {
    setMonth(newMonth)
  }

  function handleClear() {
    dispatch({ type: 'CLEAR_DATE' })
    setPendingRange(undefined)
    // Stays on Custom, so the calendar button is still there.
    setChoosingCustom(true)
    // The Clear button is about to disappear, so keep focus in the popover.
    popoverRef.current?.focus()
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
        <Popover open={open} onOpenChange={handleOpenChange}>
          <PopoverTrigger asChild>
            <Button
              variant={selectedRange ? 'default' : 'outline'}
              size="sm"
              className="w-full justify-start gap-2"
            >
              <CalendarIcon className="size-3.5 shrink-0" suppressHydrationWarning />
              {(activePresetRange || selectedRange) && (
                <span className="sr-only">Date range: </span>
              )}
              {rangeLabel}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            ref={popoverRef}
            aria-label="Choose a date range"
            className="w-auto p-0"
            align="start"
          >
            {open && (
              <Calendar
                mode="range"
                autoFocus
                selected={calendarSelected}
                onSelect={handleRangeSelect}
                captionLayout="dropdown"
                month={month}
                onMonthChange={handleMonthChange}
                startMonth={dataBounds ? parseISO(dataBounds.minDate) : undefined}
                endMonth={dataBounds ? parseISO(dataBounds.maxDate) : undefined}
              />
            )}
            {canClear && (
              <div className="border-t px-3 py-2">
                <Button variant="ghost" size="sm" className="w-full" onClick={handleClear}>
                  Clear
                </Button>
              </div>
            )}
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
