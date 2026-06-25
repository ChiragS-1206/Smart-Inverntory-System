import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { analyticsAPI } from '../../api/services'
import Layout from '../../components/Layout'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import {
  TrendingUp, TrendingDown, Package, Building2, ShoppingCart,
  DollarSign, Cpu, RefreshCw, AlertTriangle, Zap,
  ArrowUp, ArrowDown, Minus, ShoppingBag, CheckCircle2,
  AlertCircle, Info
} from 'lucide-react'

const PERIODS = [
  { label: '7 Days', value: 7 },
  { label: '30 Days', value: 30 },
  { label: '90 Days', value: 90 },
]

function formatCurrency(value) {
  if (!value) return '₹0'
  const num = parseFloat(value)
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`
  return `₹${num.toFixed(0)}`
}

function formatNumber(value) {
  if (!value) return '0'
  const num = parseInt(value)
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
  return `${num}`
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900 text-white px-4 py-3 rounded-xl text-sm shadow-xl border border-slate-700">
        <p className="font-semibold mb-2 text-slate-300">{label}</p>
        {payload.map((p) => (
          <div key={p.name} className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
            <span className="text-slate-400">{p.name}:</span>
            <span className="font-semibold">{formatCurrency(p.value)}</span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

function StatCard({ title, value, subtitle, icon: Icon, gradient }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl p-6 text-white ${gradient}`}>
      <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-white/10 -translate-y-8 translate-x-8" />
      <div className="absolute bottom-0 right-8 w-16 h-16 rounded-full bg-white/5" />
      <div className="relative">
        <div className="w-11 h-11 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm mb-4">
          <Icon className="w-5 h-5 text-white" />
        </div>
        <p className="text-white/70 text-sm font-medium">{title}</p>
        <p className="text-3xl font-bold mt-1 tracking-tight">{value}</p>
        {subtitle && <p className="text-white/60 text-xs mt-1">{subtitle}</p>}
      </div>
    </div>
  )
}

function TrendIcon({ direction }) {
  if (direction === 'upward') return <ArrowUp className="w-3.5 h-3.5 text-emerald-400" />
  if (direction === 'downward') return <ArrowDown className="w-3.5 h-3.5 text-red-400" />
  return <Minus className="w-3.5 h-3.5 text-slate-400" />
}

function ConfidenceDot({ level }) {
  const colors = { high: 'bg-emerald-400', medium: 'bg-amber-400', low: 'bg-slate-400' }
  return <span className={`w-2 h-2 rounded-full ${colors[level] || colors.low}`} />
}

export default function Dashboard() {
  const [period, setPeriod] = useState(30)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['overview', period],
    queryFn: () => analyticsAPI.overview(period).then(r => r.data),
  })

  const { data: forecastData, isLoading: forecastLoading } = useQuery({
    queryKey: ['forecast-all'],
    queryFn: () => analyticsAPI.forecastAll(7).then(r => r.data),
    staleTime: 1000 * 60 * 10, // cache for 10 mins
  })

  const stats = data?.stats || {}
  const topProducts = data?.top_products || []
  const lowStock = data?.low_stock || []
  const salesTrend = [...(data?.sales_trend || [])].reverse()
  const forecasts = forecastData || []

  // Totals from per-product forecast
  const totalForecastedUnits = forecasts.reduce((s, f) => s + (f.forecast_units || 0), 0)
  const totalSuggestedOrder = forecasts.reduce((s, f) => s + (f.suggested_order || 0), 0)
  const productsNeedReorder = forecasts.filter(f => f.reorder_needed).length

  if (isLoading) return (
    <Layout>
      <div className="flex items-center justify-center h-screen">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 text-sm">Loading dashboard...</p>
        </div>
      </div>
    </Layout>
  )

  if (isError) return (
    <Layout>
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <p className="text-red-500 font-medium">Failed to load dashboard</p>
          <button onClick={() => refetch()} className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm">Try Again</button>
        </div>
      </div>
    </Layout>
  )

  return (
    <Layout>
      <div className="p-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
            <p className="text-slate-500 text-sm mt-0.5">Your inventory overview at a glance</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex bg-white border border-slate-200 rounded-xl p-1 gap-1">
              {PERIODS.map((p) => (
                <button key={p.value} onClick={() => setPeriod(p.value)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition
                    ${period === p.value ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                  {p.label}
                </button>
              ))}
            </div>
            <button onClick={() => refetch()}
              className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-blue-600 hover:border-blue-300 transition">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <StatCard title="Total Revenue" value={formatCurrency(stats.total_revenue)} subtitle={`Last ${period} days`} icon={DollarSign} gradient="bg-gradient-to-br from-blue-600 to-blue-800" />
          <StatCard title="Total Profit" value={formatCurrency(stats.total_profit)} subtitle={`Last ${period} days`} icon={TrendingUp} gradient="bg-gradient-to-br from-emerald-500 to-emerald-700" />
          <StatCard title="Units Sold" value={formatNumber(stats.total_sales)} subtitle={`${stats.products_sold || 0} products`} icon={ShoppingCart} gradient="bg-gradient-to-br from-violet-500 to-violet-700" />
          <StatCard title="Active Companies" value={stats.active_companies || 0} subtitle="Brands with sales" icon={Building2} gradient="bg-gradient-to-br from-amber-500 to-orange-600" />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

          {/* Sales Trend */}
          <div className="xl:col-span-2 bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-bold text-slate-800">Sales Trend</h2>
                <p className="text-slate-400 text-xs mt-0.5">Revenue & profit over last 7 days</p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-blue-500" />
                  <span className="text-slate-500">Revenue</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span className="text-slate-500">Profit</span>
                </div>
              </div>
            </div>
            {salesTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={salesTrend} margin={{ left: 0, right: 10 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={v => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={formatCurrency} width={55} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="daily_revenue" name="Revenue" stroke="#3b82f6" strokeWidth={2.5} fill="url(#revGrad)" dot={false} activeDot={{ r: 5, fill: '#3b82f6' }} />
                  <Area type="monotone" dataKey="daily_profit" name="Profit" stroke="#10b981" strokeWidth={2.5} fill="url(#profGrad)" dot={false} activeDot={{ r: 5, fill: '#10b981' }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-60 flex flex-col items-center justify-center text-slate-400">
                <ShoppingCart className="w-10 h-10 mb-3 opacity-30" />
                <p className="text-sm">No sales data yet for this period</p>
              </div>
            )}
          </div>

          {/* AI Summary Card */}
          <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-6 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/10 rounded-full -translate-y-10 translate-x-10" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-blue-500/5 rounded-full translate-y-8 -translate-x-8" />
            <div className="relative space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <p className="text-white font-bold text-sm">AI Weekly Forecast</p>
                  <p className="text-slate-400 text-xs">{forecasts.length} products analyzed</p>
                </div>
              </div>

              {/* Total forecasted */}
              <div className="bg-white/5 rounded-2xl p-4 text-center border border-white/5">
                <p className="text-slate-400 text-xs mb-1">Total Units Expected Next Week</p>
                <p className="text-5xl font-black tracking-tight">
                  {forecastLoading ? '...' : totalForecastedUnits}
                </p>
                <p className="text-blue-300 text-sm mt-1">across all products</p>
              </div>

              {/* 3 quick stats */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white/5 rounded-xl p-2.5 text-center border border-white/5">
                  <ShoppingBag className="w-4 h-4 text-blue-400 mx-auto mb-1" />
                  <p className="text-xs text-slate-400">Order</p>
                  <p className="text-sm font-bold">{forecastLoading ? '...' : totalSuggestedOrder}</p>
                  <p className="text-xs text-slate-500">units</p>
                </div>
                <div className="bg-white/5 rounded-xl p-2.5 text-center border border-white/5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                  <p className="text-xs text-slate-400">Reorder</p>
                  <p className="text-sm font-bold text-amber-400">{forecastLoading ? '...' : productsNeedReorder}</p>
                  <p className="text-xs text-slate-500">products</p>
                </div>
                <div className="bg-white/5 rounded-xl p-2.5 text-center border border-white/5">
                  <Package className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
                  <p className="text-xs text-slate-400">Tracked</p>
                  <p className="text-sm font-bold text-emerald-400">{forecasts.length}</p>
                  <p className="text-xs text-slate-500">products</p>
                </div>
              </div>

              <p className="text-slate-500 text-xs text-center">
                Based on historical daily sales patterns
              </p>
            </div>
          </div>
        </div>

        {/* Per Product Forecast + Low Stock Row */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

          {/* Per Product AI Forecast */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-800 text-sm">Per Product Forecast</h2>
                  <p className="text-slate-400 text-xs">Expected units next 7 days</p>
                </div>
              </div>
              <span className="text-xs px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-medium">AI Powered</span>
            </div>

            {forecastLoading ? (
              <div className="flex items-center justify-center h-48">
                <div className="flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  <p className="text-slate-400 text-xs">Analyzing sales patterns...</p>
                </div>
              </div>
            ) : forecasts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-400 text-center px-6">
                <Cpu className="w-10 h-10 mb-3 opacity-30" />
                <p className="text-sm font-medium text-slate-600">No forecast data yet</p>
                <p className="text-xs mt-1">Record at least 3 days of sales per product to get forecasts</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {/* Table header */}
                <div className="grid grid-cols-12 px-6 py-2 bg-slate-50">
                  <div className="col-span-5 text-xs font-bold text-slate-400 uppercase tracking-wide">Product</div>
                  <div className="col-span-2 text-xs font-bold text-slate-400 uppercase tracking-wide text-center">Forecast</div>
                  <div className="col-span-2 text-xs font-bold text-slate-400 uppercase tracking-wide text-center">Order</div>
                  <div className="col-span-2 text-xs font-bold text-slate-400 uppercase tracking-wide text-center">Trend</div>
                  <div className="col-span-1 text-xs font-bold text-slate-400 uppercase tracking-wide text-center">⚠</div>
                </div>
                {forecasts.slice(0, 7).map((f) => (
                  <div key={f.product_id} className={`grid grid-cols-12 px-6 py-3 hover:bg-slate-50/70 transition items-center
                    ${f.reorder_needed ? 'border-l-2 border-red-400' : ''}`}>

                    {/* Product name */}
                    <div className="col-span-5 min-w-0 pr-2">
                      <p className="text-sm font-semibold text-slate-800 truncate">{f.product_name}</p>
                      <p className="text-xs text-slate-400 truncate">{f.company_name}</p>
                    </div>

                    {/* Forecast units */}
                    <div className="col-span-2 text-center">
                      <p className="text-sm font-bold text-slate-800">{f.forecast_units}</p>
                      <p className="text-xs text-slate-400">units</p>
                    </div>

                    {/* Suggested order */}
                    <div className="col-span-2 text-center">
                      <p className="text-sm font-bold text-blue-600">{f.suggested_order}</p>
                      <p className="text-xs text-slate-400">order</p>
                    </div>

                    {/* Trend */}
                    <div className="col-span-2 flex items-center justify-center gap-1">
                      <TrendIcon direction={f.trend_direction} />
                      <span className={`text-xs font-medium capitalize
                        ${f.trend_direction === 'upward' ? 'text-emerald-500' :
                          f.trend_direction === 'downward' ? 'text-red-400' :
                          'text-slate-400'}`}>
                        {f.trend_direction === 'upward' ? 'Up' :
                          f.trend_direction === 'downward' ? 'Down' : 'Stable'}
                      </span>
                    </div>

                    {/* Reorder alert */}
                    <div className="col-span-1 flex justify-center">
                      {f.reorder_needed ? (
                        <span title="Reorder needed">
                          <AlertTriangle className="w-4 h-4 text-red-500" />
                        </span>
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Low Stock Alerts */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-amber-50 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-800 text-sm">Low Stock Alerts</h2>
                  <p className="text-slate-400 text-xs">Items needing reorder</p>
                </div>
              </div>
              {lowStock.length > 0 && (
                <span className="px-2.5 py-1 bg-red-100 text-red-600 text-xs font-bold rounded-full">
                  {lowStock.length} items
                </span>
              )}
            </div>
            {lowStock.length > 0 ? (
              <div className="divide-y divide-slate-50">
                {lowStock.map((p, i) => {
                  const pct = p.reorder_level > 0 ? Math.min((p.stock / p.reorder_level) * 100, 100) : 0
                  const isOut = p.stock === 0
                  const isCritical = p.stock <= p.reorder_level / 2
                  return (
                    <div key={i} className="px-6 py-3.5 hover:bg-slate-50/50 transition">
                      <div className="flex items-center gap-3 mb-2">
                        <div className={`w-2 h-2 rounded-full shrink-0 ${isOut ? 'bg-red-500' : isCritical ? 'bg-orange-500' : 'bg-amber-400'}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-700 truncate">{p.product_name}</p>
                          <p className="text-xs text-slate-400">{p.company_name}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-sm font-bold ${isOut ? 'text-red-600' : isCritical ? 'text-orange-500' : 'text-amber-600'}`}>
                            {p.stock} left
                          </p>
                          <p className="text-xs text-slate-400">min: {p.reorder_level}</p>
                        </div>
                      </div>
                      <div className="ml-5 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${isOut ? 'w-0' : isCritical ? 'bg-orange-500' : 'bg-amber-400'}`}
                          style={{ width: `${pct}%` }} />
                      </div>
                      {isOut && (
                        <div className="ml-5 mt-1.5 flex items-center gap-1">
                          <Zap className="w-3 h-3 text-red-500" />
                          <span className="text-xs font-semibold text-red-500">Out of Stock — Reorder Now!</span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48">
                <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center mb-3">
                  <Package className="w-7 h-7 text-emerald-500" />
                </div>
                <p className="text-slate-600 font-semibold text-sm">All stock levels healthy!</p>
                <p className="text-slate-400 text-xs mt-1">No items need reordering</p>
              </div>
            )}
          </div>
        </div>

        {/* Top Products */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
                <Package className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Top Products</h2>
                <p className="text-slate-400 text-xs">By revenue this period</p>
              </div>
            </div>
            <span className="text-xs text-slate-400">Last {period} days</span>
          </div>
          {topProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-50">
              {topProducts.slice(0, 6).map((p, i) => {
                const maxRev = parseFloat(topProducts[0]?.revenue || 1)
                const pct = (parseFloat(p.revenue || 0) / maxRev) * 100
                return (
                  <div key={i} className="px-6 py-4 hover:bg-slate-50/50 transition">
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0
                        ${i === 0 ? 'bg-amber-100 text-amber-600' : i === 1 ? 'bg-slate-100 text-slate-500' : i === 2 ? 'bg-orange-100 text-orange-500' : 'bg-slate-50 text-slate-400'}`}>
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-700 truncate">{p.product_name}</p>
                        <p className="text-xs text-slate-400">{p.company_name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-slate-800">{formatCurrency(p.revenue)}</p>
                        <p className="text-xs text-slate-400">{p.sold} units</p>
                      </div>
                    </div>
                    <div className="ml-10 h-1 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-32 text-slate-400">
              <Package className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-sm">No sales data yet</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}