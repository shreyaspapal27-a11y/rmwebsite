import React from 'react'

export default function MandiSelector({ mandis, selected, onChange }) {
  return (
    <div className="mt-2">
      <label className="block text-sm font-medium mb-2">Select Market (Mandi)</label>
      <select
        value={selected}
        onChange={e => onChange(e.target.value)}
        className="w-full border rounded p-2"
      >
        <option value="">All Markets</option>
        {mandis.map(m => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>
    </div>
  )
}
