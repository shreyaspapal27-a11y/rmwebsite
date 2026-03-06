import React from 'react'

export default function Recommendation({ recommendation }) {
  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">Advisory</h2>
      <p className="text-gray-700">
        {recommendation || 'No recommendation available'}
      </p>
    </div>
  )
}
