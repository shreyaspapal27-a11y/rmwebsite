import React from 'react'

function Card({ title, value, sub, isDark = false }) {
  return (
    <div className={`${isDark ? 'bg-gray-800 border-gray-700 text-gray-100' : 'bg-white border-gray-100'} rounded-xl p-4 shadow border`}>
      <div className={`${isDark ? 'text-gray-300' : 'text-gray-600'} text-sm`}>{title}</div>
      <div className="text-2xl font-bold">{value ?? '-'}</div>
      {sub ? <div className={`${isDark ? 'text-gray-400' : 'text-gray-500'} text-xs`}>{sub}</div> : null}
    </div>
  )
}

export default function SummaryCards({ todayPrice, predictedPrice, profit, bestDate, isDark = false }) {
  return (
    <div className="grid md:grid-cols-4 gap-4">
      <Card title="Today Price (₹/quintal)" value={todayPrice != null ? Math.round(todayPrice) : '-'} isDark={isDark} />
      <Card title="Predicted Price (₹/quintal)" value={predictedPrice != null ? Math.round(predictedPrice) : '-'} isDark={isDark} />
      <Card title="Profit vs Today (₹)" value={profit != null ? Math.round(profit) : '-'} isDark={isDark} />
      <Card title="Best Sell Day" value={bestDate || '-'} sub="Based on recent mandi price trend" isDark={isDark} />
    </div>
  )
}
