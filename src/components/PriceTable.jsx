import React from 'react'

export default function PriceTable({ items, loading, title = 'Latest Prices', lastUpdated }) {
  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">{title}</h2>
      {lastUpdated ? <div className="text-xs text-gray-500 mb-2">Last updated: {lastUpdated}</div> : null}
      {loading ? (
        <div className="text-gray-500">Loading...</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left border-b">
                <th className="p-2">Crop Name</th>
                <th className="p-2">Variety</th>
                <th className="p-2">Arrivals (Tonnes)</th>
                <th className="p-2">Min (₹/quintal)</th>
                <th className="p-2">Max (₹/quintal)</th>
                <th className="p-2">Modal (₹/quintal)</th>
                <th className="p-2">Date</th>
                <th className="p-2">Market</th>
                <th className="p-2">District</th>
                <th className="p-2">State</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r, i) => (
                <tr key={i} className="border-b hover:bg-gray-50">
                  <td className="p-2">{r.commodity}</td>
                  <td className="p-2">{r.variety || '-'}</td>
                  <td className="p-2">{r.arrival != null ? r.arrival : '-'}</td>
                  <td className="p-2">{r.min_price != null ? Math.round(r.min_price) : '-'}</td>
                  <td className="p-2">{r.max_price != null ? Math.round(r.max_price) : '-'}</td>
                  <td className="p-2">{r.modal_price != null ? Math.round(r.modal_price) : '-'}</td>
                  <td className="p-2">{r.date}</td>
                  <td className="p-2">{r.market}</td>
                  <td className="p-2">{r.district || '-'}</td>
                  <td className="p-2">{r.state}</td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td className="p-2 text-gray-500" colSpan={10}>No data available</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
