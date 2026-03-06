const DATA_GOV_BASE = 'https://api.data.gov.in/resource'
const API_KEY = process.env.AGMARKNET_API_KEY
const RESOURCE_ID = process.env.AGMARKNET_RESOURCE_ID

const stateDistrictMarketCache = {
  states: [],
  districts: {},
  markets: {},
  commodities: []
}

function ensureConfigured() {
  if (!API_KEY || !RESOURCE_ID) {
    throw new Error('AGMARKNET API credentials are required')
  }
}

function toText(value) {
  if (value == null) return ''
  return String(value).trim()
}

function pickValue(record, keys) {
  for (const key of keys) {
    const value = record?.[key]
    if (value != null && String(value).trim() !== '') return value
  }
  return ''
}

function parseNumber(value) {
  if (value == null) return null
  const n = Number(String(value).replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

function normalizeDate(value) {
  const raw = toText(value)
  if (!raw) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [d, m, y] = raw.split('/')
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
  }
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10)
}

function uniqueSorted(items) {
  return Array.from(new Set(items.filter(Boolean))).sort((a, b) => a.localeCompare(b))
}

async function dataGovGet({ filters = {}, limit = 5000, offset = 0 } = {}) {
  ensureConfigured()
  const url = new URL(`${DATA_GOV_BASE}/${RESOURCE_ID}`)
  url.searchParams.set('api-key', API_KEY)
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', String(limit))
  if (offset) url.searchParams.set('offset', String(offset))
  Object.entries(filters).forEach(([key, value]) => {
    if (value != null && String(value).trim() !== '') {
      url.searchParams.set(`filters[${key}]`, String(value))
    }
  })
  const resp = await fetch(url.toString(), { headers: { Accept: 'application/json' } })
  if (!resp.ok) {
    const errorBody = await resp.text()
    throw new Error(`HTTP error fetching ${url}: ${resp.status} - ${errorBody}`)
  }
  const data = await resp.json()
  return data.records || data.data || []
}

async function fetchStates() {
  if (stateDistrictMarketCache.states.length > 0) {
    return stateDistrictMarketCache.states
  }
  const records = await dataGovGet()
  const states = uniqueSorted(records.map(r => toText(pickValue(r, ['state', 'state_name', 'State']))))
  stateDistrictMarketCache.states = states
  return states
}

async function fetchDistricts(stateId) {
  if (stateDistrictMarketCache.districts[stateId]) {
    return stateDistrictMarketCache.districts[stateId]
  }
  const primary = await dataGovGet({ filters: { state: stateId } })
  const fallback = primary.length === 0 ? await dataGovGet({ filters: { state_name: stateId } }) : []
  const records = primary.length ? primary : fallback
  const districts = uniqueSorted(records.map(r => toText(pickValue(r, ['district', 'district_name', 'District']))))
  stateDistrictMarketCache.districts[stateId] = districts
  return districts
}

async function fetchMarkets(stateId, districtId) {
  const cacheKey = `${stateId}-${districtId}`
  if (stateDistrictMarketCache.markets[cacheKey]) {
    return stateDistrictMarketCache.markets[cacheKey]
  }
  const primary = await dataGovGet({ filters: { state: stateId, district: districtId } })
  const fallback = primary.length === 0 ? await dataGovGet({ filters: { state_name: stateId, district_name: districtId } }) : []
  const records = primary.length ? primary : fallback
  const markets = uniqueSorted(records.map(r => toText(pickValue(r, ['market', 'market_name', 'Market']))))
  stateDistrictMarketCache.markets[cacheKey] = markets
  return markets
}

async function fetchCommodities() {
  if (stateDistrictMarketCache.commodities.length > 0) {
    return stateDistrictMarketCache.commodities
  }
  const records = await dataGovGet()
  const commodities = uniqueSorted(records.map(r => toText(pickValue(r, ['commodity', 'commodity_name', 'Commodity']))))
  stateDistrictMarketCache.commodities = commodities
  return commodities
}

async function fetchPrices({ state, district, market, commodity, limit = 200, start_date, end_date }) {
  const attempts = [
    { label: 'state+district+market+commodity', filters: { state, district, market, commodity } },
    { label: 'state+district+commodity', filters: { state, district, commodity } },
    { label: 'state+commodity', filters: { state, commodity } },
    { label: 'commodity', filters: { commodity } },
  ]
  let records = []
  let usedScope = null
  for (const a of attempts) {
    const filters = {}
    if (a.filters.state) filters.state = a.filters.state
    if (a.filters.district) filters.district = a.filters.district
    if (a.filters.market) filters.market = a.filters.market
    if (a.filters.commodity) filters.commodity = a.filters.commodity
    records = await dataGovGet({ filters, limit: Math.max(limit, 200) })
    if (records && records.length > 0) {
      usedScope = a.label
      break
    }
  }
  const items = records.map(r => {
    const date = normalizeDate(pickValue(r, ['arrival_date', 'date', 'reported_date']))
    const min = parseNumber(pickValue(r, ['min_price', 'min_price_rs', 'min']))
    const max = parseNumber(pickValue(r, ['max_price', 'max_price_rs', 'max']))
    const modal = parseNumber(pickValue(r, ['modal_price', 'modal_price_rs', 'modal']))
    return {
      commodity: toText(pickValue(r, ['commodity', 'commodity_name', 'Commodity'])),
      variety: toText(pickValue(r, ['variety', 'variety_name'])) || null,
      arrival: parseNumber(pickValue(r, ['arrival', 'arrival_of_commodity'])) ?? null,
      min_price: min,
      max_price: max,
      modal_price: modal,
      date,
      market: toText(pickValue(r, ['market', 'market_name', 'Market'])),
      district: toText(pickValue(r, ['district', 'district_name', 'District'])),
      state: toText(pickValue(r, ['state', 'state_name', 'State'])),
    }
  }).filter(p => p.date && p.modal_price != null)
  const filtered = items.filter(p => {
    if (start_date && p.date < start_date) return false
    if (end_date && p.date > end_date) return false
    return true
  })
  const sorted = filtered.sort((a, b) => (a.date < b.date ? 1 : -1))
  const lastUpdated = sorted[0]?.date || null
  return { items: sorted, last_updated: lastUpdated, scope: usedScope }
}

async function searchCommodities(query) {
  const allCommodities = await fetchCommodities()
  if (!query) return allCommodities
  const lowerCaseQuery = query.toLowerCase()
  return allCommodities.filter(c => c.toLowerCase().includes(lowerCaseQuery))
}

function estimateCommodityPrice(commodityName, { state, district, market }) {
  if (!commodityName) {
    return { min_price: null, max_price: null, modal_price: null }
  }
  return {
    min_price: null,
    max_price: null,
    modal_price: null,
  }
}

async function buildAiSeries(commodityName, { state, district, market }, past, future) {
  const historyDays = Math.max(30, Math.min(60, past || 60))
  const forecastDays = Math.max(1, Math.min(7, future || 7))
  const prices = await fetchPrices({ state, district, market, commodity: commodityName, limit: 5000 })
  const byDate = new Map()
  prices.items.forEach(item => {
    if (!item.date || item.modal_price == null) return
    const value = Number(item.modal_price)
    if (!Number.isFinite(value)) return
    const prev = byDate.get(item.date)
    if (prev == null) {
      byDate.set(item.date, [value])
    } else {
      prev.push(value)
    }
  })
  const sortedDates = Array.from(byDate.keys()).sort()
  const series = sortedDates.map(date => {
    const values = byDate.get(date) || []
    const avg = values.reduce((a, b) => a + b, 0) / (values.length || 1)
    return { date, modal_price: avg }
  })
  const recentSeries = series.slice(-historyDays)
  const latest = recentSeries[recentSeries.length - 1] || null
  const pricesOnly = recentSeries.map(x => x.modal_price)
  const mean = pricesOnly.length ? pricesOnly.reduce((a, b) => a + b, 0) / pricesOnly.length : null
  const median = pricesOnly.length ? [...pricesOnly].sort((a, b) => a - b)[Math.floor(pricesOnly.length / 2)] : null
  const stddev = pricesOnly.length ? Math.sqrt(pricesOnly.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / pricesOnly.length) : null
  const p5 = pricesOnly.length ? [...pricesOnly].sort((a, b) => a - b)[Math.floor(pricesOnly.length * 0.05)] : null
  const p95 = pricesOnly.length ? [...pricesOnly].sort((a, b) => a - b)[Math.floor(pricesOnly.length * 0.95)] : null
  const volatility = mean ? (stddev / mean) : null
  const tail = recentSeries.slice(-14)
  const first = tail[0]?.modal_price ?? null
  const last = tail[tail.length - 1]?.modal_price ?? null
  const trend = (first != null && last != null && tail.length > 1) ? (last - first) / (tail.length - 1) : 0
  const last7 = recentSeries.slice(-7)
  const base = last7.length ? (last7.reduce((a, b) => a + b.modal_price, 0) / last7.length) : (last ?? 0)
  const lastDate = latest?.date ? new Date(latest.date) : new Date()
  const forecast = []
  for (let i = 1; i <= forecastDays; i += 1) {
    const nextDate = new Date(lastDate)
    nextDate.setDate(nextDate.getDate() + i)
    const predicted = Math.max(0, base + trend * i)
    forecast.push({
      date: nextDate.toISOString().slice(0, 10),
      modal_price: predicted
    })
  }
  const bestSell = forecast.length ? forecast.reduce((best, item) => item.modal_price > best.modal_price ? item : best, forecast[0]) : null
  return {
    today: latest ? {
      commodity: commodityName,
      min_price: null,
      max_price: null,
      modal_price: latest.modal_price,
      date: latest.date,
      market,
      district,
      state,
    } : null,
    history: recentSeries,
    forecast,
    stats: {
      mean,
      median,
      stddev,
      p5,
      p95,
      volatility,
    },
    best_sell: bestSell ? { date: bestSell.date, price: bestSell.modal_price } : null,
    source_scope: prices.scope,
  }
}

export {
  fetchStates,
  fetchDistricts,
  fetchMarkets,
  fetchCommodities,
  fetchPrices,
  searchCommodities,
  estimateCommodityPrice,
  buildAiSeries,
}
