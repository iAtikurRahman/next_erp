import db from "../../../../lib/db_connec";

export async function insertIntoApproval(formData, withdrawal_id, updated_by) {
  try {
    const query = `
      SELECT
        w.id,
        w.name,
        w.payment_type,
        w.bank_id,
        ba.account_name,
        w.amount,
        w.reason,
        w.comment,
        w.is_deleted,
        w.flag,
        w.updated_by,
        w.updated_at,
        w.created_by,
        w.created_at
      FROM withdrawal w
      LEFT JOIN bank_account ba ON ba.id = w.bank_id
      WHERE w.id = ?
    `;
    const [previousWithdrawal] = await db.query(query, [withdrawal_id]);

    const oldData = {
      id: previousWithdrawal?.[0]?.id ?? null,
      name: previousWithdrawal?.[0]?.name ?? null,
      payment_type: previousWithdrawal?.[0]?.payment_type ?? null,
      bank_id: previousWithdrawal?.[0]?.bank_id ?? null,
      bank_name: previousWithdrawal?.[0]?.account_name ?? null,
      amount: previousWithdrawal?.[0]?.amount ?? null,
      reason: previousWithdrawal?.[0]?.reason ?? null,
      comment: previousWithdrawal?.[0]?.comment ?? null,
      is_deleted: previousWithdrawal?.[0]?.is_deleted ?? 0,
    };

    const [bankInfo] = await db.execute(
      `SELECT account_name FROM bank_account WHERE id = ?`,
      [formData.get("bank_id") || null]
    );

    const newData = {
      id: previousWithdrawal?.[0]?.id ?? null,
      name: formData.get("name") ?? null,
      payment_type: formData.get("payment_type") ?? null,
      bank_id: formData.get("bank_id") || null,
      bank_name: bankInfo?.[0]?.account_name ?? null,
      amount: formData.get("amount") ?? null,
      reason: formData.get("reason") ?? null,
      comment: formData.get("comment") ?? null,
      is_deleted: previousWithdrawal?.[0]?.is_deleted ?? 0,
    };

    const oldDataJSON = JSON.stringify(oldData);
    const newDataJSON = JSON.stringify(newData);

    const [response] = await db.execute(
      `INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data,
        approval_status, approved_by, remarks,
        created_by, created_at, updated_at, req_type
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?
      )`,
      [
        "withdrawal",
        previousWithdrawal[0].id,
        oldDataJSON,
        newDataJSON,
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

export async function insertIntoApprovalDel(withdrawal_id, user_id) {
  try {
    const query = `
      SELECT
        w.id,
        w.name,
        w.payment_type,
        w.bank_id,
        ba.account_name,
        w.amount,
        w.reason,
        w.comment,
        w.is_deleted,
        w.created_by,
        w.created_at
      FROM withdrawal w
      LEFT JOIN bank_account ba ON ba.id = w.bank_id
      WHERE w.id = ?
    `;
    const [previousWithdrawal] = await db.query(query, [withdrawal_id]);

    const oldData = {
      id: previousWithdrawal?.[0]?.id ?? null,
      name: previousWithdrawal?.[0]?.name ?? null,
      payment_type: previousWithdrawal?.[0]?.payment_type ?? null,
      bank_id: previousWithdrawal?.[0]?.bank_id ?? null,
      bank_name: previousWithdrawal?.[0]?.account_name ?? null,
      amount: previousWithdrawal?.[0]?.amount ?? null,
      reason: previousWithdrawal?.[0]?.reason ?? null,
      comment: previousWithdrawal?.[0]?.comment ?? null,
      is_deleted: previousWithdrawal?.[0]?.is_deleted ?? 0,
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
        "withdrawal",
        previousWithdrawal[0].id,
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