import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { analyticsAPI, companiesAPI } from '../../api/services'
import Layout from '../../components/Layout'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import {
  BarChart3, Building2, AlertTriangle, DollarSign, RefreshCw,
  TrendingUp, Package, Cpu, ArrowUp, ArrowDown, Minus,
  CheckCircle2, ShoppingBag, Clock
} from 'lucide-react'

function fmt(value) {
  if (!value) return '₹0'
  const n = parseFloat(value)
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}K`
  return `₹${n.toFixed(0)}`
}

const PERIODS = [{ label: '7 Days', value: 7 }, { label: '30 Days', value: 30 }, { label: '90 Days', value: 90 }]
const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#f97316', '#84cc16']
const TABS = [
  { id: 'overview', label: 'Profit Analysis', icon: DollarSign },
  { id: 'forecast', label: 'AI Forecast', icon: Cpu },
  { id: 'compare', label: 'Company Compare', icon: Building2 },
  { id: 'abc', label: 'ABC Classification', icon: BarChart3 },
  { id: 'reorder', label: 'Reorder Suggestions', icon: AlertTriangle },
]
const ABC_COLORS = { A: 'bg-emerald-100 text-emerald-700 border-emerald-200', B: 'bg-amber-100 text-amber-700 border-amber-200', C: 'bg-red-100 text-red-600 border-red-200' }

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900 text-white px-4 py-3 rounded-xl text-sm shadow-xl border border-slate-700">
        <p className="font-semibold mb-2 text-slate-300 truncate max-w-40">{label}</p>
        {payload.map((p) => (
          <div key={p.name} className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
            <span className="text-slate-400">{p.name}:</span>
            <span className="font-semibold">{fmt(p.value)}</span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

function Spinner() {
  return (
    <div className="flex items-center justify-center h-48">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-400 text-sm">Loading...</p>
      </div>
    </div>
  )
}

function Empty({ text, icon: Icon = Package }) {
  return (
    <div className="flex flex-col items-center justify-center h-48 text-center px-6">
      <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center mb-3">
        <Icon className="w-6 h-6 text-slate-400" />
      </div>
      <p className="text-slate-400 text-sm">{text}</p>
    </div>
  )
}

function SectionCard({ title, subtitle, children, action }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      {(title || subtitle || action) && (
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            {title && <h3 className="font-bold text-slate-800">{title}</h3>}
            {subtitle && <p className="text-slate-400 text-xs mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

function TrendBadge({ direction, strength }) {
  if (direction === 'upward') return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold">
      <ArrowUp className="w-3 h-3" />
      {strength === 'strong' ? 'Strong Up' : 'Rising'}
    </span>
  )
  if (direction === 'downward') return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-600 border border-red-200 rounded-lg text-xs font-semibold">
      <ArrowDown className="w-3 h-3" />
      {strength === 'strong' ? 'Strong Down' : 'Falling'}
    </span>
  )
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 text-slate-600 border border-slate-200 rounded-lg text-xs font-semibold">
      <Minus className="w-3 h-3" />Stable
    </span>
  )
}

function ConfidenceBadge({ level }) {
  const styles = {
    high: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    low: 'bg-slate-50 text-slate-500 border-slate-200',
  }
  const labels = { high: '✅ High', medium: '🟡 Medium', low: '⚠️ Low' }
  return (
    <span className={`px-2 py-0.5 rounded-lg text-xs font-semibold border ${styles[level] || styles.low}`}>
      {labels[level] || '⚠️ Low'}
    </span>
  )
}

// ==================== AI FORECAST TAB ====================
function ForecastTab() {
  const [selectedCompany, setSelectedCompany] = useState('')
  const [forecastDays, setForecastDays] = useState(7)

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesAPI.getAll().then(r => r.data),
  })

  const { data: allForecasts, isLoading: allLoading } = useQuery({
    queryKey: ['forecast-all', forecastDays],
    queryFn: () => analyticsAPI.forecastAll(forecastDays).then(r => r.data),
    staleTime: 1000 * 60 * 5,
  })

  const { data: companyData, isLoading: companyLoading } = useQuery({
    queryKey: ['company-analytics', selectedCompany],
    queryFn: () => analyticsAPI.company(selectedCompany, 30).then(r => r.data),
    enabled: !!selectedCompany,
  })

  // Filter forecasts by selected company
  const filteredForecasts = selectedCompany && companyData
    ? (allForecasts || []).filter(f =>
        companyData.products?.some(p => p.id === f.product_id)
      )
    : (allForecasts || [])

  const totalForecast = filteredForecasts.reduce((s, f) => s + f.forecast_units, 0)
  const totalOrder = filteredForecasts.reduce((s, f) => s + f.suggested_order, 0)
  const needReorder = filteredForecasts.filter(f => f.reorder_needed).length
  const upTrend = filteredForecasts.filter(f => f.trend_direction === 'upward').length
  const downTrend = filteredForecasts.filter(f => f.trend_direction === 'downward').length

  return (
    <div className="space-y-6">
      {/* Controls */}
      <SectionCard title="AI Demand Forecast" subtitle="Per-product sales prediction using historical data">
        <div className="p-6 flex flex-wrap gap-4">
          <div className="flex-1 min-w-48">
            <label className="block text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wide">Filter by Company</label>
            <select value={selectedCompany} onChange={e => setSelectedCompany(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
              <option value="">All Companies</option>
              {companies?.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wide">Forecast Period</label>
            <div className="flex bg-slate-100 rounded-xl p-1 gap-1">
              {[7, 14, 30].map(d => (
                <button key={d} onClick={() => setForecastDays(d)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition
                    ${forecastDays === d ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                  {d} days
                </button>
              ))}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Summary Cards */}
      {!allLoading && filteredForecasts.length > 0 && (
        <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
          {[
            { label: 'Total Forecast', value: totalForecast, unit: 'units', icon: Cpu, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Suggested Order', value: totalOrder, unit: 'units', icon: ShoppingBag, color: 'text-violet-600', bg: 'bg-violet-50' },
            { label: 'Need Reorder', value: needReorder, unit: 'products', icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50' },
            { label: 'Trending Up', value: upTrend, unit: 'products', icon: ArrowUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
            { label: 'Trending Down', value: downTrend, unit: 'products', icon: ArrowDown, color: 'text-amber-600', bg: 'bg-amber-50' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <div className={`w-9 h-9 ${s.bg} rounded-xl flex items-center justify-center mb-3`}>
                <s.icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-slate-500 text-xs mt-0.5">{s.label}</p>
              <p className="text-slate-400 text-xs">{s.unit}</p>
            </div>
          ))}
        </div>
      )}

      {/* Per Product Forecast Table */}
      <SectionCard
        title={`Product Forecasts ${selectedCompany && companyData ? `— ${companyData.company?.company_name}` : '— All Companies'}`}
        subtitle={`Next ${forecastDays} days prediction per product`}
        action={
          <span className="text-xs px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg font-semibold border border-blue-100">
            🤖 AI Powered
          </span>
        }
      >
        {allLoading ? <Spinner /> : filteredForecasts.length === 0 ? (
          <Empty text="No forecast data available. Record at least 3 days of sales per product." icon={Cpu} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {['Product', 'Company', `Forecast (${forecastDays}d)`, 'Suggested Order', 'Avg/Day', 'Days Left', 'Trend', 'Accuracy', 'Status'].map(h => (
                    <th key={h} className="text-left px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredForecasts.map(f => {
                  const daysLeft = f.days_until_stockout
                  const daysColor = daysLeft === null ? 'text-slate-400' :
                    daysLeft <= 3 ? 'text-red-600 font-bold' :
                    daysLeft <= 7 ? 'text-amber-600 font-semibold' :
                    'text-emerald-600'

                  return (
                    <tr key={f.product_id}
                      className={`hover:bg-slate-50/70 transition ${f.reorder_needed ? 'border-l-2 border-red-400' : ''}`}>
                      <td className="px-6 py-4">
                        <p className="text-sm font-bold text-slate-800">{f.product_name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">Stock: {f.current_stock} units</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg border border-blue-100">
                          {f.company_name}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-lg font-black text-slate-800">{f.forecast_units}</p>
                        <p className="text-xs text-slate-400">units</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-base font-bold text-blue-600">{f.suggested_order}</p>
                        <p className="text-xs text-slate-400">to order</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold text-slate-700">{f.avg_daily_forecast}</p>
                        <p className="text-xs text-slate-400">per day</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className={`text-sm ${daysColor}`}>
                          {daysLeft === null ? '—' : daysLeft === 0 ? 'Out now!' : `${daysLeft} days`}
                        </p>
                        <p className="text-xs text-slate-400">until stockout</p>
                      </td>
                      <td className="px-6 py-4">
                        <TrendBadge direction={f.trend_direction} strength={f.trend_strength} />
                      </td>
                      <td className="px-6 py-4">
                        <ConfidenceBadge level={f.confidence} />
                        <p className="text-xs text-slate-400 mt-1">{f.data_days} days data</p>
                      </td>
                      <td className="px-6 py-4">
                        {f.reorder_needed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-600 text-xs font-bold rounded-lg border border-red-200">
                            <AlertTriangle className="w-3 h-3" />Reorder!
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />Good
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  )
}

// ==================== OVERVIEW TAB ====================
function OverviewTab({ days }) {
  const { data, isLoading } = useQuery({
    queryKey: ['profit-analysis', days],
    queryFn: () => analyticsAPI.profitAnalysis(days).then(r => r.data),
  })
  const profits = data?.profit_analysis || []
  const totalRev = profits.reduce((s, p) => s + parseFloat(p.total_revenue || 0), 0)
  const totalProfit = profits.reduce((s, p) => s + parseFloat(p.total_profit || 0), 0)
  const avgMargin = profits.length > 0
    ? (profits.reduce((s, p) => s + parseFloat(p.profit_margin_percent || 0), 0) / profits.length).toFixed(1)
    : 0

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Revenue', value: fmt(totalRev), color: 'text-blue-600', bg: 'bg-blue-50', icon: DollarSign },
          { label: 'Total Profit', value: fmt(totalProfit), color: 'text-emerald-600', bg: 'bg-emerald-50', icon: TrendingUp },
          { label: 'Avg Margin', value: `${avgMargin}%`, color: 'text-violet-600', bg: 'bg-violet-50', icon: BarChart3 },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-3">
            <div className={`w-10 h-10 ${s.bg} rounded-xl flex items-center justify-center`}>
              <s.icon className={`w-5 h-5 ${s.color}`} />
            </div>
            <div>
              <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-slate-400 text-xs">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <SectionCard title="Top Products by Revenue & Profit" subtitle="Based on selected period">
        <div className="p-6">
          {isLoading ? <Spinner /> : profits.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={profits.slice(0, 8)} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="product_name" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false}
                  tickFormatter={v => v.length > 10 ? v.slice(0, 10) + '…' : v} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={fmt} width={55} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="total_revenue" name="Revenue" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="total_profit" name="Profit" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty text="No profit data for this period" icon={DollarSign} />}
        </div>
      </SectionCard>

      {profits.length > 0 && (
        <SectionCard title="Profit Analysis Details">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="bg-slate-50 border-b border-slate-100">
                {['Product', 'Company', 'Units', 'Revenue', 'Profit', 'Margin'].map(h =>
                  <th key={h} className="text-left px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-50">
                {profits.map((p, i) => (
                  <tr key={i} className="hover:bg-slate-50/70 transition">
                    <td className="px-6 py-3.5 text-sm font-bold text-slate-800">{p.product_name}</td>
                    <td className="px-6 py-3.5"><span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg border border-blue-100">{p.company_name}</span></td>
                    <td className="px-6 py-3.5 text-sm text-slate-600">{p.units_sold}</td>
                    <td className="px-6 py-3.5 text-sm font-bold text-slate-800">{fmt(p.total_revenue)}</td>
                    <td className="px-6 py-3.5 text-sm font-bold text-emerald-600">{fmt(p.total_profit)}</td>
                    <td className="px-6 py-3.5">
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border
                        ${p.profit_margin_percent >= 30 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          p.profit_margin_percent >= 20 ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          p.profit_margin_percent >= 10 ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-red-50 text-red-600 border-red-200'}`}>
                        {p.profit_margin_percent}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  )
}

// ==================== COMPARE TAB ====================
function CompareTab({ days }) {
  const { data, isLoading } = useQuery({
    queryKey: ['compare', days],
    queryFn: () => analyticsAPI.compare(days).then(r => r.data),
  })
  const companies = data || []
  const maxRev = Math.max(...companies.map(c => parseFloat(c.total_revenue || 0)), 1)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <SectionCard title="Revenue Distribution" subtitle="By company">
          <div className="p-6">
            {isLoading ? <Spinner /> : companies.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={companies} dataKey="total_revenue" nameKey="company_name" cx="50%" cy="50%"
                    outerRadius={110} innerRadius={50}
                    label={({ company_name, percent }) => `${company_name.slice(0, 8)}: ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}>
                    {companies.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={v => fmt(v)} />
                </PieChart>
              </ResponsiveContainer>
            ) : <Empty text="No data yet" icon={Building2} />}
          </div>
        </SectionCard>

        <SectionCard title="Company Rankings" subtitle="By total revenue">
          <div className="p-6">
            {companies.length > 0 ? (
              <div className="space-y-4">
                {companies.map((c, i) => {
                  const pct = (parseFloat(c.total_revenue || 0) / maxRev) * 100
                  return (
                    <div key={c.id}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold text-white"
                            style={{ background: COLORS[i % COLORS.length] }}>{i + 1}</div>
                          <span className="text-sm font-semibold text-slate-700">{c.company_name}</span>
                          <span className="text-xs text-slate-400">{c.product_count} products</span>
                        </div>
                        <span className="text-sm font-bold text-slate-800">{fmt(c.total_revenue)}</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : <Empty text="No comparison data yet" icon={Building2} />}
          </div>
        </SectionCard>
      </div>

      {companies.length > 0 && (
        <SectionCard title="Detailed Comparison">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="bg-slate-50 border-b border-slate-100">
                {['Company', 'Products', 'Stock', 'Sales', 'Revenue', 'Profit'].map(h =>
                  <th key={h} className="text-left px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-50">
                {companies.map((c, i) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                        <span className="text-sm font-bold text-slate-800">{c.company_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-sm text-slate-600">{c.product_count}</td>
                    <td className="px-6 py-3.5 text-sm text-slate-600">{c.total_stock}</td>
                    <td className="px-6 py-3.5 text-sm text-slate-600">{c.total_sales}</td>
                    <td className="px-6 py-3.5 text-sm font-bold text-slate-800">{fmt(c.total_revenue)}</td>
                    <td className="px-6 py-3.5 text-sm font-bold text-emerald-600">{fmt(c.total_profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  )
}

// ==================== ABC TAB ====================
function ABCTab({ days }) {
  const [sel, setSel] = useState('')
  const { data: companies } = useQuery({ queryKey: ['companies'], queryFn: () => companiesAPI.getAll().then(r => r.data) })
  const { data, isLoading } = useQuery({ queryKey: ['abc', sel, days], queryFn: () => analyticsAPI.company(sel, days).then(r => r.data), enabled: !!sel })
  const abc = data?.abc_classification || []

  return (
    <div className="space-y-6">
      <SectionCard title="ABC Classification" subtitle="Pareto analysis — top 80% revenue = A, next 15% = B, bottom 5% = C">
        <div className="p-6">
          <p className="text-sm text-slate-500 mb-3">Select a company to analyze:</p>
          <select value={sel} onChange={e => setSel(e.target.value)}
            className="w-full max-w-sm px-4 py-3 rounded-xl border border-slate-200 text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">Choose a company...</option>
            {companies?.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
          </select>
        </div>
      </SectionCard>

      {!sel ? null : isLoading ? <Spinner /> : abc.length === 0 ? (
        <SectionCard><Empty text="No sales data for this company in this period" icon={BarChart3} /></SectionCard>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            {[
              { cat: 'A', label: 'Best Sellers', desc: 'Top 80% revenue', color: 'from-emerald-500 to-emerald-700' },
              { cat: 'B', label: 'Moderate', desc: 'Next 15% revenue', color: 'from-amber-500 to-amber-700' },
              { cat: 'C', label: 'Slow Movers', desc: 'Bottom 5% revenue', color: 'from-red-500 to-red-700' },
            ].map(({ cat, label, desc, color }) => (
              <div key={cat} className={`bg-gradient-to-br ${color} rounded-2xl p-5 text-white relative overflow-hidden`}>
                <div className="absolute top-0 right-0 w-16 h-16 bg-white/10 rounded-full -translate-y-4 translate-x-4" />
                <div className="relative">
                  <p className="text-4xl font-bold">{abc.filter(p => p.category === cat).length}</p>
                  <p className="font-semibold mt-1">{label}</p>
                  <p className="text-white/70 text-xs mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
          <SectionCard title="Product Classification Details">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="bg-slate-50 border-b border-slate-100">
                  {['Product', 'Class', 'Units Sold', 'Revenue', 'Stock', 'Recommendation'].map(h =>
                    <th key={h} className="text-left px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">{h}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-slate-50">
                  {abc.map(p => (
                    <tr key={p.product_id} className="hover:bg-slate-50/70 transition">
                      <td className="px-6 py-3.5 text-sm font-bold text-slate-800">{p.product_name}</td>
                      <td className="px-6 py-3.5"><span className={`px-3 py-1 rounded-lg text-xs font-bold border ${ABC_COLORS[p.category]}`}>{p.category}</span></td>
                      <td className="px-6 py-3.5 text-sm text-slate-600">{p.sold}</td>
                      <td className="px-6 py-3.5 text-sm font-bold text-slate-800">{fmt(p.revenue)}</td>
                      <td className="px-6 py-3.5 text-sm text-slate-600">{p.current_stock}</td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">{p.recommendation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      )}
    </div>
  )
}

// ==================== REORDER TAB ====================
function ReorderTab() {
  const { data: suggestions, isLoading, refetch } = useQuery({ queryKey: ['reorder'], queryFn: () => analyticsAPI.reorderSuggestions().then(r => r.data) })
  const counts = {
    critical: suggestions?.filter(s => s.status === 'critical').length || 0,
    warning: suggestions?.filter(s => s.status === 'warning').length || 0,
    healthy: suggestions?.filter(s => s.status === 'healthy').length || 0,
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Critical', count: counts.critical, color: 'from-red-500 to-red-700', desc: 'Reorder immediately' },
          { label: 'Warning', count: counts.warning, color: 'from-amber-500 to-amber-700', desc: 'Reorder soon' },
          { label: 'Healthy', count: counts.healthy, color: 'from-emerald-500 to-emerald-700', desc: 'Stock is fine' },
        ].map(s => (
          <div key={s.label} className={`bg-gradient-to-br ${s.color} rounded-2xl p-5 text-white relative overflow-hidden`}>
            <div className="absolute top-0 right-0 w-16 h-16 bg-white/10 rounded-full -translate-y-4 translate-x-4" />
            <div className="relative">
              <AlertTriangle className="w-5 h-5 opacity-70 mb-2" />
              <p className="text-4xl font-bold">{s.count}</p>
              <p className="font-semibold mt-1">{s.label}</p>
              <p className="text-white/70 text-xs mt-0.5">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <SectionCard title="AI Reorder Suggestions" subtitle="Based on 30-day sales patterns"
        action={
          <button onClick={() => refetch()} className="p-2 border border-slate-200 rounded-xl text-slate-500 hover:text-blue-600 hover:border-blue-300 transition">
            <RefreshCw className="w-4 h-4" />
          </button>
        }>
        {isLoading ? <Spinner /> : !suggestions?.length ? <Empty text="No products found" /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="bg-slate-50 border-b border-slate-100">
                {['Product', 'Company', 'Stock', 'Current Min', 'AI Suggested', 'Avg Daily', 'Status'].map(h =>
                  <th key={h} className="text-left px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-50">
                {suggestions.map(s => (
                  <tr key={s.product_id} className="hover:bg-slate-50/70 transition">
                    <td className="px-6 py-3.5 text-sm font-bold text-slate-800">{s.product_name}</td>
                    <td className="px-6 py-3.5 text-sm text-slate-500">{s.company_name}</td>
                    <td className="px-6 py-3.5 text-sm font-bold text-slate-800">{s.current_stock}</td>
                    <td className="px-6 py-3.5 text-sm text-slate-500">{s.current_reorder_level}</td>
                    <td className="px-6 py-3.5 text-sm font-bold text-blue-600">{s.suggested_reorder_point}</td>
                    <td className="px-6 py-3.5 text-sm text-slate-500">{s.avg_daily_sales}</td>
                    <td className="px-6 py-3.5">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border
                        ${s.status === 'critical' ? 'bg-red-50 text-red-600 border-red-200' :
                          s.status === 'warning' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                        {s.status.charAt(0).toUpperCase() + s.status.slice(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  )
}

// ==================== MAIN ====================
export default function Analytics() {
  const [tab, setTab] = useState('overview')
  const [period, setPeriod] = useState(30)

  return (
    <Layout>
      <div className="p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Analytics</h1>
            <p className="text-slate-500 text-sm mt-0.5">AI-powered insights for your inventory</p>
          </div>
          {tab !== 'forecast' && (
            <div className="flex bg-white border border-slate-200 rounded-xl p-1 gap-1">
              {PERIODS.map(p => (
                <button key={p.value} onClick={() => setPeriod(p.value)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${period === p.value ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-white border border-slate-200 rounded-2xl p-1.5 w-fit overflow-x-auto">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition whitespace-nowrap
                ${tab === id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
        </div>

        {tab === 'overview' && <OverviewTab days={period} />}
        {tab === 'forecast' && <ForecastTab />}
        {tab === 'compare' && <CompareTab days={period} />}
        {tab === 'abc' && <ABCTab days={period} />}
        {tab === 'reorder' && <ReorderTab />}
      </div>
    </Layout>
  )
}