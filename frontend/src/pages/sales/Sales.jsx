import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salesAPI, productsAPI } from '../../api/services'
import Layout from '../../components/Layout'
import toast from 'react-hot-toast'
import {
  Plus, ShoppingCart, RefreshCw, X, Loader2,
  TrendingUp, DollarSign, Package, Calendar,
  ArrowUpRight, Zap
} from 'lucide-react'

function formatCurrency(value) {
  if (!value) return '₹0'
  const num = parseFloat(value)
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`
  return `₹${num.toFixed(2)}`
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric'
  })
}

// ==================== RECORD SALE MODAL ====================
function RecordSaleModal({ open, onClose }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState({
    product_id: '',
    quantity_sold: '',
    sale_date: new Date().toISOString().split('T')[0],
  })
  const [errors, setErrors] = useState({})

  const { data: productsData } = useQuery({
    queryKey: ['products-all'],
    queryFn: () => productsAPI.getAll({ page_size: 200 }).then(r => r.data),
    enabled: open,
  })

  const products = productsData?.data || []
  const selectedProduct = products.find(p => p.id === parseInt(form.product_id))

  const validate = () => {
    const e = {}
    if (!form.product_id) e.product_id = 'Please select a product'
    if (!form.quantity_sold || form.quantity_sold <= 0) e.quantity_sold = 'Quantity must be greater than 0'
    if (selectedProduct && parseInt(form.quantity_sold) > selectedProduct.stock)
      e.quantity_sold = `Only ${selectedProduct.stock} units available`
    if (!form.sale_date) e.sale_date = 'Sale date is required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const mutation = useMutation({
    mutationFn: (data) => salesAPI.record(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries(['sales'])
      queryClient.invalidateQueries(['products'])
      queryClient.invalidateQueries(['overview'])
      toast.success(`Sale recorded! Revenue: ${formatCurrency(res.data.revenue)}`)
      setForm({ product_id: '', quantity_sold: '', sale_date: new Date().toISOString().split('T')[0] })
      onClose()
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to record sale'),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return
    mutation.mutate({
      product_id: parseInt(form.product_id),
      quantity_sold: parseInt(form.quantity_sold),
      sale_date: form.sale_date,
    })
  }

  const previewRevenue = selectedProduct && form.quantity_sold
    ? (parseFloat(selectedProduct.price) * parseInt(form.quantity_sold || 0))
    : null
  const previewProfit = selectedProduct && form.quantity_sold
    ? ((parseFloat(selectedProduct.price) - parseFloat(selectedProduct.cost)) * parseInt(form.quantity_sold || 0))
    : null

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="font-bold text-slate-800 text-lg">Record New Sale</h2>
            <p className="text-slate-400 text-xs mt-0.5">Enter the sale details below</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Product</label>
            <select value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value, quantity_sold: '' })}
              className={`w-full px-4 py-3 rounded-xl border text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${errors.product_id ? 'border-red-400' : 'border-slate-200'}`}>
              <option value="">Select a product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id} disabled={p.stock === 0}>
                  {p.product_name} ({p.company_name}) — {p.stock} in stock{p.stock === 0 ? ' [OUT]' : ''}
                </option>
              ))}
            </select>
            {errors.product_id && <p className="mt-1 text-xs text-red-500">{errors.product_id}</p>}
          </div>

          {selectedProduct && (
            <div className="grid grid-cols-3 gap-3 bg-blue-50 border border-blue-100 rounded-xl p-3 text-center">
              <div>
                <p className="text-xs text-blue-400 font-medium">Price</p>
                <p className="text-sm font-bold text-blue-700">{formatCurrency(selectedProduct.price)}</p>
              </div>
              <div>
                <p className="text-xs text-blue-400 font-medium">Stock</p>
                <p className="text-sm font-bold text-blue-700">{selectedProduct.stock} units</p>
              </div>
              <div>
                <p className="text-xs text-blue-400 font-medium">Margin</p>
                <p className="text-sm font-bold text-blue-700">
                  {(((selectedProduct.price - selectedProduct.cost) / selectedProduct.price) * 100).toFixed(1)}%
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Quantity</label>
              <input type="number" min="1" max={selectedProduct?.stock}
                value={form.quantity_sold} onChange={(e) => setForm({ ...form, quantity_sold: e.target.value })}
                placeholder="0"
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${errors.quantity_sold ? 'border-red-400 bg-red-50' : 'border-slate-200'}`} />
              {errors.quantity_sold && <p className="mt-1 text-xs text-red-500">{errors.quantity_sold}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Sale Date</label>
              <input type="date" max={new Date().toISOString().split('T')[0]}
                value={form.sale_date} onChange={(e) => setForm({ ...form, sale_date: e.target.value })}
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${errors.sale_date ? 'border-red-400' : 'border-slate-200'}`} />
              {errors.sale_date && <p className="mt-1 text-xs text-red-500">{errors.sale_date}</p>}
            </div>
          </div>

          {previewRevenue !== null && (
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl p-4">
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-wide mb-3">Sale Preview</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white rounded-xl p-3 text-center">
                  <p className="text-xs text-slate-400 mb-1">Revenue</p>
                  <p className="text-lg font-bold text-slate-800">{formatCurrency(previewRevenue)}</p>
                </div>
                <div className="bg-white rounded-xl p-3 text-center">
                  <p className="text-xs text-slate-400 mb-1">Profit</p>
                  <p className="text-lg font-bold text-emerald-600">{formatCurrency(previewProfit)}</p>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-3 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={mutation.isPending}
              className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded-xl transition flex items-center justify-center gap-2">
              {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Record Sale
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ==================== MAIN SALES PAGE ====================
export default function Sales() {
  const [page, setPage] = useState(1)
  const [saleModal, setSaleModal] = useState(false)

  const { data: salesData, isLoading, refetch } = useQuery({
    queryKey: ['sales', page],
    queryFn: () => salesAPI.history({ page, page_size: 20 }).then(r => r.data),
  })

  const sales = salesData?.data || []
  const total = salesData?.total || 0
  const totalPages = salesData?.total_pages || 1

  const totalRevenue = sales.reduce((s, x) => s + parseFloat(x.revenue || 0), 0)
  const totalProfit = sales.reduce((s, x) => s + parseFloat(x.profit || 0), 0)
  const totalUnits = sales.reduce((s, x) => s + parseInt(x.quantity_sold || 0), 0)

  return (
    <Layout>
      <div className="p-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Sales</h1>
            <p className="text-slate-500 text-sm mt-0.5">{total} total transactions</p>
          </div>
          <button onClick={() => setSaleModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition shadow-sm shadow-blue-200">
            <Plus className="w-4 h-4" />Record Sale
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl p-5 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-8 translate-x-8" />
            <div className="relative">
              <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center mb-3">
                <DollarSign className="w-4 h-4 text-white" />
              </div>
              <p className="text-blue-200 text-sm">Page Revenue</p>
              <p className="text-2xl font-bold mt-0.5">{formatCurrency(totalRevenue)}</p>
            </div>
          </div>
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-2xl p-5 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-8 translate-x-8" />
            <div className="relative">
              <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center mb-3">
                <TrendingUp className="w-4 h-4 text-white" />
              </div>
              <p className="text-emerald-200 text-sm">Page Profit</p>
              <p className="text-2xl font-bold mt-0.5">{formatCurrency(totalProfit)}</p>
            </div>
          </div>
          <div className="bg-gradient-to-br from-violet-500 to-violet-700 rounded-2xl p-5 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-8 translate-x-8" />
            <div className="relative">
              <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center mb-3">
                <Package className="w-4 h-4 text-white" />
              </div>
              <p className="text-violet-200 text-sm">Units Sold</p>
              <p className="text-2xl font-bold mt-0.5">{totalUnits}</p>
            </div>
          </div>
        </div>

        {/* Sales Table */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="font-bold text-slate-800">Sales History</h2>
              <p className="text-slate-400 text-xs mt-0.5">Most recent transactions first</p>
            </div>
            <button onClick={() => refetch()}
              className="p-2 border border-slate-200 rounded-xl text-slate-500 hover:text-blue-600 hover:border-blue-300 transition">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-slate-400 text-sm">Loading sales...</p>
              </div>
            </div>
          ) : sales.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="w-8 h-8 text-slate-400" />
              </div>
              <p className="text-slate-600 font-semibold">No sales recorded yet</p>
              <p className="text-slate-400 text-sm mt-1">Record your first sale to get started</p>
              <button onClick={() => setSaleModal(true)}
                className="mt-4 px-5 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition">
                Record Sale
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      {['Date', 'Product', 'Company', 'Qty', 'Revenue', 'Profit', 'Margin'].map(h => (
                        <th key={h} className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {sales.map((sale) => {
                      const margin = sale.revenue > 0 ? ((sale.profit / sale.revenue) * 100).toFixed(1) : 0
                      return (
                        <tr key={sale.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              </div>
                              <span className="text-sm text-slate-600">{formatDate(sale.sale_date)}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm font-bold text-slate-800">{sale.product_name}</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg border border-blue-100">
                              {sale.company_name}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">{sale.quantity_sold}</span>
                          </td>
                          <td className="px-6 py-4 text-sm font-bold text-slate-800">{formatCurrency(sale.revenue)}</td>
                          <td className="px-6 py-4 text-sm font-bold text-emerald-600">{formatCurrency(sale.profit)}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-xs font-bold px-2.5 py-1 rounded-lg
                                ${margin >= 30 ? 'bg-emerald-50 text-emerald-700' :
                                  margin >= 20 ? 'bg-blue-50 text-blue-700' :
                                  margin >= 10 ? 'bg-amber-50 text-amber-700' :
                                  'bg-red-50 text-red-600'}`}>
                                {margin}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                  <p className="text-sm text-slate-500">Page {page} of {totalPages} · {total} transactions</p>
                  <div className="flex gap-2">
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                      className="px-4 py-2 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition">
                      Previous
                    </button>
                    <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                      className="px-4 py-2 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition">
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <RecordSaleModal open={saleModal} onClose={() => setSaleModal(false)} />
    </Layout>
  )
}