import db from "../../../../lib/db_connec";

export default async function ExpenditureApproval (data, action) {
  const req_type = data.req_type;

  if (req_type === 'delete') {
    if (action === 'approved') {
      // Restore bank balance before deleting
      const [existingRows] = await db.execute(
        `SELECT total_amount, payment_type, bank_id FROM expenditure WHERE id = ?`, [data.row_id]
      );
      if (existingRows.length > 0) {
        const expenditure = existingRows[0];
        if (expenditure.payment_type === 'cash') {
          const [officeBank] = await db.execute(
            `SELECT id, remaining_balance FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
          );
          if (officeBank.length > 0) {
            const newBalance = parseFloat(officeBank[0].remaining_balance) + parseFloat(expenditure.total_amount);
            await db.execute(`UPDATE bank_account SET remaining_balance = ? WHERE id = ?`, [newBalance, officeBank[0].id]);
          }
        } else if (expenditure.bank_id) {
          const [bank] = await db.execute(
            `SELECT remaining_balance FROM bank_account WHERE id = ?`, [expenditure.bank_id]
          );
          if (bank.length > 0) {
            const newBalance = parseFloat(bank[0].remaining_balance) + parseFloat(expenditure.total_amount);
            await db.execute(`UPDATE bank_account SET remaining_balance = ? WHERE id = ?`, [newBalance, expenditure.bank_id]);
          }
        }
      }
      await db.execute(`DELETE FROM expenditure_items WHERE expenditure_id = ?`, [data.row_id]);
      await db.execute(`DELETE FROM expenditure WHERE id = ?`, [data.row_id]);
    } else if (action === 'rejected') {
      await db.query(
        `UPDATE expenditure SET flag = 0, updated_by = ?, updated_at = NOW() WHERE id = ?`,
        [data.updated_by, data.row_id]
      );
    }
    return true;
  }

    //present data will update
    const present_data = typeof data.present_data === 'string' ? JSON.parse(data.present_data) : data.present_data;

    if (action == 'approved') {

    // Update expenditure record
    const updateExpenditureQuery = `
      UPDATE expenditure SET
        type = ?, other_type = ?,  total_item_cost = ?,
        other_cost = ?, discount = ?, total_amount = ?, payment_type = ?,
        bank_id = ?, description = ?, updated_by = ?, updated_at = NOW()
      WHERE id = ?
    `;

    await db.execute(updateExpenditureQuery, [
      present_data.type, present_data.other_type || null, present_data.total_item_cost,
      present_data.other_cost, present_data.discount, present_data.total_amount, present_data.payment_type, present_data.bank_id || null,
      present_data.description || null, data.updated_by, data.row_id,
    ]);

    // Delete existing expenditure items
    await db.execute(`DELETE FROM expenditure_items WHERE expenditure_id = ?`, [data.row_id]);

    const expenditure_items = Array.isArray(present_data.expenditure_items) ? present_data.expenditure_items 
        : JSON.parse(present_data.expenditure_items || "[]");

    // Insert updated expenditure items
    if (expenditure_items && expenditure_items.length > 0) {
      const itemQuery = `
        INSERT INTO expenditure_items (
          expenditure_id, item_name, quantity, unit_price, 
          total_price, updated_by, created_by
        ) VALUES ?
      `;
      
      const itemValues = expenditure_items.map((item) => [
        data.row_id,
        item.item_name,
        item.quantity,
        item.unit_price,
        item.total_price,
        data.updated_by,
        data.updated_by,
      ]);

      await db.query(itemQuery, [itemValues]);
    }

    //update the sale table
    await db.query(
      `UPDATE expenditure 
       SET flag = 0,
           updated_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [data.updated_by, data.row_id]
  );
      return true;
    } else if (action == 'rejected') {
        //update the sale table
        await db.query(
            `UPDATE expenditure 
             SET flag = 0,
                 updated_by = ?,
                 updated_at = NOW()
             WHERE id = ?`,
            [data.updated_by, data.row_id]
        );
       return true;   
    }else {
        return true;
    }
}