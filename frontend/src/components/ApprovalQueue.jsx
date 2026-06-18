import React, { useEffect, useState } from 'react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ApprovalQueue() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({}); // per-request { hrComments, principalComments, decision }
  const [savingId, setSavingId] = useState(null);

  async function load() {
    setLoading(true);
    const res = await api.get('/leave-requests', { params: { status: 'pending' } });
    setRequests(res.data.leaveRequests);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  function updateDraft(id, field, value) {
    setDrafts((d) => ({ ...d, [id]: { ...d[id], [field]: value } }));
  }

  async function submitDecision(id) {
    const draft = drafts[id] || {};
    if (!draft.decision) return;
    setSavingId(id);
    try {
      await api.patch(`/leave-requests/${id}/decision`, {
        decision: draft.decision,
        hrComments: draft.hrComments || '',
        principalComments: draft.principalComments || '',
      });
      setRequests((r) => r.filter((req) => req.id !== id));
    } finally {
      setSavingId(null);
    }
  }

  if (loading) return <div className="p-10 text-center text-pea-700">Loading approvals…</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl text-pea-900">Pending Approvals</h1>
        <p className="text-pea-ink/60 mt-1">{requests.length} request{requests.length !== 1 ? 's' : ''} awaiting a decision.</p>
      </div>

      {requests.length === 0 && (
        <div className="bg-white border border-pea-ink/10 rounded-2xl p-10 text-center text-pea-ink/50">
          No pending leave requests right now.
        </div>
      )}

      <div className="space-y-5">
        {requests.map((req) => {
          const flags = req.flagged_rules || [];
          const draft = drafts[req.id] || {};
          return (
            <div key={req.id} className="bg-white rounded-2xl border border-pea-ink/10 shadow-sm overflow-hidden">
              <div className="bg-pea-mist px-5 py-3 flex justify-between items-center">
                <div>
                  <p className="font-medium text-pea-900">{req.staff_name} <span className="text-pea-ink/50 font-normal">· {req.employee_id}</span></p>
                  <p className="text-sm text-pea-ink/60">{req.leave_category} · {req.number_of_days} day(s) · {req.leave_start_date} → {req.rejoin_date}</p>
                </div>
                <span className="text-xs uppercase tracking-wide bg-pea-amber/15 text-pea-amber px-2.5 py-1 rounded-full">Pending</span>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-sm"><span className="text-pea-ink/50">Reason: </span>{req.reason}</p>

                {flags.length > 0 && (
                  <div className="bg-pea-amber/5 border border-pea-amber/20 rounded-lg p-3 space-y-1">
                    {flags.map((f, i) => (
                      <p key={i} className="text-xs text-pea-ink/75">
                        <span className={`font-semibold ${f.severity === 'blocking' ? 'text-pea-red' : 'text-pea-amber'}`}>
                          {f.severity.toUpperCase()}:
                        </span>{' '}
                        {f.message}
                      </p>
                    ))}
                  </div>
                )}

                {user.role !== 'principal' && (
                  <div>
                    <label className="block text-xs font-medium text-pea-ink/60 mb-1">HR Comments</label>
                    <textarea
                      rows={2}
                      value={draft.hrComments || ''}
                      onChange={(e) => updateDraft(req.id, 'hrComments', e.target.value)}
                      className="w-full border border-pea-ink/15 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-pea-ink/60 mb-1">Principal Decision</label>
                  <div className="flex gap-4 text-sm mb-2">
                    <label className="flex items-center gap-2">
                      <input type="radio" name={`decision-${req.id}`} checked={draft.decision === 'approved'} onChange={() => updateDraft(req.id, 'decision', 'approved')} />
                      Approved
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="radio" name={`decision-${req.id}`} checked={draft.decision === 'rejected'} onChange={() => updateDraft(req.id, 'decision', 'rejected')} />
                      Not Approved
                    </label>
                  </div>
                  <textarea
                    rows={2} placeholder="Principal comments…"
                    value={draft.principalComments || ''}
                    onChange={(e) => updateDraft(req.id, 'principalComments', e.target.value)}
                    className="w-full border border-pea-ink/15 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <button
                  disabled={!draft.decision || savingId === req.id}
                  onClick={() => submitDecision(req.id)}
                  className="bg-pea-700 hover:bg-pea-900 disabled:opacity-50 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
                >
                  {savingId === req.id ? 'Saving…' : 'Record Decision'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
