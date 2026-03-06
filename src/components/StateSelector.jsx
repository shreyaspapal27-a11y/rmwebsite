import React from 'react'

export default function StateSelector({ states, selected, onChange }) {
  return (
    <div className="mt-2">
      <label className="block text-sm font-medium mb-2">Select State</label>
      <select
        value={selected}
        onChange={e => onChange(e.target.value)}
        className="w-full border rounded p-2"
      >
        <option value="">All States</option>
        {states.map(s => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
    </div>
  )
}
