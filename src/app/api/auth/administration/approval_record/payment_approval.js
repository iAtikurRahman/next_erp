import db from "../../../../lib/db_connec";

export default async function PaymentApproval(data,action) {

    const present_data = typeof data.present_data === 'string' ? JSON.parse(data.present_data) : data.present_data

    if (action == 'approved') {
      if(data.req_type == 'edit'){
          // SQL query to update the existing payment record
          const query = `
          UPDATE payment 
          SET 
            transaction_type = ?, 
            payment_type = ?, 
            bank_id = ?, 
            type = ?, 
            customer_supplier_id = ?,  
            payment_date = ?, 
            payment_amount = ?, 
            description = ?, 
            updated_by = ?, 
            updated_at = NOW()
          WHERE id = ?
        `;

          // Execute the query
          await db.execute(query, [
            present_data.transaction_type||null,
            present_data.payment_type||null,
            present_data.bank_id||null,
            present_data.type||null,
            present_data.customer_supplier_id||null,
            present_data.payment_date||null,
            present_data.payment_amount||null,
            present_data.description||null,
            data.updated_by,
            data.row_id,  // ID goes in the WHERE clause
          ]);

          //update the sale table
          await db.query(
            `UPDATE payment 
            SET flag = 0,
                updated_by = ?,
                updated_at = NOW()
            WHERE id = ?`,
            [data.updated_by, data.row_id]
        );
      }else{
        //update the sale table
        await db.query(
            `DELETE FROM payment WHERE id = ?`,
            [data.row_id]
        );

      }
    
      return true;
    } else if (action == 'rejected') {
        //update the sale table
        await db.query(
            `UPDATE payment 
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