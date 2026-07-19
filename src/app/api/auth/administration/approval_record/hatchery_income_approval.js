import db from "../../../../lib/db_connec";

export default async function HatcheryIncomeApproval(data, action) {
  const req_type = data.req_type;

  if (req_type === "delete") {
    if (action === "approved") {
      await db.execute(`DELETE FROM hatchery_income_items WHERE hatchery_income_id = ?`, [data.row_id]);
      await db.execute(`DELETE FROM hatchery_income WHERE id = ?`, [data.row_id]);
    } else if (action === "rejected") {
      await db.execute(
        `UPDATE hatchery_income SET flag = 0, updated_by = ?, updated_at = NOW() WHERE id = ?`,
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
    const formattedIncomeDate = present_data?.income_date
      ? new Date(present_data.income_date).toISOString().split("T")[0]
      : null;

    await db.execute(
      `UPDATE hatchery_income SET
        customer_name = ?,
        customer_address = ?,
        total_amount = ?,
        income_date = ?,
        additional_cost = ?,
        discount = ?,
        total_receivable_amount = ?,
        remarks = ?,
        flag = 0,
        updated_by = ?,
        updated_at = NOW()
      WHERE id = ?`,
      [
        present_data.customer_name ?? present_data.customer_organization_name ?? null,
        present_data.customer_address ?? null,
        present_data.total_amount ?? null,
        formattedIncomeDate,
        Number(present_data.additional_cost || 0),
        present_data.discount ?? null,
        present_data.total_receivable_amount ?? null,
        present_data.remarks ?? null,
        data.updated_by,
        data.row_id,
      ]
    );

    await db.execute(`DELETE FROM hatchery_income_items WHERE hatchery_income_id = ?`, [data.row_id]);

    const hatcheryIncomeItems = Array.isArray(present_data.hatchery_income_items)
      ? present_data.hatchery_income_items
      : JSON.parse(present_data.hatchery_income_items || "[]");

    if (hatcheryIncomeItems.length > 0) {
      const itemQuery = `
        INSERT INTO hatchery_income_items (
          hatchery_income_id, type, product_name, unit_price,
          quantity, total_price, updated_by, created_by
        ) VALUES ?
      `;

      const itemValues = hatcheryIncomeItems.map((item) => [
        data.row_id,
        item.expense_type,
        item.product_name,
        item.product_unit_price,
        item.quantity,
        item.total_price ?? item.product_total_price,
        data.updated_by,
        data.updated_by,
      ]);

      await db.query(itemQuery, [itemValues]);
    }
    return true;
  }

  if (action === "rejected") {
    await db.execute(
      `UPDATE hatchery_income SET flag = 0, updated_by = ?, updated_at = NOW() WHERE id = ?`,
      [data.updated_by, data.row_id]
    );
    return true;
  }

  return true;
}