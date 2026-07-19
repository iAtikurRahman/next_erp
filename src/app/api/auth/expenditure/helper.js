import db from "../../../lib/db_connec";

export async function insertIntoApproval(formData,updated_by) {
    try {
      const {
        id
      } = formData;
  
      let query = `
      SELECT 
        expe.id, 
        expe.type, 
        expe.other_type, 
        expe.expenditure_date, 
        expe.total_item_cost, 
        expe.other_cost, 
        expe.discount, 
        expe.total_amount, 
        expe.payment_type, 
        expe.bank_id,
        bc.account_name, 
        expe.description, 
        expe.updated_by, 
        expe.updated_at, 
        expe.created_by, 
        expe.created_at,
        (SELECT COUNT(id) FROM expenditure) AS total,
        COALESCE(CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', expei.id,
            'item_name', expei.item_name,
            'quantity', expei.quantity,
            'unit_price', expei.unit_price,
            'total_price', expei.total_price
          )
        ), ']'), '[]') AS expenditure_items
      FROM 
        expenditure expe
      LEFT JOIN 
        expenditure_items expei ON expei.expenditure_id = expe.id
      LEFT JOIN
        bank_account bc ON bc.id = expe.bank_id
      WHERE expe.id = ?
      GROUP BY expe.id`;
      const [previousExpen] = await db.query(query, [id]);
  
      const oldData = {
        id: previousExpen?.[0]?.id ?? null,
        type: previousExpen?.[0]?.type ?? null,
        other_type: previousExpen?.[0]?.other_type ?? null,
        expenditure_date: previousExpen?.[0]?.expenditure_date ?? null,
        total_item_cost: previousExpen?.[0]?.total_item_cost ?? null,
        other_cost: previousExpen?.[0]?.other_cost ?? null,
        discount: previousExpen?.[0]?.discount ?? null,
        total_amount: previousExpen?.[0]?.total_amount ?? null,
        payment_type: previousExpen?.[0]?.payment_type ?? null,
        bank_id: previousExpen?.[0]?.bank_id ?? null,
        bank_name: previousExpen?.[0]?.account_name ?? null,
        description: previousExpen?.[0]?.description ?? null,
        expenditure_items: previousExpen?.[0]?.expenditure_items ?? []
    };
    
    //bank name 
    const [bankinfo] = await db.execute(`SELECT account_name FROM bank_account WHERE id = ?`, [formData?.bank_id]);
    const newData = {
      id: formData?.id ?? null,
      type: formData?.type ?? null,
      other_type: formData?.other_type ?? null,
      expenditure_date: previousExpen?.[0]?.expenditure_date ?? null,
      total_item_cost: formData?.total_item_cost ?? null,
      other_cost: formData?.other_cost ?? null,
      discount: formData?.discount ?? null,
      total_amount: formData?.total_amount ?? null,
      payment_type: formData?.payment_type ?? null,
      bank_id: formData?.bank_id ?? null,
      bank_name: bankinfo?.[0]?.account_name ?? null,
      description: formData?.description ?? null,
      expenditure_items: formData?.expenditure_items ?? []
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
        'expenditure',
        previousExpen[0].id,
        oldDataJSON,
        newDataJSON,
        'pending',
        null, // approved_by should be null for pending approvals
        null, // remarks
        updated_by, // created_by
        'edit'
      ]);
  
      return response;
    } catch (error) {
      console.error("Error in insertIntoApproval:", error);
      throw error; // Re-throw the error to be caught by the calling function
    }
  }

export async function insertIntoApprovalDel(expenditure_id, user_id) {
    try {
      let query = `
      SELECT 
        expe.id, expe.type, expe.other_type, expe.expenditure_date,
        expe.total_item_cost, expe.other_cost, expe.discount, expe.total_amount,
        expe.payment_type, expe.bank_id, bc.account_name, expe.description,
        expe.created_by, expe.created_at,
        COALESCE(CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', expei.id,
            'item_name', expei.item_name,
            'quantity', expei.quantity,
            'unit_price', expei.unit_price,
            'total_price', expei.total_price
          )
        ), ']'), '[]') AS expenditure_items
      FROM expenditure expe
      LEFT JOIN expenditure_items expei ON expei.expenditure_id = expe.id
      LEFT JOIN bank_account bc ON bc.id = expe.bank_id
      WHERE expe.id = ?
      GROUP BY expe.id`;
      const [previousExpen] = await db.query(query, [expenditure_id]);

      const oldData = {
        id: previousExpen?.[0]?.id ?? null,
        type: previousExpen?.[0]?.type ?? null,
        other_type: previousExpen?.[0]?.other_type ?? null,
        expenditure_date: previousExpen?.[0]?.expenditure_date ?? null,
        total_item_cost: previousExpen?.[0]?.total_item_cost ?? null,
        other_cost: previousExpen?.[0]?.other_cost ?? null,
        discount: previousExpen?.[0]?.discount ?? null,
        total_amount: previousExpen?.[0]?.total_amount ?? null,
        payment_type: previousExpen?.[0]?.payment_type ?? null,
        bank_id: previousExpen?.[0]?.bank_id ?? null,
        bank_name: previousExpen?.[0]?.account_name ?? null,
        description: previousExpen?.[0]?.description ?? null,
        expenditure_items: previousExpen?.[0]?.expenditure_items ?? []
      };

      const oldDataJSON = JSON.stringify(oldData);

      await db.execute(`INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data, 
        approval_status, approved_by, remarks, 
        created_by, created_at, updated_at, req_type
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?
      )`, [
        'expenditure',
        previousExpen[0].id,
        oldDataJSON,
        JSON.stringify({}),
        'pending',
        null,
        null,
        user_id,
        'delete'
      ]);

      return true;
    } catch (error) {
      console.error("Error in insertIntoApprovalDel:", error);
      throw error;
    }
  }