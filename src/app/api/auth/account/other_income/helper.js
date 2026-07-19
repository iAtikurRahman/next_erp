import db from "../../../../lib/db_connec";

export async function insertIntoApproval(formData, updated_by) {
  try {
    const { id } = formData;

    const query = `
      SELECT
        oi.id,
        oi.income_source,
        oi.consumer_name,
        oi.income_date,
        oi.amount,
        oi.payment_method,
        oi.bank_id,
        ba.account_name,
        oi.remarks,
        oi.is_deleted,
        oi.flag,
        oi.updated_by,
        oi.updated_at,
        oi.created_by,
        oi.created_at,
        (SELECT COUNT(id) FROM other_income WHERE is_deleted = 0) AS total
      FROM other_income oi
      LEFT JOIN bank_account ba ON ba.id = oi.bank_id
      WHERE oi.id = ?
    `;
    const [previousOtherIncome] = await db.query(query, [id]);

    const oldData = {
      id: previousOtherIncome?.[0]?.id ?? null,
      income_source: previousOtherIncome?.[0]?.income_source ?? null,
      consumer_name: previousOtherIncome?.[0]?.consumer_name ?? null,
      income_date: previousOtherIncome?.[0]?.income_date ?? null,
      amount: previousOtherIncome?.[0]?.amount ?? null,
      payment_method: previousOtherIncome?.[0]?.payment_method ?? null,
      bank_id: previousOtherIncome?.[0]?.bank_id ?? null,
      bank_name: previousOtherIncome?.[0]?.account_name ?? null,
      remarks: previousOtherIncome?.[0]?.remarks ?? null,
      is_deleted: previousOtherIncome?.[0]?.is_deleted ?? 0,
    };

    const [bankInfo] = await db.execute(
      `SELECT account_name FROM bank_account WHERE id = ?`,
      [formData?.bank_id || null]
    );

    const newData = {
      id: formData?.id ?? null,
      income_source: formData?.income_source ?? null,
      consumer_name: formData?.consumer_name ?? null,
      income_date: formData?.income_date ?? null,
      amount: formData?.amount ?? null,
      payment_method: formData?.payment_method ?? null,
      bank_id: formData?.bank_id ?? null,
      bank_name: bankInfo?.[0]?.account_name ?? null,
      remarks: formData?.remarks ?? null,
      is_deleted: formData?.is_deleted ?? 0,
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
        "other_income",
        previousOtherIncome[0].id,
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

export async function insertIntoApprovalDel(other_income_id, user_id) {
  try {
    const query = `
      SELECT
        oi.id,
        oi.income_source,
        oi.consumer_name,
        oi.income_date,
        oi.amount,
        oi.payment_method,
        oi.bank_id,
        ba.account_name,
        oi.remarks,
        oi.is_deleted,
        oi.created_by,
        oi.created_at
      FROM other_income oi
      LEFT JOIN bank_account ba ON ba.id = oi.bank_id
      WHERE oi.id = ?
    `;
    const [previousOtherIncome] = await db.query(query, [other_income_id]);

    const oldData = {
      id: previousOtherIncome?.[0]?.id ?? null,
      income_source: previousOtherIncome?.[0]?.income_source ?? null,
      consumer_name: previousOtherIncome?.[0]?.consumer_name ?? null,
      income_date: previousOtherIncome?.[0]?.income_date ?? null,
      amount: previousOtherIncome?.[0]?.amount ?? null,
      payment_method: previousOtherIncome?.[0]?.payment_method ?? null,
      bank_id: previousOtherIncome?.[0]?.bank_id ?? null,
      bank_name: previousOtherIncome?.[0]?.account_name ?? null,
      remarks: previousOtherIncome?.[0]?.remarks ?? null,
      is_deleted: previousOtherIncome?.[0]?.is_deleted ?? 0,
    };

    const oldDataJSON = JSON.stringify(oldData);

    await db.execute(
      `INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data,
        approval_status, approved_by, remarks,
        created_by, created_at, updated_at, req_type
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?
      )`,
      [
        "other_income",
        previousOtherIncome[0].id,
        oldDataJSON,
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