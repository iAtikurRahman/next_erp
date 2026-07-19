import db from "./db_connec";

async function syncSingleDate(loan_id, formattedDate) {
  // Get total allocation for this loan+date
  const [allocRows] = await db.execute(
    `SELECT COALESCE(SUM(loan_amount), 0) AS total_allocation
     FROM loan_allocation
     WHERE loan_id = ? AND loan_allocation_date = ? AND is_deleted = 0`,
    [loan_id, formattedDate]
  );
  const dayWiseTotalAllocation = Math.round(parseFloat(allocRows[0]?.total_allocation || 0) * 100) / 100;

  // Get total repayment for this loan+date
  const [repayRows] = await db.execute(
    `SELECT COALESCE(SUM(paid_amount), 0) AS total_repayment
     FROM loan_repayment
     WHERE loan_id = ? AND payment_date = ? AND is_deleted = 0`,
    [loan_id, formattedDate]
  );
  const dayWiseTotalRepayment = Math.round(parseFloat(repayRows[0]?.total_repayment || 0) * 100) / 100;

  // Get previous day's remaining amount for this loan
  const [prevRows] = await db.execute(
    `SELECT day_wise_remainig_loan_amount
     FROM loan_cc_interest
     WHERE loan_id = ? AND interest_date < ? AND is_deleted = 0
     ORDER BY interest_date DESC LIMIT 1`,
    [loan_id, formattedDate]
  );
  const prevRemaining = parseFloat(prevRows[0]?.day_wise_remainig_loan_amount || 0);

  // Get loan's interest_rate, yearly_day_count and outstanding_loan_amount
  const [loanRows] = await db.execute(
    `SELECT interest_rate, yearly_day_count, outstanding_loan_amount FROM loan WHERE id = ? AND is_deleted = 0`,
    [loan_id]
  );
  const interestRate = parseFloat(loanRows[0]?.interest_rate || 0);
  const dayCount = parseFloat(loanRows[0]?.yearly_day_count) || 365;
  const outstandingLoanAmount = parseFloat(loanRows[0]?.outstanding_loan_amount || 0);

  // Check if this date is the first (or a new first) entry for this loan
  const [minDateRows] = await db.execute(
    `SELECT MIN(interest_date) AS first_date FROM loan_cc_interest WHERE loan_id = ? AND is_deleted = 0`,
    [loan_id]
  );
  const firstDate = minDateRows[0]?.first_date;
  const isFirstDate = !firstDate || formattedDate <= firstDate;

  // Calculate remaining: for first date add outstanding_loan_amount, for subsequent dates don't
  const dayWiseRemaining = isFirstDate
    ? Math.round((dayWiseTotalAllocation - dayWiseTotalRepayment + prevRemaining + outstandingLoanAmount) * 100) / 100
    : Math.round((dayWiseTotalAllocation - dayWiseTotalRepayment + prevRemaining) * 100) / 100;
  // Daily interest = (remaining * rate / 100) / yearly_day_count
  const dateWiseInterest = interestRate > 0 && dayWiseRemaining > 0
    ? +(dayWiseRemaining * (interestRate / 100) / dayCount)
    : 0;

  // Check if any row exists for this loan+date (including soft-deleted)
  const [existing] = await db.execute(
    `SELECT id FROM loan_cc_interest
     WHERE loan_id = ? AND interest_date = ? LIMIT 1`,
    [loan_id, formattedDate]
  );

  if (existing.length > 0) {
    await db.execute(
      `UPDATE loan_cc_interest SET
         day_wise_total_allocation = ?,
         day_wise_total_repayment = ?,
         day_wise_remainig_loan_amount = ?,
         date_wise_interest_amount = ?,
         is_deleted = 0,
         updated_at = NOW()
       WHERE id = ?`,
      [dayWiseTotalAllocation, dayWiseTotalRepayment, dayWiseRemaining, dateWiseInterest, existing[0].id]
    );
  } else {
    await db.execute(
      `INSERT INTO loan_cc_interest
       (loan_id, interest_date, day_wise_total_allocation, day_wise_total_repayment, day_wise_remainig_loan_amount, date_wise_interest_amount, is_deleted, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 1, 1, NOW(), NOW())`,
      [loan_id, formattedDate, dayWiseTotalAllocation, dayWiseTotalRepayment, dayWiseRemaining, dateWiseInterest]
    );
  }
}

function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function fillGaps(loan_id, existingDates) {
  if (existingDates.length < 2) return;
  for (let i = 0; i < existingDates.length - 1; i++) {
    const curr = new Date(existingDates[i].interest_date + "T00:00:00");
    const next = new Date(existingDates[i + 1].interest_date + "T00:00:00");
    const diffDays = Math.floor((next - curr) / (1000 * 60 * 60 * 24));
    for (let d = 1; d < diffDays; d++) {
      const gapDate = new Date(curr);
      gapDate.setDate(gapDate.getDate() + d);
      await syncSingleDate(loan_id, toDateStr(gapDate));
    }
  }
}

export async function syncLoanInterest(loan_id, interest_date) {
  try {
    if (!loan_id || !interest_date) return;

    const formattedDate = interest_date.split("T")[0] || interest_date;

    // Check existing entries for this loan
    const [existingDates] = await db.execute(
      `SELECT DISTINCT interest_date FROM loan_cc_interest
       WHERE loan_id = ? AND is_deleted = 0
       ORDER BY interest_date ASC`,
      [loan_id]
    );

    // If first entry, loan has start_date and outstanding_loan_amount > 0,
    // back-fill from start_date as the first entry
    if (existingDates.length === 0) {
      const [loanInfo] = await db.execute(
        `SELECT start_date, outstanding_loan_amount FROM loan WHERE id = ? AND is_deleted = 0`,
        [loan_id]
      );
      const loanStartDate = loanInfo[0]?.start_date
        ? (loanInfo[0].start_date.split("T")[0] || loanInfo[0].start_date)
        : null;
      const loanOutstanding = parseFloat(loanInfo[0]?.outstanding_loan_amount || 0);

      if (loanStartDate && loanOutstanding > 0 && formattedDate > loanStartDate) {
        // Sync start_date first (isFirstDate=true → gets outstandingLoanAmount)
        await syncSingleDate(loan_id, loanStartDate);

        // Fill gaps from start_date+1 up to current_date-1
        const start = new Date(loanStartDate + "T00:00:00");
        const currD = new Date(formattedDate + "T00:00:00");
        const diffDays = Math.floor((currD - start) / (1000 * 60 * 60 * 24));
        for (let d = 1; d < diffDays; d++) {
          const gapDate = new Date(start);
          gapDate.setDate(gapDate.getDate() + d);
          await syncSingleDate(loan_id, toDateStr(gapDate));
        }
      }
    }

    // 1. Fill gaps between existing entries (so prevRemaining chain is complete)
    const [existingDates2] = await db.execute(
      `SELECT DISTINCT interest_date FROM loan_cc_interest
       WHERE loan_id = ? AND is_deleted = 0
       ORDER BY interest_date ASC`,
      [loan_id]
    );
    await fillGaps(loan_id, existingDates2);

    // 2. Fill gaps between the last entry before current date and current date
    const lastEntry = existingDates2.length > 0
      ? existingDates2[existingDates2.length - 1].interest_date
      : null;
    if (lastEntry && formattedDate > lastEntry) {
      const lastDate = new Date(lastEntry + "T00:00:00");
      const currDate = new Date(formattedDate + "T00:00:00");
      const diffDays = Math.floor((currDate - lastDate) / (1000 * 60 * 60 * 24));
      for (let d = 1; d < diffDays; d++) {
        const gapDate = new Date(lastDate);
        gapDate.setDate(gapDate.getDate() + d);
        await syncSingleDate(loan_id, toDateStr(gapDate));
      }
    }

    // 3. Sync the current date (now its prevRemaining comes from a complete chain)
    await syncSingleDate(loan_id, formattedDate);

    // 4. Sync all future dates that have entries (cascade update)
    const [futureDates] = await db.execute(
      `SELECT interest_date FROM loan_cc_interest
       WHERE loan_id = ? AND interest_date > ? AND is_deleted = 0
       ORDER BY interest_date ASC`,
      [loan_id, formattedDate]
    );

    for (const row of futureDates) {
      await syncSingleDate(loan_id, row.interest_date);
    }
  } catch (error) {
    console.error("syncLoanInterest error:", error.message, { loan_id, interest_date });
  }
}
