import React, { useMemo, useState } from 'react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const LEAVE_CATEGORIES = [
  'Casual Leave', 'Sick Leave', 'Emergency Leave', 'Annual Leave',
  'Maternity Leave', 'Paternity Leave', 'Hajj Leave', 'Umrah Leave',
  'Bereavement Leave', 'Unpaid Leave', 'Official Duty Leave',
  'Short Leave', 'Other',
];

function isUaeWeekendDay(dateStr) {
  const day = new Date(dateStr).getDay();
  return day === 5 || day === 6;
}

function daysBetweenInclusive(start, end) {
  if (!start || !end) return 0;
  const diff = Math.round((new Date(end) - new Date(start)) / 86400000);
  return diff >= 0 ? diff + 1 : 0;
}

export default function LeaveRequestForm() {
  const { user } = useAuth();
  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    leaveCategory: '',
    leaveStartDate: '',
    rejoinDate: '',
    payStatusRequested: 'paid',
    reason: '',
  });
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const numberOfDays = useMemo(
    () => daysBetweenInclusive(form.leaveStartDate, form.rejoinDate),
    [form.leaveStartDate, form.rejoinDate]
  );

  const spansWeekend = useMemo(() => {
    if (!form.leaveStartDate || !form.rejoinDate) return false;
    const start = new Date(form.leaveStartDate);
    const end = new Date(form.rejoinDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (isUaeWeekendDay(d)) return true;
    }
    return false;
  }, [form.leaveStartDate, form.rejoinDate]);

  // Mirrors backend utils/leaveRules.js so teachers see warnings before submitting.
  const liveWarnings = useMemo(() => {
    const warnings = [];
    if (user?.isProbation) {
      warnings.push('You are on probation — this leave will automatically be recorded as unpaid.');
    }
    if (form.leaveCategory === 'Casual Leave') {
      if (numberOfDays > 2) warnings.push('Casual leave cannot exceed 2 consecutive days.');
      if (spansWeekend) warnings.push('This casual leave spans the Friday/Saturday weekend — it will count as 3 casual leave days.');
    }
    if (form.leaveCategory === 'Sick Leave' && numberOfDays > 3 && files.length === 0) {
      warnings.push('Sick leave longer than 3 days requires a medical certificate to be attached.');
    }
    if (form.leaveCategory === 'Short Leave') {
      warnings.push('Short leave should be requested at least 2 days in advance, and is limited to twice a month.');
    }
    if (form.leaveCategory && form.leaveCategory !== 'Emergency Leave' && form.leaveStartDate === today) {
      warnings.push('Same-day requests are normally only approved for Emergency Leave.');
    }
    return warnings;
  }, [form, numberOfDays, spansWeekend, files, user, today]);

  const requiresCertificate = form.leaveCategory === 'Sick Leave' && numberOfDays > 3;
  const canSubmit =
    form.leaveCategory && form.leaveStartDate && form.rejoinDate && form.reason.trim() && (!requiresCertificate || files.length > 0);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResult(null);
    setSubmitting(true);
    try {
      const data = new FormData();
      Object.entries(form).forEach(([k, v]) => data.append(k, v));
      files.forEach((f) => data.append('attachments', f));

      const res = await api.post('/leave-requests', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data);
      setForm({ leaveCategory: '', leaveStartDate: '', rejoinDate: '', payStatusRequested: 'paid', reason: '' });
      setFiles([]);
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong submitting your request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl text-pea-900">Teacher Leave Request Portal</h1>
        <p className="text-pea-ink/60 mt-1">Submit and track your leave requests electronically.</p>
      </div>

      {result && (
        <div className="mb-6 bg-pea-500/10 border border-pea-500/30 rounded-xl p-4">
          <p className="font-medium text-pea-900">Your leave request has been submitted.</p>
          <p className="text-sm text-pea-ink/70 mt-1">
            A confirmation copy has been emailed to you, HR, and the Principal. You can track its status under
            "My Requests".
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-pea-ink/10 p-6 space-y-6">
        {/* Employee info (read-only, from logged-in account) */}
        <section className="grid grid-cols-2 gap-4 text-sm bg-pea-mist rounded-lg p-4">
          <div><span className="text-pea-ink/50">Staff Name</span><p className="font-medium">{user?.fullName}</p></div>
          <div><span className="text-pea-ink/50">Employee ID</span><p className="font-medium">{user?.employeeId}</p></div>
          <div><span className="text-pea-ink/50">Official Email</span><p className="font-medium">{user?.email}</p></div>
          <div><span className="text-pea-ink/50">Department / Phase</span><p className="font-medium">{user?.department}</p></div>
        </section>

        <section className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Leave Category *</label>
            <select
              required
              value={form.leaveCategory}
              onChange={(e) => update('leaveCategory', e.target.value)}
              className="w-full border border-pea-ink/15 rounded-lg px-3 py-2"
            >
              <option value="">Select leave category…</option>
              {LEAVE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Date of Request</label>
            <input disabled value={today} className="w-full border border-pea-ink/15 rounded-lg px-3 py-2 bg-pea-mist text-pea-ink/60" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Leave Start Date *</label>
            <input
              type="date" required value={form.leaveStartDate}
              onChange={(e) => update('leaveStartDate', e.target.value)}
              className="w-full border border-pea-ink/15 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Date of Joining Back *</label>
            <input
              type="date" required value={form.rejoinDate} min={form.leaveStartDate || undefined}
              onChange={(e) => update('rejoinDate', e.target.value)}
              className="w-full border border-pea-ink/15 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Number of Leave Days</label>
            <input disabled value={numberOfDays || ''} placeholder="Auto-calculated" className="w-full border border-pea-ink/15 rounded-lg px-3 py-2 bg-pea-mist text-pea-ink/60" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Paid or Unpaid</label>
            <select
              value={user?.isProbation ? 'unpaid' : form.payStatusRequested}
              disabled={user?.isProbation}
              onChange={(e) => update('payStatusRequested', e.target.value)}
              className="w-full border border-pea-ink/15 rounded-lg px-3 py-2 disabled:bg-pea-mist disabled:text-pea-ink/60"
            >
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </div>
        </section>

        <div>
          <label className="block text-sm font-medium mb-1">Reason of Absence *</label>
          <textarea
            required rows={4} value={form.reason}
            onChange={(e) => update('reason', e.target.value)}
            className="w-full border border-pea-ink/15 rounded-lg px-3 py-2"
            placeholder="Briefly describe the reason for your leave…"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            Attachment {requiresCertificate && <span className="text-pea-red">(medical certificate required)</span>}
          </label>
          <input
            type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.docx"
            onChange={(e) => setFiles(Array.from(e.target.files))}
            className="w-full text-sm border border-dashed border-pea-ink/20 rounded-lg px-3 py-3"
          />
          <p className="text-xs text-pea-ink/50 mt-1">PDF, JPG, PNG, or DOCX. Used for medical certificates or other supporting documents.</p>
        </div>

        {liveWarnings.length > 0 && (
          <div className="bg-pea-amber/10 border border-pea-amber/30 rounded-lg p-4 space-y-1">
            <p className="text-sm font-medium text-pea-amber">Policy notes</p>
            {liveWarnings.map((w, i) => (
              <p key={i} className="text-sm text-pea-ink/80">• {w}</p>
            ))}
          </div>
        )}

        {error && <p className="text-sm text-pea-red bg-pea-red/5 rounded-md px-3 py-2">{error}</p>}

        <button
          type="submit"
          disabled={!canSubmit || submitting}
          className="w-full bg-pea-700 hover:bg-pea-900 disabled:opacity-50 text-white font-medium rounded-lg py-3 transition-colors"
        >
          {submitting ? 'Submitting…' : 'Submit Leave Request'}
        </button>
      </form>
    </div>
  );
}
