import React from 'react'

export default function CropSelector({ crops, selected, onChange }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-2">Select Crop</label>
      <select
        value={selected}
        onChange={e => onChange(e.target.value)}
        className="w-full border rounded p-2"
      >
        {crops.map(c => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
    </div>
  )
}
