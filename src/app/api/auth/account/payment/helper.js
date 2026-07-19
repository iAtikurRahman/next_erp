import db from "../../../../lib/db_connec";

export async function insertIntoApproval(formData,payment_id,user_id) {
    try { 

      let query = `
      SELECT 
          p.id,
          p.transaction_id,
          p.transaction_type,
          p.payment_type,
          p.bank_id,
          ba.account_name,
          p.type,
          p.customer_supplier_id,
          COALESCE(c.owner_name, s.owner_name) AS owner_name,
          p.payment_date,
          p.payment_amount,
          p.description,
          p.flag,
          p.updated_by,
          p.updated_at,
          p.created_by,
          p.created_at,
          (SELECT COUNT(id) FROM payment) AS total
      FROM 
          payment AS p
      LEFT JOIN
          bank_account AS ba ON p.bank_id = ba.id
      LEFT JOIN 
          customer c ON (c.id = p.customer_supplier_id AND p.type = 'customer')
      LEFT JOIN 
          supplier s ON (s.id = p.customer_supplier_id AND p.type = 'supplier')
      WHERE p.id = ?`;
      const [previousSale] = await db.query(query, [payment_id]);
  
      const oldData = {
        id: previousSale[0].id,
        transaction_id: previousSale[0].transaction_id,
        transaction_type: previousSale[0].transaction_type,
        payment_type: previousSale[0].payment_type,
        bank_id: previousSale[0].bank_id,
        account_name: previousSale[0].account_name,
        type: previousSale[0].type,
        customer_supplier_id: previousSale[0].customer_supplier_id,
        owner_name: previousSale[0].owner_name,
        payment_date: previousSale[0].payment_date? new Date(previousSale[0].payment_date).toISOString().split('T')[0]:null,
        payment_amount: previousSale[0].payment_amount,
        description: previousSale[0].description
    };
    
    
    const newData = {
      id: previousSale[0].id,
      transaction_id: previousSale[0].transaction_id,
      transaction_type: formData.get('transaction_type'),
      payment_type: formData.get('payment_type'),
      bank_id: formData.get('bank_id'),
      account_name: formData.get('account_name'),
      type: formData.get('type'),
      customer_supplier_id: formData.get('customer_supplier_id'),
      owner_name: formData.get('owner_name'),
      payment_date: formData.get('payment_date'),
      payment_amount: formData.get('payment_amount'),
      description: formData.get('description')
    };
  
      // Serialize objects to JSON strings
      const oldDataJSON = JSON.stringify(oldData);
      const newDataJSON = JSON.stringify(newData);
  
      const [response] = await db.execute(`INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data, 
        approval_status, approved_by, remarks, 
        created_by, created_at, updated_at, req_type
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?
      )`, [
        'payment',
        previousSale[0].id,
        oldDataJSON,
        newDataJSON,
        'pending',
        null, // approved_by should be null for pending approvals
        null, // remarks
        user_id, // created_by
        'edit'
      ]);
  
      return response;
    } catch (error) {
      console.error("Error in insertIntoApproval:", error);
      throw error; // Re-throw the error to be caught by the calling function
    }
  }

export async function insertIntoApprovalDel(formData,payment_id,user_id) {
    try { 

      let query = `
      SELECT 
          p.id,
          p.transaction_id,
          p.transaction_type,
          p.payment_type,
          p.bank_id,
          ba.account_name,
          p.type,
          p.customer_supplier_id,
          COALESCE(c.owner_name, s.owner_name) AS owner_name,
          p.payment_date,
          p.payment_amount,
          p.description,
          p.flag,
          p.updated_by,
          p.updated_at,
          p.created_by,
          p.created_at,
          (SELECT COUNT(id) FROM payment) AS total
      FROM 
          payment AS p
      LEFT JOIN
          bank_account AS ba ON p.bank_id = ba.id
      LEFT JOIN 
          customer c ON (c.id = p.customer_supplier_id AND p.type = 'customer')
      LEFT JOIN 
          supplier s ON (s.id = p.customer_supplier_id AND p.type = 'supplier')
      WHERE p.id = ?`;
      const [previousSale] = await db.query(query, [payment_id]);
  
      const oldData = {
        id: previousSale[0].id,
        transaction_id: previousSale[0].transaction_id,
        transaction_type: previousSale[0].transaction_type,
        payment_type: previousSale[0].payment_type,
        bank_id: previousSale[0].bank_id,
        account_name: previousSale[0].account_name,
        type: previousSale[0].type,
        customer_supplier_id: previousSale[0].customer_supplier_id,
        owner_name: previousSale[0].owner_name,
        payment_date: previousSale[0].payment_date? new Date(previousSale[0].payment_date).toISOString().split('T')[0]:null,
        payment_amount: previousSale[0].payment_amount,
        description: previousSale[0].description
    };
    
  
      // Serialize objects to JSON strings
      const oldDataJSON = JSON.stringify(oldData);
  
      await db.execute(`INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data, 
        approval_status, approved_by, remarks, 
        created_by, created_at, updated_at, req_type
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?
      )`, [
        'payment',
        previousSale[0].id,
        oldDataJSON,
        {},
        'pending',
        null, // approved_by should be null for pending approvals
        null, // remarks
        user_id, // created_by
        'delete'
      ]);
  
      return true;
    } catch (error) {
      console.error("Error in insertIntoApproval:", error);
      throw error; // Re-throw the error to be caught by the calling function
    }
  }