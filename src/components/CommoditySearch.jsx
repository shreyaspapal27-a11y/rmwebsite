import React from 'react'

export default function CommoditySearch({ value, onChange, options = [] }) {
  const normalized = options.map((option, index) => {
    if (typeof option === 'string') {
      const text = option.trim()
      return text ? { key: text, value: text, label: text } : null
    }
    if (option && typeof option === 'object') {
      const label = (option.name || option.commodity || option.label || '').toString().trim()
      const value = (option.value || label || '').toString().trim()
      const key = (option.id || value || `${index}`).toString()
      return label ? { key, value, label } : null
    }
    return null
  }).filter(Boolean)
  const uniqueOptions = Array.from(new Map(normalized.map(item => [item.value, item])).values())

  return (
    <div className="mt-2">
      <label className="block text-sm font-medium mb-2">Crops Name</label>
      {uniqueOptions.length > 0 ? (
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          className="w-full border rounded p-2"
        >
          <option value="">All Crops</option>
          {uniqueOptions.map(option => (
            <option key={option.key} value={option.value}>{option.label}</option>
          ))}
        </select>
      ) : (
        <input
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="Search crop name (e.g., Wheat, Onion)..."
          className="w-full border rounded p-2"
        />
      )}
    </div>
  )
}
