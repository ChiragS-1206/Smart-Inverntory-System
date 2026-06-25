import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import toast from 'react-hot-toast'
import { Eye, EyeOff, Package, Loader2, CheckCircle2, XCircle } from 'lucide-react'

const passwordRules = [
  { label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { label: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { label: 'One number', test: (v) => /\d/.test(v) },
  { label: 'One special character', test: (v) => /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(v) },
]

export default function Register() {
  const { register, loading } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    shop_name: '',
    owner_name: '',
    email: '',
    password: '',
    location: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [showRules, setShowRules] = useState(false)

  const validate = () => {
    const e = {}
    if (!form.shop_name.trim()) e.shop_name = 'Shop name is required'
    if (!form.owner_name.trim()) e.owner_name = 'Owner name is required'
    if (!form.email) e.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email address'
    if (!form.password) e.password = 'Password is required'
    else if (!passwordRules.every((r) => r.test(form.password)))
      e.password = 'Password does not meet requirements'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    const result = await register(form)
    if (result.success) {
      toast.success('Account created! Please login.')
      navigate('/login')
    } else {
      toast.error(result.message)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-blue-700 flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-96 h-96 bg-blue-400 rounded-full -translate-x-1/2 -translate-y-1/2" />
          <div className="absolute bottom-0 right-0 w-80 h-80 bg-blue-900 rounded-full translate-x-1/4 translate-y-1/4" />
        </div>

        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center">
            <Package className="w-6 h-6 text-blue-700" />
          </div>
          <span className="text-white font-bold text-xl tracking-tight">SmartInventory</span>
        </div>

        <div className="relative">
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Start managing your<br />
            <span className="text-blue-200">inventory for free.</span>
          </h1>
          <p className="text-blue-200 text-lg leading-relaxed">
            Join shop owners who use AI-powered insights to never run out of stock again.
          </p>

          <div className="mt-10 space-y-4">
            {[
              { icon: '📦', text: 'Track products across multiple brands' },
              { icon: '🤖', text: 'AI predicts when to reorder' },
              { icon: '📊', text: 'Real-time profit & revenue analytics' },
              { icon: '🔔', text: 'Instant low stock alerts' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3">
                <span className="text-xl">{item.icon}</span>
                <span className="text-blue-100">{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-blue-300 text-sm">
          Already have an account?{' '}
          <Link to="/login" className="text-white font-semibold hover:underline">
            Sign in here
          </Link>
        </div>
      </div>

      {/* Right Panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 overflow-y-auto">
        <div className="w-full max-w-md py-8">

          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-blue-700 rounded-xl flex items-center justify-center">
              <Package className="w-6 h-6 text-white" />
            </div>
            <span className="text-blue-700 font-bold text-xl">SmartInventory</span>
          </div>

          <div className="mb-8">
            <h2 className="text-3xl font-bold text-slate-800">Create your account</h2>
            <p className="text-slate-500 mt-2">Set up your shop in under a minute</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Shop Name */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Shop Name</label>
              <input
                type="text"
                value={form.shop_name}
                onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
                placeholder="e.g. Ahmed Electronics"
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 bg-white
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition
                  ${errors.shop_name ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}
              />
              {errors.shop_name && <p className="mt-1 text-sm text-red-500">{errors.shop_name}</p>}
            </div>

            {/* Owner Name */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Owner Name</label>
              <input
                type="text"
                value={form.owner_name}
                onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                placeholder="Your full name"
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 bg-white
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition
                  ${errors.owner_name ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}
              />
              {errors.owner_name && <p className="mt-1 text-sm text-red-500">{errors.owner_name}</p>}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 bg-white
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition
                  ${errors.email ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}
              />
              {errors.email && <p className="mt-1 text-sm text-red-500">{errors.email}</p>}
            </div>

            {/* Location (optional) */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Location <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Delhi, India"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 placeholder-slate-400 bg-white
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  onFocus={() => setShowRules(true)}
                  placeholder="Create a strong password"
                  className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 bg-white pr-12
                    focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition
                    ${errors.password ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-sm text-red-500">{errors.password}</p>}

              {/* Password rules */}
              {showRules && (
                <div className="mt-3 p-3 bg-slate-100 rounded-xl space-y-1.5">
                  {passwordRules.map((rule) => {
                    const passed = rule.test(form.password)
                    return (
                      <div key={rule.label} className="flex items-center gap-2">
                        {passed
                          ? <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                          : <XCircle className="w-4 h-4 text-slate-400 shrink-0" />}
                        <span className={`text-xs ${passed ? 'text-green-600' : 'text-slate-500'}`}>
                          {rule.label}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400
                text-white font-semibold rounded-xl transition flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating account...
                </>
              ) : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-slate-500 mt-6 text-sm">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-700 font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}