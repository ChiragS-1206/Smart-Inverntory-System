import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { productsAPI, companiesAPI } from '../../api/services'
import Layout from '../../components/Layout'
import toast from 'react-hot-toast'
import {
  Plus, Search, Edit2, Trash2, Package,
  AlertTriangle, RefreshCw, X, Loader2,
  TrendingUp, ShoppingBag, Zap
} from 'lucide-react'

function formatCurrency(value) {
  if (!value) return '₹0'
  const num = parseFloat(value)
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`
  return `₹${num.toFixed(2)}`
}

function StockBadge({ stock, reorderLevel }) {
  if (stock === 0) return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-600 text-xs font-semibold rounded-lg">
      <span className="w-1.5 h-1.5 bg-red-500 rounded-full" />Out of Stock
    </span>
  )
  if (stock <= reorderLevel) return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 text-amber-600 text-xs font-semibold rounded-lg">
      <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse" />Low Stock
    </span>
  )
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-100 text-emerald-600 text-xs font-semibold rounded-lg">
      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />In Stock
    </span>
  )
}

// ==================== PRODUCT MODAL ====================
function ProductModal({ open, onClose, product, companies }) {
  const queryClient = useQueryClient()
  const isEdit = !!product

  const [form, setForm] = useState({
    company_id: product?.company_id || '',
    product_name: product?.product_name || '',
    product_type: product?.product_type || 'General',
    stock: product?.stock ?? '',
    price: product?.price ?? '',
    cost: product?.cost ?? '',
    reorder_level: product?.reorder_level ?? 10,
  })
  const [errors, setErrors] = useState({})

  const validate = () => {
    const e = {}
    if (!form.company_id) e.company_id = 'Company is required'
    if (!form.product_name.trim()) e.product_name = 'Product name is required'
    if (form.stock === '' || form.stock < 0) e.stock = 'Stock must be 0 or more'
    if (!form.price || form.price <= 0) e.price = 'Price must be greater than 0'
    if (form.cost === '' || form.cost < 0) e.cost = 'Cost must be 0 or more'
    if (parseFloat(form.price) <= parseFloat(form.cost)) e.price = 'Price must be greater than cost'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const createMutation = useMutation({
    mutationFn: (data) => productsAPI.create(data),
    onSuccess: () => { queryClient.invalidateQueries(['products']); toast.success('Product created!'); onClose() },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to create product'),
  })

  const updateMutation = useMutation({
    mutationFn: (data) => productsAPI.update(product.id, data),
    onSuccess: () => { queryClient.invalidateQueries(['products']); toast.success('Product updated!'); onClose() },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to update product'),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return
    const payload = {
      ...form,
      company_id: parseInt(form.company_id),
      stock: parseInt(form.stock),
      price: parseFloat(form.price),
      cost: parseFloat(form.cost),
      reorder_level: parseInt(form.reorder_level),
    }
    isEdit ? updateMutation.mutate(payload) : createMutation.mutate(payload)
  }

  const loading = createMutation.isPending || updateMutation.isPending
  const margin = form.price && form.cost && parseFloat(form.price) > parseFloat(form.cost)
    ? (((parseFloat(form.price) - parseFloat(form.cost)) / parseFloat(form.price)) * 100).toFixed(1)
    : null

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="font-bold text-slate-800 text-lg">{isEdit ? 'Edit Product' : 'Add New Product'}</h2>
            <p className="text-slate-400 text-xs mt-0.5">{isEdit ? 'Update product details' : 'Fill in the product information'}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Company / Brand</label>
            <select value={form.company_id} onChange={(e) => setForm({ ...form, company_id: e.target.value })}
              className={`w-full px-4 py-3 rounded-xl border text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${errors.company_id ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}>
              <option value="">Select a company</option>
              {companies?.map((c) => <option key={c.id} value={c.id}>{c.company_name}</option>)}
            </select>
            {errors.company_id && <p className="mt-1 text-xs text-red-500">{errors.company_id}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Product Name</label>
              <input type="text" value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                placeholder="e.g. Samsung TV 43 inch"
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${errors.product_name ? 'border-red-400 bg-red-50' : 'border-slate-200'}`} />
              {errors.product_name && <p className="mt-1 text-xs text-red-500">{errors.product_name}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Product Type</label>
              <input type="text" value={form.product_type} onChange={(e) => setForm({ ...form, product_type: e.target.value })}
                placeholder="e.g. Electronics"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Stock Quantity</label>
              <input type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })}
                placeholder="0"
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${errors.stock ? 'border-red-400 bg-red-50' : 'border-slate-200'}`} />
              {errors.stock && <p className="mt-1 text-xs text-red-500">{errors.stock}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Reorder Level</label>
              <input type="number" min="0" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
                placeholder="10"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Selling Price (₹)</label>
              <input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="0.00"
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${errors.price ? 'border-red-400 bg-red-50' : 'border-slate-200'}`} />
              {errors.price && <p className="mt-1 text-xs text-red-500">{errors.price}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Cost Price (₹)</label>
              <input type="number" min="0" step="0.01" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })}
                placeholder="0.00"
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${errors.cost ? 'border-red-400 bg-red-50' : 'border-slate-200'}`} />
              {errors.cost && <p className="mt-1 text-xs text-red-500">{errors.cost}</p>}
            </div>
          </div>

          {/* Margin preview */}
          {margin && (
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700 text-sm font-semibold">Profit Margin</span>
              </div>
              <div className="text-right">
                <span className="text-emerald-700 font-bold">₹{(parseFloat(form.price) - parseFloat(form.cost)).toFixed(2)}</span>
                <span className="text-emerald-500 text-sm ml-2">({margin}%)</span>
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-3 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded-xl transition flex items-center justify-center gap-2">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Add Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ==================== DELETE MODAL ====================
function DeleteModal({ open, onClose, product, onConfirm, loading }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6">
        <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Trash2 className="w-7 h-7 text-red-500" />
        </div>
        <h2 className="text-lg font-bold text-slate-800 text-center">Delete Product?</h2>
        <p className="text-slate-500 text-sm text-center mt-2">
          Are you sure you want to delete <span className="font-semibold text-slate-700">"{product?.product_name}"</span>?
          This will also remove all associated sales history.
        </p>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-3 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition">Cancel</button>
          <button onClick={onConfirm} disabled={loading}
            className="flex-1 py-3 bg-red-500 hover:bg-red-600 disabled:bg-red-300 text-white font-semibold rounded-xl transition flex items-center justify-center gap-2">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}

// ==================== MAIN PAGE ====================
export default function Products() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [companyFilter, setCompanyFilter] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [addModal, setAddModal] = useState(false)
  const [editProduct, setEditProduct] = useState(null)
  const [deleteProduct, setDeleteProduct] = useState(null)

  const { data: productsData, isLoading, refetch } = useQuery({
    queryKey: ['products', page, search, companyFilter, lowStockOnly],
    queryFn: () => productsAPI.getAll({ page, page_size: 20, search: search || undefined, company_id: companyFilter || undefined, low_stock_only: lowStockOnly || undefined }).then(r => r.data),
  })

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesAPI.getAll().then(r => r.data),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => productsAPI.delete(id),
    onSuccess: () => { queryClient.invalidateQueries(['products']); toast.success('Product deleted!'); setDeleteProduct(null) },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to delete'),
  })

  const products = productsData?.data || []
  const total = productsData?.total || 0
  const totalPages = productsData?.total_pages || 1

  const outOfStock = products.filter(p => p.stock === 0).length
  const lowStock = products.filter(p => p.stock > 0 && p.stock <= p.reorder_level).length

  return (
    <Layout>
      <div className="p-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Products</h1>
            <p className="text-slate-500 text-sm mt-0.5">{total} products total</p>
          </div>
          <button onClick={() => setAddModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition shadow-sm shadow-blue-200">
            <Plus className="w-4 h-4" />Add Product
          </button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{total}</p>
              <p className="text-slate-400 text-xs">Total Products</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{lowStock}</p>
              <p className="text-slate-400 text-xs">Low Stock</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
              <Zap className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{outOfStock}</p>
              <p className="text-slate-400 text-xs">Out of Stock</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                placeholder="Search products..."
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 placeholder-slate-400" />
            </div>
            <select value={companyFilter} onChange={(e) => { setCompanyFilter(e.target.value); setPage(1) }}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Companies</option>
              {companies?.map((c) => <option key={c.id} value={c.id}>{c.company_name}</option>)}
            </select>
            <button onClick={() => { setLowStockOnly(!lowStockOnly); setPage(1) }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition
                ${lowStockOnly ? 'bg-amber-50 border-amber-300 text-amber-700' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}>
              <AlertTriangle className="w-4 h-4" />Low Stock
            </button>
            <button onClick={() => refetch()}
              className="p-2.5 border border-slate-200 rounded-xl text-slate-500 hover:text-blue-600 hover:border-blue-300 transition">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-slate-400 text-sm">Loading products...</p>
              </div>
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Package className="w-8 h-8 text-slate-400" />
              </div>
              <p className="text-slate-600 font-semibold">No products found</p>
              <p className="text-slate-400 text-sm mt-1">{search || companyFilter || lowStockOnly ? 'Try adjusting your filters' : 'Add your first product to get started'}</p>
              {!search && !companyFilter && !lowStockOnly && (
                <button onClick={() => setAddModal(true)}
                  className="mt-4 px-5 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition">
                  Add Product
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Product</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Company</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Stock Level</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Price</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Cost</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Margin</th>
                      <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                      <th className="text-right px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {products.map((product) => {
                      const margin = product.price > 0 ? (((product.price - product.cost) / product.price) * 100).toFixed(1) : 0
                      const stockPct = product.reorder_level > 0 ? Math.min((product.stock / (product.reorder_level * 3)) * 100, 100) : 100
                      const isOut = product.stock === 0
                      const isLow = product.stock > 0 && product.stock <= product.reorder_level
                      return (
                        <tr key={product.id} className="hover:bg-slate-50/70 transition group">
                          <td className="px-6 py-4">
                            <p className="text-sm font-bold text-slate-800">{product.product_name}</p>
                            <p className="text-xs text-slate-400 mt-0.5">{product.product_type}</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg border border-blue-100">
                              {product.company_name}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div>
                                <p className="text-sm font-bold text-slate-800">{product.stock}</p>
                                <p className="text-xs text-slate-400">min: {product.reorder_level}</p>
                              </div>
                              <div className="w-16">
                                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full ${isOut ? 'bg-red-500 w-0' : isLow ? 'bg-amber-400' : 'bg-emerald-500'}`}
                                    style={{ width: `${stockPct}%` }} />
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm font-bold text-slate-800">{formatCurrency(product.price)}</td>
                          <td className="px-6 py-4 text-sm text-slate-500">{formatCurrency(product.cost)}</td>
                          <td className="px-6 py-4">
                            <span className={`text-sm font-bold ${parseFloat(margin) >= 30 ? 'text-emerald-600' : parseFloat(margin) >= 20 ? 'text-blue-600' : 'text-amber-600'}`}>
                              {margin}%
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <StockBadge stock={product.stock} reorderLevel={product.reorder_level} />
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition">
                              <button onClick={() => setEditProduct(product)}
                                className="p-2 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-lg transition">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button onClick={() => setDeleteProduct(product)}
                                className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition">
                                <Trash2 className="w-4 h-4" />
                              </button>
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
                  <p className="text-sm text-slate-500">Page {page} of {totalPages} · {total} products</p>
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

      <ProductModal open={addModal} onClose={() => setAddModal(false)} companies={companies} />
      <ProductModal key={editProduct?.id} open={!!editProduct} onClose={() => setEditProduct(null)} product={editProduct} companies={companies} />
      <DeleteModal open={!!deleteProduct} onClose={() => setDeleteProduct(null)} product={deleteProduct}
        onConfirm={() => deleteMutation.mutate(deleteProduct?.id)} loading={deleteMutation.isPending} />
    </Layout>
  )
}