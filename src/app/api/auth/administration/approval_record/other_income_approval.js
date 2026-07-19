import db from "../../../../lib/db_connec";

export default async function OtherIncomeApproval(data, action) {
  const req_type = data.req_type;

  if (req_type === "delete") {
    if (action === "approved") {
      await db.query(
        `UPDATE other_income
         SET is_deleted = 1,
             flag = 0,
             updated_by = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [data.updated_by, data.row_id]
      );
    } else if (action === "rejected") {
      await db.query(
        `UPDATE other_income
         SET flag = 0,
             updated_by = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [data.updated_by, data.row_id]
      );
    }
    return true;
  }

  const present_data =
    typeof data.present_data === "string"
      ? JSON.parse(data.present_data)
      : data.present_data;

  const formattedIncomeDate = present_data?.income_date
    ? new Date(present_data.income_date).toISOString().slice(0, 19).replace("T", " ")
    : null;

  if (action === "approved") {
    await db.execute(
      `UPDATE other_income
       SET income_source = ?,
           consumer_name = ?,
           income_date = ?,
           amount = ?,
           payment_method = ?,
           bank_id = ?,
           remarks = ?,
           is_deleted = ?,
           flag = 0,
           updated_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [
        present_data.income_source ?? null,
        present_data.consumer_name ?? null,
        formattedIncomeDate,
        present_data.amount ?? null,
        present_data.payment_method ?? null,
        present_data.bank_id || null,
        present_data.remarks ?? null,
        present_data.is_deleted ?? 0,
        data.updated_by,
        data.row_id,
      ]
    );
    return true;
  }

  if (action === "rejected") {
    await db.query(
      `UPDATE other_income
       SET flag = 0,
           updated_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [data.updated_by, data.row_id]
    );
    return true;
  }

  return true;
}