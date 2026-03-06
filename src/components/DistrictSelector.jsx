import React from 'react'

export default function DistrictSelector({ districts, selected, onChange }) {
  return (
    <div className="mt-2">
      <label className="block text-sm font-medium mb-2">Select District</label>
      <select
        value={selected}
        onChange={e => onChange(e.target.value)}
        className="w-full border rounded p-2"
      >
        <option value="">All Districts</option>
        {districts.map(d => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
    </div>
  )
}
