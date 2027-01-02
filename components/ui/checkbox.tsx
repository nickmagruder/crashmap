'use client'

// Adapted from shadcn/ui (https://github.com/shadcn-ui/ui), MIT License:
//
// Copyright (c) 2023 shadcn
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

import {
  type ChangeEvent,
  type ComponentProps,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
} from 'react'
import { cn } from '@/lib/utils'

/**
 * A real checkbox, transparent and filling a 44px square, over the 20px box
 * that shows its state. `className` goes on the square, all else on the input.
 */
function Checkbox({
  className,
  indeterminate = false,
  onChange,
  ref,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { indeterminate?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement, [])

  // HTML has no attribute for it, and a press clears it: set it on every render,
  // and render after every press.
  const [, renderAgain] = useReducer((presses: number) => presses + 1, 0)
  useLayoutEffect(() => {
    ;(inputRef.current as HTMLInputElement).indeterminate = indeterminate
  })

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event)
    renderAgain()
  }

  return (
    <span
      data-slot="checkbox"
      className={cn(
        'group/checkbox relative inline-flex size-11 shrink-0 items-center justify-center',
        className
      )}
    >
      <input
        data-slot="checkbox-input"
        {...props}
        ref={inputRef}
        type="checkbox"
        onChange={onChange || indeterminate ? handleChange : undefined}
        className="peer absolute inset-0 size-full opacity-0 outline-none disabled:cursor-not-allowed"
      />
      <span
        data-slot="checkbox-box"
        aria-hidden="true"
        className="pointer-events-none inline-flex size-5 items-center justify-center rounded-sm border border-input bg-card outline-offset-2 outline-ring transition-colors duration-fast ease-out peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-indeterminate:border-primary peer-indeterminate:bg-primary peer-indeterminate:text-primary-foreground peer-focus-visible:outline-2 peer-disabled:opacity-50 peer-aria-invalid:border-destructive"
      >
        <svg viewBox="0 0 16 16" className="size-4 fill-none stroke-current stroke-2">
          <path
            data-mark="tick"
            className="hidden group-has-checked/checkbox:block group-has-indeterminate/checkbox:hidden"
            d="M3 8.5l3.5 3.5L13 4.5"
          />
          <path
            data-mark="dash"
            className="hidden group-has-indeterminate/checkbox:block"
            d="M3 8h10"
          />
        </svg>
      </span>
    </span>
  )
}

export { Checkbox }
