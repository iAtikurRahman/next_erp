import db from "../../../../lib/db_connec";

export default async function WithdrawalApproval(data, action) {
  const connection = await db.getConnection();
  const req_type = data.req_type;

  if (req_type === "delete") {
    if (action === "approved") {
      const [existingWithdrawal] = await connection.execute(
        "SELECT amount, bank_id, is_deleted FROM withdrawal WHERE id = ?",
        [data.row_id]
      );

      if (existingWithdrawal.length > 0 && Number(existingWithdrawal[0].is_deleted) === 0) {
        if (existingWithdrawal[0].bank_id) {
          await connection.execute(
            "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
            [parseFloat(existingWithdrawal[0].amount || 0), existingWithdrawal[0].bank_id]
          );
        }
      }

      await connection.query(
        `UPDATE withdrawal
         SET is_deleted = 1,
             flag = 0,
             updated_by = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [data.updated_by, data.row_id]
      );
    } else if (action === "rejected") {
      await connection.query(
        `UPDATE withdrawal
         SET flag = 0,
             updated_by = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [data.updated_by, data.row_id]
      );
    }
    connection.release();
    return true;
  }

  const present_data =
    typeof data.present_data === "string"
      ? JSON.parse(data.present_data)
      : data.present_data;

  if (action === "approved") {
    await connection.beginTransaction();

    const [existingWithdrawal] = await connection.execute(
      "SELECT amount, bank_id, is_deleted FROM withdrawal WHERE id = ?",
      [data.row_id]
    );

    if (existingWithdrawal.length === 0 || Number(existingWithdrawal[0].is_deleted) === 1) {
      await connection.rollback();
      connection.release();
      return true;
    }

    if (existingWithdrawal.length > 0) {
      const oldAmount = parseFloat(existingWithdrawal[0].amount || 0);
      const oldBankId = existingWithdrawal[0].bank_id;

      if (oldBankId) {
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
          [oldAmount, oldBankId]
        );
      }
    }

    let resolvedBankId = present_data.bank_id || null;
    if (present_data.payment_type !== "bank") {
      const [officeBank] = await connection.execute(
        "SELECT id, remaining_balance FROM bank_account WHERE account_type = 'Office' LIMIT 1"
      );
      resolvedBankId = officeBank?.[0]?.id || null;
    }

    if (resolvedBankId) {
      await connection.execute(
        "UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?",
        [parseFloat(present_data.amount || 0), resolvedBankId]
      );
    }

    await connection.execute(
      `UPDATE withdrawal
       SET name = ?,
           payment_type = ?,
           bank_id = ?,
           amount = ?,
           reason = ?,
           comment = ?,
           flag = 0,
           updated_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [
        present_data.name ?? null,
        present_data.payment_type ?? null,
        resolvedBankId,
        present_data.amount ?? 0,
        present_data.reason ?? null,
        present_data.comment ?? null,
        data.updated_by,
        data.row_id,
      ]
    );

    await connection.commit();
    connection.release();

    return true;
  }

  if (action === "rejected") {
    await connection.query(
      `UPDATE withdrawal
       SET flag = 0,
           updated_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [data.updated_by, data.row_id]
    );
    connection.release();
    return true;
  }

  connection.release();
  return true;
}