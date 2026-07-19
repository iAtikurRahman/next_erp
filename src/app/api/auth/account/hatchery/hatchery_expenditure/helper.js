import db from "../../../../../lib/db_connec";

export async function insertIntoApproval(formData, updated_by, expenditureId) {
  try {
    const query = `
      SELECT
        he.id,
        he.expense_type,
        he.expense_date,
        he.amount,
        he.supplier_name,
        he.supplier_address,
        he.description,
        he.flag,
        he.updated_by,
        he.updated_at,
        he.created_by,
        he.created_at
      FROM hatchery_expenditure he
      WHERE he.id = ?
    `;
    const [previousExpenditure] = await db.query(query, [expenditureId]);

    const oldData = {
      id: previousExpenditure?.[0]?.id ?? null,
      expense_type: previousExpenditure?.[0]?.expense_type ?? null,
      expense_date: previousExpenditure?.[0]?.expense_date ?? null,
      amount: previousExpenditure?.[0]?.amount ?? null,
      supplier_name: previousExpenditure?.[0]?.supplier_name ?? null,
      supplier_address: previousExpenditure?.[0]?.supplier_address ?? null,
      description: previousExpenditure?.[0]?.description ?? null,
    };

    const newData = {
      id: expenditureId,
      expense_type: formData?.expense_type ?? null,
      expense_date: formData?.expense_date ?? null,
      amount: formData?.amount ?? null,
      supplier_name: formData?.supplier_name ?? null,
      supplier_address: formData?.supplier_address ?? null,
      description: formData?.description ?? null,
    };

    const [response] = await db.execute(
      `INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data,
        approval_status, approved_by, remarks,
        created_by, created_at, updated_at, req_type
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?
      )`,
      [
        "hatchery_expenditure",
        previousExpenditure[0].id,
        JSON.stringify(oldData),
        JSON.stringify(newData),
        "pending",
        null,
        null,
        updated_by,
        "edit",
      ]
    );

    return response;
  } catch (error) {
    console.error("Error in insertIntoApproval:", error);
    throw error;
  }
}

export async function insertIntoApprovalDel(expenditureId, user_id) {
  try {
    const query = `
      SELECT
        he.id,
        he.expense_type,
        he.expense_date,
        he.amount,
        he.supplier_name,
        he.supplier_address,
        he.description,
        he.created_by,
        he.created_at
      FROM hatchery_expenditure he
      WHERE he.id = ?
    `;
    const [previousExpenditure] = await db.query(query, [expenditureId]);

    const oldData = {
      id: previousExpenditure?.[0]?.id ?? null,
      expense_type: previousExpenditure?.[0]?.expense_type ?? null,
      expense_date: previousExpenditure?.[0]?.expense_date ?? null,
      amount: previousExpenditure?.[0]?.amount ?? null,
      supplier_name: previousExpenditure?.[0]?.supplier_name ?? null,
      supplier_address: previousExpenditure?.[0]?.supplier_address ?? null,
      description: previousExpenditure?.[0]?.description ?? null,
    };

    await db.execute(
      `INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data,
        approval_status, approved_by, remarks,
        created_by, created_at, updated_at, req_type
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?
      )`,
      [
        "hatchery_expenditure",
        previousExpenditure[0].id,
        JSON.stringify(oldData),
        JSON.stringify({}),
        "pending",
        null,
        null,
        user_id,
        "delete",
      ]
    );

    return true;
  } catch (error) {
    console.error("Error in insertIntoApprovalDel:", error);
    throw error;
  }
}