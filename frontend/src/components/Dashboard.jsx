import React, { useEffect, useState } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer,
} from 'recharts';
import api from '../services/api.js';

const COLORS = ['#146B43', '#1E8F5E', '#C9A227', '#B8860B', '#C0392B', '#5c6b64', '#0B3D2E'];

function StatCard({ label, value, accent }) {
  return (
    <div className="bg-white rounded-2xl border border-pea-ink/10 p-5">
      <p className="text-sm text-pea-ink/50">{label}</p>
      <p className={`font-display text-3xl mt-1 ${accent || 'text-pea-900'}`}>{value}</p>
    </div>
  );
}

function exportToCsv(stats) {
  const rows = [['Leave Category', 'Count'], ...stats.byCategory.map((c) => [c.leave_category, c.count])];
  const csv = rows.map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pea-leave-report.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get('/dashboard').then((res) => setStats(res.data));
  }, []);

  if (!stats) return <div className="p-10 text-center text-pea-700">Loading dashboard…</div>;

  const { totals, byCategory, monthlyTrend } = stats;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex justify-between items-end mb-6 flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl text-pea-900">Leave Dashboard</h1>
          <p className="text-pea-ink/60 mt-1">School-wide leave activity at a glance.</p>
        </div>
        <button
          onClick={() => exportToCsv(stats)}
          className="bg-pea-700 hover:bg-pea-900 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
        >
          Export to Excel (CSV)
        </button>
      </div>

      <div className="grid sm:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Requests" value={totals.total} />
        <StatCard label="Approved" value={totals.approved} accent="text-pea-500" />
        <StatCard label="Rejected" value={totals.rejected} accent="text-pea-red" />
        <StatCard label="Pending" value={totals.pending} accent="text-pea-amber" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-pea-ink/10 p-5">
          <p className="font-medium text-pea-900 mb-3">Leave Type Breakdown</p>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={byCategory} dataKey="count" nameKey="leave_category" outerRadius={100} label>
                {byCategory.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl border border-pea-ink/10 p-5">
          <p className="font-medium text-pea-900 mb-3">Monthly Leave Trend</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Bar dataKey="count" fill="#146B43" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
