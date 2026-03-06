import React, { useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend
} from 'chart.js'

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend)

export default function ChartView({ history, predicted, today, bestSell, isDark = false }) {
  const labels = useMemo(() => {
    const h = history.map(x => x.date)
    const p = predicted.map(x => x.date)
    const t = today?.date ? [today.date] : []
    const b = bestSell?.date ? [bestSell.date] : []
    return Array.from(new Set([...h, ...p, ...t, ...b]))
  }, [history, predicted, today, bestSell])

  const histPrices = useMemo(() => {
    const m = new Map(history.map(x => [x.date, x.price]))
    return labels.map(l => m.get(l) ?? null)
  }, [history, labels])

  const predPrices = useMemo(() => {
    const m = new Map(predicted.map(x => [x.date, x.price]))
    return labels.map(l => m.get(l) ?? null)
  }, [predicted, labels])

  const todayPrices = useMemo(() => {
    const t = today?.price ?? null
    return labels.map(l => (today?.date === l ? t : null))
  }, [today, labels])

  const bestSellPrices = useMemo(() => {
    const p = bestSell?.price ?? null
    return labels.map(l => (bestSell?.date === l ? p : null))
  }, [bestSell, labels])

  const data = {
    labels,
    datasets: [
      {
        label: 'Historical',
        data: histPrices,
        borderColor: isDark ? '#60a5fa' : '#1d4ed8',
        backgroundColor: isDark ? 'rgba(96,165,250,0.1)' : 'rgba(29,78,216,0.1)',
        tension: 0.2
      },
      {
        label: 'Predicted',
        data: predPrices,
        borderColor: isDark ? '#34d399' : '#16a34a',
        backgroundColor: isDark ? 'rgba(52,211,153,0.1)' : 'rgba(22,163,74,0.1)',
        tension: 0.2
      },
      {
        label: 'Today',
        data: todayPrices,
        borderColor: isDark ? '#f59e0b' : '#f59e0b',
        backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : 'rgba(245,158,11,0.15)',
        pointRadius: 5,
        showLine: false
      },
      {
        label: 'Best Sell Day',
        data: bestSellPrices,
        borderColor: isDark ? '#fb923c' : '#f97316',
        backgroundColor: isDark ? 'rgba(251,146,60,0.2)' : 'rgba(249,115,22,0.2)',
        pointRadius: 7,
        pointBorderWidth: 2,
        showLine: false
      }
    ]
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { color: isDark ? '#e5e7eb' : '#374151' } },
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      x: {
        title: { display: true, text: 'Date', color: isDark ? '#e5e7eb' : '#374151' },
        ticks: { color: isDark ? '#e5e7eb' : '#374151' },
        grid: { color: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }
      },
      y: {
        title: { display: true, text: 'Price (₹/quintal)', color: isDark ? '#e5e7eb' : '#374151' },
        ticks: { color: isDark ? '#e5e7eb' : '#374151' },
        grid: { color: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }
      }
    }
  }

  return (
    <div style={{ height: 320 }}>
      <h2 className="text-lg font-semibold mb-2">Historical vs Predicted</h2>
      {(history.length === 0 && predicted.length === 0)
        ? <div className="text-gray-500">No chart data available</div>
        : <Line data={data} options={options} />}
    </div>
  )
}
