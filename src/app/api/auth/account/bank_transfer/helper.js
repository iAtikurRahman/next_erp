import db from "../../../../lib/db_connec";

export async function insertIntoApproval(formData, transferId, updated_by) {
  try {
    const query = `
      SELECT
        bt.id,
        bt.from_bank_id,
        bt.to_bank_id,
        bt.amount,
        bt.remarks,
        bt.created_by,
        bt.created_at,
        bt.updated_by,
        bt.updated_at,
        b1.account_name AS from_bank_name,
        b2.account_name AS to_bank_name
      FROM bank_transfer bt
      LEFT JOIN bank_account b1 ON b1.id = bt.from_bank_id
      LEFT JOIN bank_account b2 ON b2.id = bt.to_bank_id
      WHERE bt.id = ?
    `;

    const [previousTransfer] = await db.query(query, [transferId]);
    if (!previousTransfer?.length) {
      throw new Error("Bank transfer not found for approval capture.");
    }

    const [fromBank] = await db.execute(
      `SELECT account_name FROM bank_account WHERE id = ?`,
      [formData?.from_bank_id || null]
    );
    const [toBank] = await db.execute(
      `SELECT account_name FROM bank_account WHERE id = ?`,
      [formData?.to_bank_id || null]
    );

    const oldData = {
      id: previousTransfer[0].id,
      from_bank_id: previousTransfer[0].from_bank_id,
      from_bank_name: previousTransfer[0].from_bank_name,
      to_bank_id: previousTransfer[0].to_bank_id,
      to_bank_name: previousTransfer[0].to_bank_name,
      amount: previousTransfer[0].amount,
      remarks: previousTransfer[0].remarks,
      created_at: previousTransfer[0].created_at,
    };

    const newData = {
      id: previousTransfer[0].id,
      from_bank_id: Number(formData?.from_bank_id) || null,
      from_bank_name: fromBank?.[0]?.account_name || null,
      to_bank_id: Number(formData?.to_bank_id) || null,
      to_bank_name: toBank?.[0]?.account_name || null,
      amount: Number(formData?.amount) || null,
      remarks: formData?.remarks || null,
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
        "bank_transfer",
        previousTransfer[0].id,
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
    console.error("Error in insertIntoApproval (bank_transfer):", error);
    throw error;
  }
}

export async function insertIntoApprovalDel(transferId, user_id) {
  try {
    const query = `
      SELECT
        bt.id,
        bt.from_bank_id,
        bt.to_bank_id,
        bt.amount,
        bt.remarks,
        bt.created_at,
        b1.account_name AS from_bank_name,
        b2.account_name AS to_bank_name
      FROM bank_transfer bt
      LEFT JOIN bank_account b1 ON b1.id = bt.from_bank_id
      LEFT JOIN bank_account b2 ON b2.id = bt.to_bank_id
      WHERE bt.id = ?
    `;

    const [previousTransfer] = await db.query(query, [transferId]);
    if (!previousTransfer?.length) {
      throw new Error("Bank transfer not found for delete approval capture.");
    }

    const oldData = {
      id: previousTransfer[0].id,
      from_bank_id: previousTransfer[0].from_bank_id,
      from_bank_name: previousTransfer[0].from_bank_name,
      to_bank_id: previousTransfer[0].to_bank_id,
      to_bank_name: previousTransfer[0].to_bank_name,
      amount: previousTransfer[0].amount,
      remarks: previousTransfer[0].remarks,
      created_at: previousTransfer[0].created_at,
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
        "bank_transfer",
        previousTransfer[0].id,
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
    console.error("Error in insertIntoApprovalDel (bank_transfer):", error);
    throw error;
  }
}
