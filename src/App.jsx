import React, { useEffect, useState } from 'react'
import axios from 'axios'
import StateSelector from './components/StateSelector.jsx'
import DistrictSelector from './components/DistrictSelector.jsx'
import MandiSelector from './components/MandiSelector.jsx'
import CommoditySearch from './components/CommoditySearch.jsx'
import PriceTable from './components/PriceTable.jsx'
import ChartView from './components/ChartView.jsx'
import SummaryCards from './components/SummaryCards.jsx'

export default function App() {
  const [states, setStates] = useState([])
  const [state, setState] = useState('')
  const [districts, setDistricts] = useState([])
  const [district, setDistrict] = useState('')
  const [mandis, setMandis] = useState([])
  const [market, setMarket] = useState('')
  const [commodity, setCommodity] = useState('')
  const [commodities, setCommodities] = useState([])
  const [items, setItems] = useState([])
  const [lastUpdated, setLastUpdated] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [aiHistory, setAiHistory] = useState([])
  const [aiForecast, setAiForecast] = useState([])
  const [aiToday, setAiToday] = useState(null)
  const [aiStats, setAiStats] = useState(null)
  const [bestSell, setBestSell] = useState(null)
  const [forecastScope, setForecastScope] = useState(null)
  const [isDark, setIsDark] = useState(false)
  const [isLive, setIsLive] = useState(null)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [forecastDays, setForecastDays] = useState(7)
  const [calcQty, setCalcQty] = useState(10)
  const [calcUnit, setCalcUnit] = useState('quintal')
  const [calcDate, setCalcDate] = useState('')
  const [tab, setTab] = useState('home')
  const [costPerKm, setCostPerKm] = useState(3)
  const [optimizer, setOptimizer] = useState([])

  useEffect(() => {
    axios.get('/api/health').then(r => {
      setIsLive(Boolean(r.data.configured))
    }).catch(() => setIsLive(null))
    axios.get('/api/states').then(r => {
      const st = r.data.states || []
      setStates(st)
      setState(st[0] || '')
      setError(null)
    }).catch((e) => {
      console.error('Frontend error /api/states', e)
      setStates([])
      setState('')
      setError('Failed to load states')
    })
  }, [])

  useEffect(() => {
    const params = { state: state || undefined, district: district || undefined, market: market || undefined }
    axios.get('/api/ai/commodity-prices', { params }).then(r => {
      const items = r.data.items || []
      const names = items.map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean)
      setCommodities(names)
      setCommodity(names[0] || '')
    }).catch((e) => { console.error('Frontend error /api/ai/commodity-prices', e) })
  }, [state, district, market])

  useEffect(() => {
    if (!state) return
    setLoading(true)
    axios.get('/api/districts', { params: { state } }).then(r => {
      const ds = r.data.districts || []
      setDistricts(ds)
      setDistrict(ds[0] || '')
    }).catch((e) => { console.error('Frontend error /api/districts', e); setError('Failed to load districts') }).finally(() => setLoading(false))
  }, [state])

  useEffect(() => {
    if (!state || !district) return
    axios.get('/api/markets', { params: { state, district } }).then(r => {
      const raw = r.data.markets || []
      const names = Array.from(new Set(raw.map(m => (typeof m === 'string' ? m : (m?.name || m?.market || m?.mandi || ''))).filter(Boolean)))
      setMandis(names)
      setMarket(names[0] || '')
    }).catch((e) => { console.error('Frontend error /api/markets', e); setError('Failed to load markets') })
  }, [state, district])

  useEffect(() => {
    if (!(state && district && market && commodity)) {
      setItems([])
      setLastUpdated(null)
      return
    }
    setLoading(true)
    setError(null)
    const params = { state, district, market, commodity, start_date: startDate || undefined, end_date: endDate || undefined }
    axios.get('/api/prices', { params })
      .then(r => {
        setItems(r.data.items || [])
        setLastUpdated(r.data.last_updated || null)
      })
      .catch((e) => { console.error('Frontend error /api/prices', e); setError('Failed to load prices') })
      .finally(() => setLoading(false))
  }, [state, district, market, commodity, startDate, endDate])

  useEffect(() => {
    if (!commodity) return
    const params = { state, district: district || undefined, market: market || undefined, commodity, past: 60, future: forecastDays }
    axios.get('/api/ai/series', { params })
      .then(r => {
        setAiHistory((r.data.history || []).map(x => ({ date: x.date, price: x.modal_price })))
        setAiForecast((r.data.forecast || []).map(x => ({ date: x.date, price: x.modal_price })))
        setAiToday(r.data.today || null)
        setAiStats(r.data.stats || null)
        setBestSell(r.data.best_sell || null)
        setForecastScope(r.data.source_scope || null)
      })
      .catch((e) => { console.error('Frontend error /api/ai/series', e) })
  }, [state, district, market, commodity, forecastDays])

  useEffect(() => {
    const d = (bestSell && bestSell.date) || (aiForecast[0] && aiForecast[0].date) || ''
    setCalcDate(d)
  }, [aiForecast, bestSell])

  useEffect(() => {
    if (!state || !commodity) return
    axios.get('/api/top-markets', { params: { state, commodity } })
      .then(r => {
        const items = r.data.items || []
        const qtyQ = calcUnit === 'kg' ? (calcQty / 100) : calcQty
        const enriched = items.map(it => {
          const distanceKm = it.district === district ? 20 : 200
          const transport = costPerKm * distanceKm * Math.max(0, qtyQ)
          const netPerQ = Math.max(0, it.price - costPerKm * distanceKm)
          const netTotal = Math.max(0, netPerQ * Math.max(0, qtyQ))
          return { ...it, distanceKm, transport, netPerQ, netTotal }
        }).sort((a, b) => b.netTotal - a.netTotal)
        setOptimizer(enriched)
      })
      .catch(() => setOptimizer([]))
  }, [state, district, commodity, calcQty, calcUnit, costPerKm])

  // Compare tab removed

  return (
    <div className={`max-w-6xl mx-auto p-4 min-h-screen ${isDark ? 'dark text-white' : ''}`}>
      <div className={`rounded-xl p-6 mb-4 ${isDark ? 'bg-gradient-to-r from-gray-800 to-gray-700' : 'bg-gradient-to-r from-green-600 to-blue-700'} text-white`}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Indian Agri Market Price Tracker</h1>
            <p className="opacity-90">
              AGMARKNET mandi prices with state → district → market filters
            </p>
          </div>
          <div className="flex gap-2">
            <button
              className={`px-3 py-2 rounded ${isDark ? 'bg-gray-700' : 'bg-white text-gray-800'} border`}
              onClick={() => setIsDark(v => !v)}
            >
              {isDark ? 'Light Theme' : 'Dark Theme'}
            </button>
          </div>
        </div>
        <div className="mt-4">
          <div className="inline-flex bg-white/10 rounded-lg overflow-hidden">
            <button className={`px-4 py-2 ${tab === 'home' ? 'bg-white/20' : ''}`} onClick={() => setTab('home')}>Dashboard</button>
            <button className={`px-4 py-2 ${tab === 'calc' ? 'bg-white/20' : ''}`} onClick={() => setTab('calc')}>Calculator</button>
            <button className={`px-4 py-2 ${tab === 'about' ? 'bg-white/20' : ''}`} onClick={() => setTab('about')}>About Us</button>
          </div>
        </div>
      </div>

      {tab === 'about' ? (
        <div className="card">
          <h2 className="text-xl font-semibold mb-3">About Us</h2>
          <div className="text-sm">
            <div className="mb-2"><span className="font-semibold">Purpose:</span> Predict crop prices and provide smart sell advisory for farmers.</div>
            <div className="mb-2"><span className="font-semibold">Features:</span> State → District → Market filters, today’s prices, historical trend, short-term AI forecast, best sell date, earnings calculator.</div>
            <div className="mb-2"><span className="font-semibold">Tech Stack:</span> React, Vite, Tailwind, Chart.js; Node/Express backend with fallback demo data; optional Python Flask API; SQLite default DB.</div>
            <div className="mb-2"><span className="font-semibold">APIs:</span> /api/states, /api/districts, /api/markets, /api/commodities, /api/prices, /api/ai/series; Flask endpoints for /api/history and /api/predict.</div>
            <div className="mb-2"><span className="font-semibold">How to Run:</span> npm run server and npm start; open http://localhost:5173/.</div>
            <div className="mb-2"><span className="font-semibold">Data Sources:</span> AGMARKNET; deterministic demo generator when keys aren’t configured.</div>
            <div className="mb-2"><span className="font-semibold">Recent Additions:</span> More states, districts, markets; themed background; About Us tab.</div>
          </div>
        </div>
      ) : tab === 'calc' ? (
        <div className="card">
          <h2 className="text-lg font-semibold mb-2">Earnings Calculator</h2>
          <div className="grid md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-2">Crops Name</label>
              <input type="text" value={commodity} readOnly className="w-full border rounded p-2 bg-gray-100" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Quantity</label>
              <input type="number" min="0" step="1" value={calcQty} onChange={e => setCalcQty(Number(e.target.value) || 0)} className="w-full border rounded p-2" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Unit</label>
              <select className="w-full border rounded p-2" value={calcUnit} onChange={e => setCalcUnit(e.target.value)}>
                <option value="quintal">Quintal</option>
                <option value="kg">Kg</option>
              </select>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-2">Forecast Day</label>
              <select className="w-full border rounded p-2" value={calcDate} onChange={e => setCalcDate(e.target.value)}>
                {aiForecast.map(f => (
                  <option key={f.date} value={f.date}>{f.date}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2 flex items-end">
              <div className="text-sm">
                {(() => {
                  const selected = aiForecast.find(f => f.date === calcDate)
                  const priceQ = selected ? selected.price : null
                  const amount = priceQ != null
                    ? (calcUnit === 'kg' ? (priceQ / 100) * calcQty : priceQ * calcQty)
                    : null
                  return (
                    <div>
                      <div className="text-gray-600">Expected amount on selected day</div>
                      <div className="text-2xl font-bold">{amount != null ? `₹${Math.round(amount)}` : '-'}</div>
                      {priceQ != null ? (
                        <div className="text-xs text-gray-500">
                          Using forecast price {Math.round(priceQ)} ₹/quintal{calcUnit === 'kg' ? ` (₹${(priceQ/100).toFixed(2)} per kg)` : ''}
                        </div>
                      ) : null}
                    </div>
                  )
                })()}
              </div>
            </div>
          </div>
          <div className="text-xs text-gray-500">
            Calculator uses the current crop selection and AI forecast. Choose filters on Dashboard to change context.
          </div>
        </div>
      ) : (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <StateSelector states={states} selected={state} onChange={setState} />
          <DistrictSelector districts={districts} selected={district} onChange={setDistrict} />
          <MandiSelector mandis={mandis} selected={market} onChange={setMarket} />
          <CommoditySearch value={commodity} onChange={setCommodity} options={commodities} />
        </div>
        <div className="card">
          <div className="text-sm">
            Data Source: <a className="underline" href="https://data.gov.in/" target="_blank" rel="noreferrer">AGMARKNET, Government of India</a>
          </div>
          <div className="text-xs text-gray-500 mt-2">Select filters to refine the price table</div>
        </div>
      </div>
      )}

      {tab === 'home' ? (
        <div className="mt-4 card">
          <SummaryCards
            todayPrice={aiToday?.modal_price}
            predictedPrice={(aiForecast.find(f => f.date === calcDate)?.price) ?? ((aiForecast[0] && aiForecast[0].price) || null)}
            profit={(() => {
              const sel = aiForecast.find(f => f.date === calcDate) || aiForecast[0]
              return (sel?.price != null && aiToday?.modal_price != null) ? (sel.price - aiToday.modal_price) : null
            })()}
            bestDate={bestSell?.date || null}
            isDark={isDark}
          />
        </div>
      ) : null}

      {tab === 'home' && bestSell ? (
        <div className="mt-4 card text-sm">
          <div><span className="font-semibold">Best day to sell:</span> {bestSell.date}</div>
          <div><span className="font-semibold">Expected price:</span> ₹{(bestSell.price / 100).toFixed(2)} per kg</div>
          <div className="text-xs text-gray-500 mt-1">Based on recent mandi price trend from AGMARKNET data.</div>
        </div>
      ) : null}

      {tab === 'home' ? (
        <div className="mt-4 card">
          <div className="grid md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-2">Forecast Days</label>
              <select className="w-full border rounded p-2" value={forecastDays} onChange={e => setForecastDays(Number(e.target.value))}>
                {[5,6,7,8,9,10].map(n => <option key={n} value={n}>{n} days</option>)}
              </select>
            </div>
          </div>
          <ChartView
            history={aiHistory}
            predicted={aiForecast}
            today={aiToday ? { date: new Date().toISOString().slice(0, 10), price: aiToday.modal_price } : null}
            bestSell={bestSell ? { date: bestSell.date, price: bestSell.price } : null}
            isDark={isDark}
          />
          {forecastScope ? (
            <div className="text-xs text-gray-500 mt-2">
              Forecast scope: {forecastScope.replace(/\+/g, ' → ')}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Compare tab removed */}

      {tab === 'home' ? (
        <div className="mt-4 card">
          <div className="grid md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-2">Start Date</label>
              <input type="date" className="w-full border rounded p-2" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">End Date</label>
              <input type="date" className="w-full border rounded p-2" value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>
            <div className="flex items-end">
              <button className="px-3 py-2 border rounded" onClick={() => { setStartDate(''); setEndDate('') }}>Clear</button>
            </div>
          </div>
          {(state && district && market && commodity) ? (
            <PriceTable title="Price Table" items={items} loading={loading} lastUpdated={lastUpdated} />
          ) : (
            <div className="text-sm text-gray-600">Select State, District, Market, and Crops Name to view data.</div>
          )}
        </div>
      ) : null}

      {tab === 'home' ? (
        <div className="mt-4 card">
          <h2 className="text-lg font-semibold mb-2">Where to Sell (Net Profit)</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="p-2">Market</th>
                  <th className="p-2">District</th>
                  <th className="p-2">Price (₹/quintal)</th>
                  <th className="p-2">Distance (km)</th>
                  <th className="p-2">Net (₹/quintal)</th>
                  <th className="p-2">Net Total</th>
                </tr>
              </thead>
              <tbody>
                {(optimizer || []).map((r, i) => (
                  <tr key={i} className="border-b">
                    <td className="p-2">{r.market}</td>
                    <td className="p-2">{r.district}</td>
                    <td className="p-2">{Math.round(r.price)}</td>
                    <td className="p-2">{r.distanceKm}</td>
                    <td className="p-2">{Math.round(r.netPerQ)}</td>
                    <td className="p-2">₹{Math.round(r.netTotal)}</td>
                  </tr>
                ))}
                {(!optimizer || optimizer.length === 0) && (
                  <tr><td className="p-2 text-gray-500" colSpan={6}>No data</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'home' && aiStats ? (
        <div className="mt-4 card">
          <h2 className="text-lg font-semibold mb-2">Price Trend Summary (last 60 days)</h2>
          <div className="grid md:grid-cols-3 gap-4 text-sm">
            <div>Mean (₹/quintal): <span className="font-semibold">{aiStats.mean != null ? Math.round(aiStats.mean) : '—'}</span></div>
            <div>Median (₹/quintal): <span className="font-semibold">{aiStats.median != null ? Math.round(aiStats.median) : '—'}</span></div>
            <div>Std Dev (₹/quintal): <span className="font-semibold">{aiStats.stddev != null ? Math.round(aiStats.stddev) : '—'}</span></div>
            <div>P5 (₹/quintal): <span className="font-semibold">{aiStats.p5 != null ? Math.round(aiStats.p5) : '—'}</span></div>
            <div>P95 (₹/quintal): <span className="font-semibold">{aiStats.p95 != null ? Math.round(aiStats.p95) : '—'}</span></div>
            <div>Volatility (σ/μ): <span className="font-semibold">{aiStats.volatility != null ? aiStats.volatility.toFixed(3) : '—'}</span></div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
