import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-pea-mist flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-pea-700/10 p-8">
        <div className="text-center mb-6">
          <img src="/pea-logo-placeholder.svg" alt="PEA Logo" className="w-16 h-16 mx-auto mb-3" />
          <h1 className="font-display text-2xl text-pea-900">Pakistan Education Academy</h1>
          <p className="text-sm text-pea-ink/60 mt-1">Sign in to the Leave Management Portal</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-pea-ink mb-1">Official email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-pea-ink/15 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pea-500"
              placeholder="you@pea.ae"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-pea-ink mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-pea-ink/15 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-pea-500"
              placeholder="••••••••"
            />
          </div>

          {error && <p className="text-sm text-pea-red bg-pea-red/5 rounded-md px-3 py-2">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-pea-700 hover:bg-pea-900 text-white font-medium rounded-lg py-2.5 transition-colors disabled:opacity-60"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-xs text-pea-ink/50 text-center mt-6">
          Accounts are provisioned by School Administration. Contact HR if you need access.
        </p>
      </div>
    </div>
  );
}
