import React from 'react';

const REGULATIONS = [
  { text: 'Short leaves can be availed only twice a month. Two short leaves will be counted as one casual leave.', tone: 'info' },
  { text: 'Casual leaves cannot exceed more than 2 consecutive days.', tone: 'warning' },
  { text: 'Total casual leaves cannot exceed 6 days in a year.', tone: 'warning' },
  { text: 'If casual leave is taken with weekends (Friday and Saturday), 3 casual leaves will be counted.', tone: 'warning' },
  { text: 'During probation, all leave is without pay.', tone: 'info' },
  { text: 'Emergency leave of up to 15 days due to death of blood relatives may be allowed.', tone: 'info' },
  { text: 'After one year of service, sick leave: 15 days full pay, 30 days half pay — subject to government hospital certificate.', tone: 'info' },
  { text: 'Maternity leave: full pay after completion of one year of service; before one year, 45 days half pay.', tone: 'info' },
  { text: 'After 3 late arrivals, one full day\u2019s salary may be deducted.', tone: 'warning' },
  { text: 'Early leave requests must be submitted at least 6 hours before departure.', tone: 'warning' },
  { text: 'Leave applications must be submitted the next day after leave if an emergency occurred.', tone: 'info' },
  { text: 'Short leave requests should be submitted at least 2 days in advance.', tone: 'warning' },
  { text: 'Staff must punch in and punch out; otherwise they may be marked absent.', tone: 'warning' },
  { text: 'Only emergency leave may be approved on the same day.', tone: 'warning' },
];

const TONE_STYLES = {
  info: 'border-pea-500/30 bg-pea-500/5',
  warning: 'border-pea-amber/40 bg-pea-amber/5',
};

export default function RegulationsPanel() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl text-pea-900">PEA Leave Regulations</h1>
        <p className="text-pea-ink/60 mt-1">Official leave policy for all teaching and administrative staff.</p>
      </div>

      <div className="ledger-bg rounded-2xl border border-pea-ink/10 p-2 sm:p-4">
        <ol className="space-y-3">
          {REGULATIONS.map((rule, i) => (
            <li
              key={i}
              className={`flex gap-4 items-start rounded-xl border p-4 ${TONE_STYLES[rule.tone]}`}
            >
              <span className="font-display text-pea-700 text-lg w-7 shrink-0">{i + 1}.</span>
              <p className="text-sm text-pea-ink/85 leading-relaxed">{rule.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
