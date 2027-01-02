import { format, parseISO } from 'date-fns'

type Range = { startDate: string; endDate: string }

// A date input reports `0002-01-01` while its year is still being typed.
const isFinished = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1900'

const show = (value: string) => format(parseISO(value), 'MM/dd/yyyy')

/** Checks the values of two date inputs (`yyyy-MM-dd`, or `''`) against the dates there is data for. */
export function checkRange(
  start: string,
  end: string,
  bounds: { minDate: string; maxDate: string } | null
): 'incomplete' | { error: string } | Range {
  if (!isFinished(start) || !isFinished(end)) return 'incomplete'
  if (start > end) return { error: 'Start date must be on or before the end date.' }
  if (bounds && (start < bounds.minDate || end > bounds.maxDate)) {
    return {
      error: `Dates must be between ${show(bounds.minDate)} and ${show(bounds.maxDate)}.`,
    }
  }
  return { startDate: start, endDate: end }
}
