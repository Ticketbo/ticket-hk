'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HK_CONCERT_VENUES } from '@/lib/shop'

const CUSTOM_VALUE = '__custom__'

const selectClass =
  'h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

export function VenueSelect({
  id,
  name = 'venue',
  defaultValue = '',
  required = false,
  label = '場地',
  onValueChange,
}: {
  id: string
  name?: string
  defaultValue?: string
  required?: boolean
  label?: string
  onValueChange?: (venue: string) => void
}) {
  const isPreset = (HK_CONCERT_VENUES as readonly string[]).includes(defaultValue)
  const [selected, setSelected] = useState<string>(() => {
    if (!defaultValue) return ''
    return isPreset ? defaultValue : CUSTOM_VALUE
  })
  const [customVenue, setCustomVenue] = useState<string>(() => (isPreset ? '' : defaultValue))

  const finalValue = selected === CUSTOM_VALUE ? customVenue : selected

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <input type="hidden" name={name} value={finalValue} />
      <select
        id={id}
        value={selected}
        required={required}
        onChange={(e) => {
          const val = e.target.value
          setSelected(val)
          if (val !== CUSTOM_VALUE) {
            setCustomVenue('')
            onValueChange?.(val)
          } else {
            onValueChange?.(customVenue)
          }
        }}
        className={selectClass}
      >
        <option value="">請揀選香港演出場地…</option>
        {HK_CONCERT_VENUES.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
        <option value={CUSTOM_VALUE}>其他場地（自行輸入）</option>
      </select>

      {selected === CUSTOM_VALUE && (
        <Input
          id={`${id}-custom`}
          value={customVenue}
          onChange={(e) => {
            setCustomVenue(e.target.value)
            onValueChange?.(e.target.value)
          }}
          required={required}
          maxLength={200}
          placeholder="請自行輸入場地名稱（例如：澳門銀河綜藝館 / 香港文化中心）"
          className="h-11 bg-background"
        />
      )}
    </div>
  )
}
