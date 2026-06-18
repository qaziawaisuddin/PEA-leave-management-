// backend/src/utils/leaveRules.js
//
// Encodes PEA's leave regulations as pure, testable functions so the same
// rules can be unit-tested and reused by both the create and review steps.
// Each rule returns a "flag" describing what was detected so the UI/HR can
// see exactly why a request was warned about, rather than silently blocking it.

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetweenInclusive(startDateStr, endDateStr) {
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);
  const diff = Math.round((end - start) / DAY_MS);
  return diff + 1; // inclusive of both the leave start day and the rejoin-eve day
}

// Friday & Saturday are the UAE weekend.
function isUaeWeekendDay(date) {
  const day = new Date(date).getDay(); // 0 = Sun ... 5 = Fri, 6 = Sat
  return day === 5 || day === 6;
}

function spansUaeWeekend(startDateStr, endDateStr) {
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    if (isUaeWeekendDay(d)) return true;
  }
  return false;
}

/**
 * Evaluate a single incoming leave request against PEA's written regulations.
 *
 * @param {object} input
 * @param {string} input.leaveCategory
 * @param {string} input.leaveStartDate   ISO date
 * @param {string} input.rejoinDate       ISO date
 * @param {string} input.dateOfRequest    ISO date
 * @param {boolean} input.isProbation
 * @param {boolean} input.certificateProvided
 * @param {object} input.history          aggregates for this staff member, see below
 * @param {number} input.history.casualDaysUsedThisYear
 * @param {number} input.history.shortLeavesThisMonth
 *
 * @returns {{ numberOfDays: number, effectiveCasualDays: number, payStatusOverride: 'unpaid'|null,
 *             requiresCertificate: boolean, flags: Array<{rule: string, severity: 'info'|'warning'|'blocking', message: string}> }}
 */
function evaluateLeaveRequest(input) {
  const {
    leaveCategory,
    leaveStartDate,
    rejoinDate,
    dateOfRequest,
    isProbation,
    certificateProvided,
    history = { casualDaysUsedThisYear: 0, shortLeavesThisMonth: 0 },
  } = input;

  const flags = [];
  const numberOfDays = Math.max(daysBetweenInclusive(leaveStartDate, rejoinDate), 0);
  let effectiveCasualDays = numberOfDays;
  let payStatusOverride = null;
  let requiresCertificate = false;

  // Rule 5: probation staff are unpaid for any leave.
  if (isProbation) {
    payStatusOverride = 'unpaid';
    flags.push({
      rule: 'PROBATION_UNPAID',
      severity: 'info',
      message: 'Staff member is on probation — leave is automatically recorded as unpaid.',
    });
  }

  if (leaveCategory === 'Casual Leave') {
    // Rule 4: a casual leave that touches the Fri/Sat weekend counts as 3 days.
    if (spansUaeWeekend(leaveStartDate, rejoinDate)) {
      effectiveCasualDays = Math.max(numberOfDays, 3);
      flags.push({
        rule: 'CASUAL_WEEKEND_RULE',
        severity: 'warning',
        message:
          'This casual leave includes a Friday/Saturday weekend, so it will be counted as 3 casual leave days per PEA policy.',
      });
    }

    // Rule 2: casual leave cannot exceed 2 consecutive days.
    if (numberOfDays > 2) {
      flags.push({
        rule: 'CASUAL_MAX_CONSECUTIVE',
        severity: 'warning',
        message: 'Casual leave cannot exceed 2 consecutive days. This request exceeds that limit.',
      });
    }

    // Rule 3: total casual leave cannot exceed 6 days/year.
    const projectedTotal = history.casualDaysUsedThisYear + effectiveCasualDays;
    if (projectedTotal > 6) {
      flags.push({
        rule: 'CASUAL_ANNUAL_CAP',
        severity: 'warning',
        message: `This request would bring total casual leave to ${projectedTotal} days this year, exceeding the 6-day annual cap.`,
      });
    }
  }

  if (leaveCategory === 'Short Leave') {
    // Rule 1: max 2 short leaves/month; 2 short leaves = 1 casual leave.
    if (history.shortLeavesThisMonth + 1 > 2) {
      flags.push({
        rule: 'SHORT_LEAVE_MONTHLY_CAP',
        severity: 'warning',
        message: 'This is more than 2 short leaves this month. Per policy, every 2 short leaves are counted as one casual leave.',
      });
    }
    // Rule 12: short leave must be requested at least 2 days in advance.
    const noticeDays = daysBetweenInclusive(dateOfRequest, leaveStartDate) - 1;
    if (noticeDays < 2) {
      flags.push({
        rule: 'SHORT_LEAVE_NOTICE',
        severity: 'warning',
        message: 'Short leave should be requested at least 2 days before the leave date.',
      });
    }
  }

  // Rule 7: sick leave > 3 days requires a medical certificate.
  if (leaveCategory === 'Sick Leave' && numberOfDays > 3) {
    requiresCertificate = true;
    if (!certificateProvided) {
      flags.push({
        rule: 'SICK_LEAVE_CERTIFICATE_REQUIRED',
        severity: 'blocking',
        message: 'Sick leave longer than 3 days requires a government hospital medical certificate to be attached.',
      });
    }
  }

  // Rule 14: only emergency leave may be approved same-day.
  if (leaveCategory !== 'Emergency Leave' && dateOfRequest === leaveStartDate) {
    flags.push({
      rule: 'SAME_DAY_REQUEST',
      severity: 'warning',
      message: 'Same-day requests are normally only approved for Emergency Leave. HR/Principal discretion applies.',
    });
  }

  // Rule 11: emergency leave applications must be filed the next day if the emergency already occurred.
  if (leaveCategory === 'Emergency Leave' && new Date(dateOfRequest) > new Date(leaveStartDate)) {
    const lodgedDaysAfter = daysBetweenInclusive(leaveStartDate, dateOfRequest) - 1;
    if (lodgedDaysAfter > 1) {
      flags.push({
        rule: 'EMERGENCY_LEAVE_LATE_FILING',
        severity: 'info',
        message: 'This emergency leave is being filed more than a day after it occurred — add an explanation in the reason field.',
      });
    }
  }

  // Rule 6: emergency leave (death of a blood relative) may run up to 15 days.
  if (leaveCategory === 'Emergency Leave' && numberOfDays > 15) {
    flags.push({
      rule: 'EMERGENCY_LEAVE_MAX',
      severity: 'warning',
      message: 'Emergency leave for the death of a blood relative is normally capped at 15 days.',
    });
  }

  // Maternity / Paternity / Hajj / Umrah — special categories, no consecutive-day caps.
  if (['Maternity Leave', 'Paternity Leave', 'Hajj Leave', 'Umrah Leave'].includes(leaveCategory)) {
    flags.push({
      rule: 'SPECIAL_CATEGORY',
      severity: 'info',
      message: `${leaveCategory} is a special category and is exempt from standard casual/short leave day caps.`,
    });
  }

  return {
    numberOfDays,
    effectiveCasualDays,
    payStatusOverride,
    requiresCertificate,
    flags,
  };
}

module.exports = {
  evaluateLeaveRequest,
  daysBetweenInclusive,
  spansUaeWeekend,
};
