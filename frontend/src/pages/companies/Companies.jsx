import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { companiesAPI } from '../../api/services'
import Layout from '../../components/Layout'
import toast from 'react-hot-toast'
import { Plus, Search, Building2, RefreshCw, X, Loader2, Tag, Package, Calendar } from 'lucide-react'

const CATEGORIES = ['General', 'Electronics', 'Food & Beverage', 'Ice Cream', 'Clothing', 'Pharmacy', 'Cosmetics', 'Stationery', 'Hardware', 'Dairy', 'Snacks', 'Other']

// Unique color per company based on first letter
const ICON_COLORS = [
  'bg-gradient-to-br from-blue-500 to-blue-700',
  'bg-gradient-to-br from-emerald-500 to-emerald-700',
  'bg-gradient-to-br from-violet-500 to-violet-700',
  'bg-gradient-to-br from-amber-500 to-orange-600',
  'bg-gradient-to-br from-pink-500 to-rose-600',
  'bg-gradient-to-br from-cyan-500 to-teal-600',
  'bg-gradient-to-br from-red-500 to-red-700',
  'bg-gradient-to-br from-indigo-500 to-indigo-700',
  'bg-gradient-to-br from-lime-500 to-green-600',
  'bg-gradient-to-br from-orange-500 to-red-600',
]

const CATEGORY_STYLES = {
  'Electronics':      'bg-blue-50 text-blue-700 border-blue-200',
  'Food & Beverage':  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Ice Cream':        'bg-pink-50 text-pink-700 border-pink-200',
  'Clothing':         'bg-violet-50 text-violet-700 border-violet-200',
  'Pharmacy':         'bg-red-50 text-red-700 border-red-200',
  'Cosmetics':        'bg-rose-50 text-rose-700 border-rose-200',
  'Stationery':       'bg-amber-50 text-amber-700 border-amber-200',
  'Hardware':         'bg-slate-100 text-slate-700 border-slate-200',
  'Dairy':            'bg-sky-50 text-sky-700 border-sky-200',
  'Snacks':           'bg-orange-50 text-orange-700 border-orange-200',
  'General':          'bg-slate-50 text-slate-600 border-slate-200',
  'Other':            'bg-slate-50 text-slate-600 border-slate-200',
}

function getIconColor(name, id) {
  return ICON_COLORS[(id || name.charCodeAt(0)) % ICON_COLORS.length]
}

// ==================== ADD COMPANY MODAL ====================
function CompanyModal({ open, onClose }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState({ company_name: '', category: 'General', description: '' })
  const [errors, setErrors] = useState({})

  const mutation = useMutation({
    mutationFn: (data) => companiesAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['companies'])
      toast.success('Company added successfully!')
      setForm({ company_name: '', category: 'General', description: '' })
      onClose()
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to add company'),
  })

  const validate = () => {
    const e = {}
    if (!form.company_name.trim()) e.company_name = 'Company name is required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return
    mutation.mutate(form)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="font-bold text-slate-800 text-lg">Add New Company</h2>
            <p className="text-slate-400 text-xs mt-0.5">Register a new brand or company</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Company Name</label>
            <input type="text" value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              placeholder="e.g. Samsung, Nestlé, Nike"
              className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400
                focus:outline-none focus:ring-2 focus:ring-blue-500 transition
                ${errors.company_name ? 'border-red-400 bg-red-50' : 'border-slate-200'}`} />
            {errors.company_name && <p className="mt-1 text-xs text-red-500">{errors.company_name}</p>}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Description <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Brief description of the company..."
              rows={3}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 placeholder-slate-400
                focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none" />
          </div>

          {/* Preview */}
          {form.company_name && (
            <div className="bg-slate-50 rounded-xl p-4 flex items-center gap-3">
              <div className={`w-10 h-10 ${getIconColor(form.company_name, 0)} rounded-xl flex items-center justify-center shrink-0`}>
                <span className="text-white font-bold">{form.company_name.charAt(0).toUpperCase()}</span>
              </div>
              <div>
                <p className="font-semibold text-slate-800 text-sm">{form.company_name}</p>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium border ${CATEGORY_STYLES[form.category] || CATEGORY_STYLES['General']}`}>
                  <Tag className="w-3 h-3" />{form.category}
                </span>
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
              Add Company
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ==================== MAIN PAGE ====================
export default function Companies() {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [addModal, setAddModal] = useState(false)

  const { data: companies, isLoading, refetch } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesAPI.getAll().then(r => r.data),
  })

  const filtered = companies?.filter((c) => {
    const matchSearch = c.company_name.toLowerCase().includes(search.toLowerCase()) ||
      c.category.toLowerCase().includes(search.toLowerCase())
    const matchCategory = !categoryFilter || c.category === categoryFilter
    return matchSearch && matchCategory
  }) || []

  const uniqueCategories = [...new Set(companies?.map(c => c.category) || [])]

  return (
    <Layout>
      <div className="p-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Companies</h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {companies?.length || 0} compan{companies?.length !== 1 ? 'ies' : 'y'} registered
            </p>
          </div>
          <button onClick={() => setAddModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition shadow-sm shadow-blue-200">
            <Plus className="w-4 h-4" />Add Company
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <Building2 className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{companies?.length || 0}</p>
              <p className="text-slate-400 text-xs">Total Companies</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 bg-violet-50 rounded-xl flex items-center justify-center">
              <Tag className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{uniqueCategories.length}</p>
              <p className="text-slate-400 text-xs">Categories</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <Package className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{filtered.length}</p>
              <p className="text-slate-400 text-xs">Showing</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or category..."
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm
                  focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 placeholder-slate-400" />
            </div>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Categories</option>
              {uniqueCategories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <button onClick={() => refetch()}
              className="p-2.5 border border-slate-200 rounded-xl text-slate-500 hover:text-blue-600 hover:border-blue-300 transition">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Companies Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-slate-400 text-sm">Loading companies...</p>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Building2 className="w-8 h-8 text-slate-400" />
              </div>
              <p className="text-slate-600 font-semibold">No companies found</p>
              <p className="text-slate-400 text-sm mt-1">{search ? 'Try a different search term' : 'Add your first company to get started'}</p>
              {!search && (
                <button onClick={() => setAddModal(true)}
                  className="mt-4 px-5 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition">
                  Add Company
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((company) => {
              const iconColor = getIconColor(company.company_name, company.id)
              const catStyle = CATEGORY_STYLES[company.category] || CATEGORY_STYLES['General']
              return (
                <div key={company.id}
                  className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden group">

                  {/* Card top accent */}
                  <div className={`h-1.5 ${iconColor}`} />

                  <div className="p-6">
                    {/* Icon + Name */}
                    <div className="flex items-start gap-4 mb-4">
                      <div className={`w-14 h-14 ${iconColor} rounded-2xl flex items-center justify-center shrink-0 shadow-sm`}>
                        <span className="text-white font-bold text-xl">
                          {company.company_name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0 pt-1">
                        <h3 className="font-bold text-slate-800 text-base truncate">{company.company_name}</h3>
                        <span className={`inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${catStyle}`}>
                          <Tag className="w-3 h-3" />
                          {company.category}
                        </span>
                      </div>
                    </div>

                    {/* Description */}
                    {company.description ? (
                      <p className="text-slate-500 text-sm leading-relaxed line-clamp-2 mb-4">{company.description}</p>
                    ) : (
                      <p className="text-slate-300 text-sm italic mb-4">No description added</p>
                    )}

                    {/* Footer */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                      <div className="flex items-center gap-1.5 text-slate-400 text-xs">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(company.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short', year: 'numeric'
                        })}
                      </div>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${iconColor} text-white`}>
                        ID #{company.id}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <CompanyModal open={addModal} onClose={() => setAddModal(false)} />
    </Layout>
  )
}