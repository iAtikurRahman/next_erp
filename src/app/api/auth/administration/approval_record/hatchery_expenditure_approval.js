import db from "../../../../lib/db_connec";

export default async function HatcheryExpenditureApproval(data, action) {
  const req_type = data.req_type;

  if (req_type === "delete") {
    if (action === "approved") {
      await db.execute(`DELETE FROM hatchery_expenditure WHERE id = ?`, [data.row_id]);
    } else if (action === "rejected") {
      await db.execute(
        `UPDATE hatchery_expenditure SET flag = 0, updated_by = ?, updated_at = NOW() WHERE id = ?`,
        [data.updated_by, data.row_id]
      );
    }
    return true;
  }

  const present_data =
    typeof data.present_data === "string"
      ? JSON.parse(data.present_data)
      : data.present_data;

  if (action === "approved") {
    const formattedExpenseDate = present_data?.expense_date
      ? new Date(present_data.expense_date).toISOString().split("T")[0]
      : null;

    await db.execute(
      `UPDATE hatchery_expenditure
       SET expense_type = ?,
           expense_date = ?,
           amount = ?,
           supplier_name = ?,
           supplier_address = ?,
           description = ?,
           flag = 0,
           updated_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [
        present_data.expense_type ?? null,
        formattedExpenseDate,
        present_data.amount ?? null,
        present_data.supplier_name ?? null,
        present_data.supplier_address ?? null,
        present_data.description ?? null,
        data.updated_by,
        data.row_id,
      ]
    );
    return true;
  }

  if (action === "rejected") {
    await db.execute(
      `UPDATE hatchery_expenditure SET flag = 0, updated_by = ?, updated_at = NOW() WHERE id = ?`,
      [data.updated_by, data.row_id]
    );
    return true;
  }

  return true;
}