import db from "../../../../lib/db_connec";

export default async function BankTransferApproval(data, action) {
  const connection = await db.getConnection();

  try {
    const req_type = data.req_type;

    if (action === "approved") {
      if (req_type === "edit") {
        const present_data =
          typeof data.present_data === "string"
            ? JSON.parse(data.present_data)
            : data.present_data;

        const [existingTransfer] = await connection.execute(
          "SELECT amount, from_bank_id, to_bank_id FROM bank_transfer WHERE id = ?",
          [data.row_id]
        );

        if (existingTransfer.length === 0) {
          connection.release();
          return true;
        }

        const prevAmount = Number(existingTransfer[0].amount || 0);
        const prevFromBank = Number(existingTransfer[0].from_bank_id || 0);
        const prevToBank = Number(existingTransfer[0].to_bank_id || 0);

        const newFromBank = Number(present_data?.from_bank_id || 0);
        const newToBank = Number(present_data?.to_bank_id || 0);
        const newAmount = Number(present_data?.amount || 0);

        if (!newFromBank || !newToBank || !newAmount) {
          connection.release();
          return true;
        }

        await connection.beginTransaction();

        // Revert old transfer impact.
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
          [prevAmount, prevFromBank]
        );
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?",
          [prevAmount, prevToBank]
        );

        // Apply new transfer impact.
        const [sourceBank] = await connection.execute(
          "SELECT IFNULL(remaining_balance, 0) AS remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
          [newFromBank]
        );
        if (!sourceBank.length) {
          await connection.rollback();
          connection.release();
          return true;
        }

        const sourceBalance = Number(sourceBank[0].remaining_balance || 0);
        const runningBalance = sourceBalance - newAmount;
        if (runningBalance < 0) {
          await connection.rollback();
          connection.release();
          return true;
        }

        await connection.execute(
          "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
          [runningBalance, newFromBank]
        );

        const [destinationBank] = await connection.execute(
          "SELECT IFNULL(remaining_balance, 0) AS remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
          [newToBank]
        );
        if (!destinationBank.length) {
          await connection.rollback();
          connection.release();
          return true;
        }

        const destinationBalance = Number(destinationBank[0].remaining_balance || 0);
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
          [destinationBalance + newAmount, newToBank]
        );

        await connection.execute(
          `UPDATE bank_transfer
           SET from_bank_id = ?,
               to_bank_id = ?,
               amount = ?,
               remarks = ?,
               flag = 0,
               updated_by = ?,
               updated_at = NOW()
           WHERE id = ?`,
          [
            newFromBank,
            newToBank,
            newAmount,
            present_data?.remarks ?? "",
            data.updated_by,
            data.row_id,
          ]
        );

        await connection.commit();
      } else if (req_type === "delete") {
        const [existingTransfer] = await connection.execute(
          "SELECT amount, from_bank_id, to_bank_id FROM bank_transfer WHERE id = ?",
          [data.row_id]
        );

        if (!existingTransfer.length) {
          connection.release();
          return true;
        }

        const amount = Number(existingTransfer[0].amount || 0);
        const from_bank_id = Number(existingTransfer[0].from_bank_id || 0);
        const to_bank_id = Number(existingTransfer[0].to_bank_id || 0);

        await connection.beginTransaction();

        await connection.execute(
          "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
          [amount, from_bank_id]
        );
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?",
          [amount, to_bank_id]
        );
        await connection.execute("DELETE FROM bank_transfer WHERE id = ?", [data.row_id]);

        await connection.commit();
      }

      connection.release();
      return true;
    }

    if (action === "rejected") {
      await connection.execute(
        `UPDATE bank_transfer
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
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // no-op
    }
    connection.release();
    throw error;
  }
}
