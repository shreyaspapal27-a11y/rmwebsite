import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config()
dotenv.config({ path: path.resolve(__dirname, '.env') })
import express from 'express'
import cors from 'cors'
import { fetchStates, fetchDistricts, fetchMarkets, searchCommodities, fetchPrices, estimateCommodityPrice, buildAiSeries } from './sources/agmarknet.js'

const app = express()
app.use(cors())
app.use(express.json())

const PORT = process.env.PORT || 4000
const IS_CONFIGURED = Boolean(process.env.AGMARKNET_RESOURCE_ID && process.env.AGMARKNET_API_KEY)

const FALLBACK_STATES = [
  'Maharashtra','Karnataka','Gujarat','Rajasthan','Madhya Pradesh','Uttar Pradesh','Telangana','Tamil Nadu',
  'West Bengal','Bihar','Haryana','Punjab','Kerala','Andhra Pradesh','Odisha','Assam'
]
const FALLBACK_DISTRICTS = {
  Maharashtra: ['Mumbai','Nashik','Pune','Nagpur'],
  Karnataka: ['Bengaluru','Mysuru'],
  Gujarat: ['Ahmedabad','Rajkot'],
  Rajasthan: ['Jaipur','Kota'],
  'Madhya Pradesh': ['Indore','Bhopal'],
  'Uttar Pradesh': ['Lucknow','Kanpur'],
  Telangana: ['Hyderabad','Warangal'],
  'Tamil Nadu': ['Chennai','Coimbatore'],
  'West Bengal': ['Kolkata','Howrah'],
  Bihar: ['Patna','Gaya'],
  Haryana: ['Gurugram','Hisar'],
  Punjab: ['Ludhiana','Amritsar'],
  Kerala: ['Ernakulam','Kozhikode'],
  'Andhra Pradesh': ['Vijayawada','Visakhapatnam'],
  Odisha: ['Bhubaneswar','Cuttack'],
  Assam: ['Guwahati','Dibrugarh'],
}
const FALLBACK_MARKETS = {
  Maharashtra: { Mumbai: ['Vashi APMC'], Nashik: ['Lasalgaon'], Pune: ['Market Yard'], Nagpur: ['Nagpur APMC'] },
  Karnataka: { Bengaluru: ['KR Market','Yeshwanthpur'], Mysuru: ['Mandimohalla'] },
  Gujarat: { Ahmedabad: ['Ahmedabad APMC'], Rajkot: ['Rajkot APMC'] },
  Rajasthan: { Jaipur: ['Sikar Road Mandi'], Kota: ['Kota APMC'] },
  'Madhya Pradesh': { Indore: ['Chandni Chowk Krishi Upaj Mandi'], Bhopal: ['Bhopal APMC'] },
  'Uttar Pradesh': { Lucknow: ['Alambagh'], Kanpur: ['Naubasta'] },
  Telangana: { Hyderabad: ['Secunderabad Market'], Warangal: ['Warangal APMC'] },
  'Tamil Nadu': { Chennai: ['Koyambedu'], Coimbatore: ['Gandhipuram Market'] },
  'West Bengal': { Kolkata: ['Kolkata APMC'], Howrah: ['Howrah Mandi'] },
  Bihar: { Patna: ['Patna APMC'], Gaya: ['Gaya Mandi'] },
  Haryana: { Gurugram: ['Gurugram Mandi'], Hisar: ['Hisar APMC'] },
  Punjab: { Ludhiana: ['Ludhiana APMC'], Amritsar: ['Amritsar Mandi'] },
  Kerala: { Ernakulam: ['Ernakulam Market'], Kozhikode: ['Kozhikode Market'] },
  'Andhra Pradesh': { Vijayawada: ['Vijayawada Market'], Visakhapatnam: ['Gopalapatnam Mandi'] },
  Odisha: { Bhubaneswar: ['Bhubaneswar APMC'], Cuttack: ['Cuttack Mandi'] },
  Assam: { Guwahati: ['Beltola Market'], Dibrugarh: ['Dibrugarh Mandi'] },
}
const FALLBACK_COMMODITIES = ['Wheat','Rice','Onion','Potato','Tomato','Maize','Soybean','Cotton']

function createDemoItems({ state, district, market, commodity, days = 45 }) {
  const baseMap = {
    Wheat: 2200, Rice: 2000, Onion: 1500, Potato: 1200, Tomato: 1800, Maize: 1600, Soybean: 3800, Cotton: 6200
  }
  const base = baseMap[commodity] || 2000
  const key = `${commodity}|${state}|${district}|${market}`
  let seed = Array.from(key).reduce((acc, ch) => acc + ch.charCodeAt(0), 0) || 1234
  function rnd() {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  const seasonAmp = 150 + rnd() * 120
  const seasonPeriod = 30 + Math.floor(rnd() * 40)
  const phase = Math.floor(rnd() * seasonPeriod)
  const weeklyAmp = 40 + rnd() * 30
  const slope = (rnd() - 0.5) * 4
  const vol = 35 + rnd() * 45
  const today = new Date()
  const items = []
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const seasonal = Math.sin(((i + phase) * 2 * Math.PI) / seasonPeriod) * seasonAmp
    const weekly = Math.sin(((i % 7) * 2 * Math.PI) / 7) * weeklyAmp
    const noise = (rnd() - 0.5) * vol
    const modal = Math.max(0, base + seasonal + weekly + slope * i + noise)
    const min = Math.max(0, modal - 70)
    const max = modal + 90
    items.push({
      commodity,
      variety: null,
      arrival: Math.round(10 + Math.random() * 20),
      min_price: Math.round(min),
      max_price: Math.round(max),
      modal_price: Math.round(modal),
      date: d.toISOString().slice(0, 10),
      market: market || 'Demo Market',
      district: district || 'Demo District',
      state: state || 'Demo State',
    })
  }
  return items
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', source: 'agmarknet', configured: IS_CONFIGURED, ts: new Date().toISOString() })
})

app.get('/api/states', async (req, res) => {
  try {
    const states = IS_CONFIGURED ? await fetchStates() : FALLBACK_STATES
    res.json({ states })
  } catch (e) {
    console.error('Error /api/states', e)
    res.json({ states: [], warning: e.message || 'Failed to load states' })
  }
})

app.get('/api/districts', async (req, res) => {
  try {
    const { state } = req.query
    if (!state) return res.status(400).json({ error: 'state required' })
    const districts = IS_CONFIGURED ? await fetchDistricts(state) : (FALLBACK_DISTRICTS[state] || [])
    res.json({ districts })
  } catch (e) {
    console.error('Error /api/districts', e)
    res.json({ districts: [], warning: e.message || 'Failed to load districts' })
  }
})

app.get('/api/markets', async (req, res) => {
  try {
    const { state, district } = req.query
    if (!state || !district) return res.status(400).json({ error: 'state and district required' })
    const markets = IS_CONFIGURED ? await fetchMarkets(state, district) : ((FALLBACK_MARKETS[state] || {})[district] || [])
    res.json({ markets })
  } catch (e) {
    console.error('Error /api/markets', e)
    res.json({ markets: [], warning: e.message || 'Failed to load markets' })
  }
})

app.get('/api/state-markets', async (req, res) => {
  try {
    const { state } = req.query
    if (!state) return res.status(400).json({ error: 'state required' })
    if (!IS_CONFIGURED) {
      const districts = FALLBACK_DISTRICTS[state] || []
      const marketsByDistrict = FALLBACK_MARKETS[state] || {}
      const names = Array.from(new Set(districts.flatMap(d => (marketsByDistrict[d] || []))))
      return res.json({ markets: names })
    }
    const districts = await fetchDistricts(state)
    const set = new Set()
    for (const d of districts) {
      const ms = await fetchMarkets(state, d)
      for (const m of (ms || [])) {
        const name = typeof m === 'string' ? m : (m?.market || m?.name || m?.mandi || '')
        if (name) set.add(name)
      }
    }
    res.json({ markets: Array.from(set) })
  } catch (e) {
    console.error('Error /api/state-markets', e)
    res.json({ markets: [], warning: e.message || 'Failed to load state markets' })
  }
})

app.get('/api/commodities', async (req, res) => {
  try {
    const { q } = req.query
    const items = IS_CONFIGURED ? await searchCommodities(q || '') : FALLBACK_COMMODITIES
    res.json({ commodities: items })
  } catch (e) {
    console.error('Error /api/commodities', e)
    res.json({ commodities: [], warning: e.message || 'Failed to load commodities' })
  }
})

app.get('/api/ai/commodity-prices', async (req, res) => {
  try {
    const { state, district, market } = req.query
    const list = IS_CONFIGURED ? await searchCommodities('') : FALLBACK_COMMODITIES
    const items = list.map(commodityName => {
      const est = estimateCommodityPrice(commodityName, { state, district, market })
      return { name: commodityName, min_price: est.min_price, max_price: est.max_price, modal_price: est.modal_price }
    }).filter(item => item.name)
    res.json({ items })
  } catch (e) {
    console.error('Error /api/ai/commodity-prices', e)
    res.json({ items: [], warning: e.message || 'Failed to estimate commodity prices' })
  }
})

app.get('/api/ai/series', async (req, res) => {
  try {
    const { state, district, market, commodity, past = '5', future = '5' } = req.query
    if (!commodity) return res.status(400).json({ error: 'commodity required' })
    const pastDays = Number(past) || 30
    const futureDays = Number(future) || 7
    if (!IS_CONFIGURED) {
      const demo = createDemoItems({ state, district, market, commodity, days: Math.max(30, pastDays) })
      const history = demo.slice(-Math.max(30, pastDays)).map(x => ({ date: x.date, modal_price: x.modal_price }))
      const latest = history[history.length - 1] || null
      const pricesOnly = history.map(x => x.modal_price)
      const mean = pricesOnly.length ? pricesOnly.reduce((a, b) => a + b, 0) / pricesOnly.length : null
      const median = pricesOnly.length ? [...pricesOnly].sort((a, b) => a - b)[Math.floor(pricesOnly.length / 2)] : null
      const stddev = pricesOnly.length ? Math.sqrt(pricesOnly.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / pricesOnly.length) : null
      const p5 = pricesOnly.length ? [...pricesOnly].sort((a, b) => a - b)[Math.floor(pricesOnly.length * 0.05)] : null
      const p95 = pricesOnly.length ? [...pricesOnly].sort((a, b) => a - b)[Math.floor(pricesOnly.length * 0.95)] : null
      const volatility = mean ? (stddev / mean) : null
      const lastDate = latest?.date ? new Date(latest.date) : new Date()
      const tail = history.slice(-14)
      const first = tail[0]?.modal_price ?? null
      const last = tail[tail.length - 1]?.modal_price ?? null
      const trend = (first != null && last != null && tail.length > 1) ? (last - first) / (tail.length - 1) : 0
      const last7 = history.slice(-7)
      const base = last7.length ? (last7.reduce((a, b) => a + b.modal_price, 0) / last7.length) : (last ?? mean ?? 0)
      const forecast = []
      for (let i = 1; i <= futureDays; i += 1) {
        const nextDate = new Date(lastDate)
        nextDate.setDate(nextDate.getDate() + i)
        const predicted = Math.max(0, base + trend * i)
        forecast.push({ date: nextDate.toISOString().slice(0, 10), modal_price: predicted })
      }
      const bestSell = forecast.length ? forecast.reduce((best, item) => item.modal_price > best.modal_price ? item : best, forecast[0]) : null
      return res.json({
        today: latest ? {
          commodity, min_price: null, max_price: null, modal_price: latest.modal_price, date: latest.date,
          market, district, state
        } : null,
        history,
        forecast,
        stats: { mean, median, stddev, p5, p95, volatility },
        best_sell: bestSell ? { date: bestSell.date, price: bestSell.modal_price } : null,
      })
    }
    const series = await buildAiSeries(commodity, { state, district, market }, pastDays || 30, futureDays || 7)
    res.json(series)
  } catch (e) {
    console.error('Error /api/ai/series', e)
    res.json({ today: null, history: [], forecast: [], stats: null, best_sell: null, warning: e.message || 'Failed to build AI series' })
  }
})

app.get('/api/compare-series', async (req, res) => {
  try {
    const { state, commodity, markets = '', past = '60', future = '7' } = req.query
    if (!commodity) return res.status(400).json({ error: 'commodity required' })
    const marketList = String(markets).split(',').map(s => s.trim()).filter(Boolean).slice(0, 3)
    if (marketList.length === 0) return res.json({ items: [] })
    const pastDays = Number(past) || 60
    const futureDays = Number(future) || 7
    if (!IS_CONFIGURED) {
      const items = marketList.map(market => {
        const demo = createDemoItems({ state, district: null, market, commodity, days: Math.max(30, pastDays) })
        const history = demo.slice(-Math.max(30, pastDays)).map(x => ({ date: x.date, modal_price: x.modal_price }))
        const latest = history[history.length - 1] || null
        const tail = history.slice(-14)
        const first = tail[0]?.modal_price ?? null
        const last = tail[tail.length - 1]?.modal_price ?? null
        const trend = (first != null && last != null && tail.length > 1) ? (last - first) / (tail.length - 1) : 0
        const last7 = history.slice(-7)
        const base = last7.length ? (last7.reduce((a, b) => a + b.modal_price, 0) / last7.length) : (latest?.modal_price ?? 0)
        const forecast = []
        const lastDate = latest?.date ? new Date(latest.date) : new Date()
        for (let i = 1; i <= futureDays; i += 1) {
          const nextDate = new Date(lastDate)
          nextDate.setDate(nextDate.getDate() + i)
          const predicted = Math.max(0, base + trend * i)
          forecast.push({ date: nextDate.toISOString().slice(0, 10), modal_price: predicted })
        }
        return { market, history, forecast }
      })
      return res.json({ items })
    }
    const items = []
    for (const market of marketList) {
      const series = await buildAiSeries(commodity, { state, district: undefined, market }, pastDays, futureDays)
      items.push({ market, history: series.history, forecast: series.forecast })
    }
    res.json({ items })
  } catch (e) {
    console.error('Error /api/compare-series', e)
    res.json({ items: [], warning: e.message || 'Failed to build compare series' })
  }
})

app.get('/api/prices', async (req, res) => {
  try {
    const { state, district, market, commodity, limit, start_date, end_date } = req.query
    if (!IS_CONFIGURED) {
      if (!commodity) return res.json({ items: [], last_updated: null, warning: 'Select crop name' })
      const items = createDemoItems({ state, district, market, commodity, days: 45 })
      const filtered = items.filter(p => {
        if (start_date && p.date < start_date) return false
        if (end_date && p.date > end_date) return false
        return true
      }).sort((a, b) => (a.date < b.date ? 1 : -1))
      return res.json({ items: filtered, last_updated: filtered[0]?.date || null })
    }
    const result = await fetchPrices({ state, district, market, commodity, limit: Number(limit) || 200, start_date, end_date })
    res.json(result)
  } catch (e) {
    console.error('Error /api/prices', e)
    res.json({ items: [], last_updated: null, warning: e.message || 'Failed to load prices' })
  }
})

app.get('/api/top-markets', async (req, res) => {
  try {
    const { state, commodity } = req.query
    if (!state) return res.status(400).json({ error: 'state required' })
    if (!commodity) return res.status(400).json({ error: 'commodity required' })
    if (!IS_CONFIGURED) {
      const districts = FALLBACK_DISTRICTS[state] || []
      const marketsByDistrict = FALLBACK_MARKETS[state] || {}
      const allMarkets = districts.flatMap(d => (marketsByDistrict[d] || []).map(m => ({ district: d, market: m })))
      const items = allMarkets.map(({ district, market }) => {
        const demo = createDemoItems({ state, district, market, commodity, days: 1 })
        const latest = demo[demo.length - 1]
        return { market, district, state, price: latest.modal_price }
      })
      const top = items.sort((a, b) => b.price - a.price).slice(0, 5)
      return res.json({ items: top })
    }
    const result = await fetchPrices({ state, commodity, limit: 5000 })
    const latestByMarket = new Map()
    for (const item of result.items) {
      const key = item.market || 'Unknown'
      const prev = latestByMarket.get(key)
      if (!prev || item.date > prev.date) {
        latestByMarket.set(key, { market: item.market, district: item.district, state: item.state, price: item.modal_price, date: item.date })
      }
    }
    const list = Array.from(latestByMarket.values()).sort((a, b) => b.price - a.price).slice(0, 5)
    res.json({ items: list, scope: result.scope || null })
  } catch (e) {
    console.error('Error /api/top-markets', e)
    res.json({ items: [], warning: e.message || 'Failed to compute top markets' })
  }
})

app.listen(PORT, () => {
  console.log(`Node backend listening on http://localhost:${PORT}`)
})
