import db from "../../../lib/db_connec";

export async function insertIntoApproval(formData,updated_by) {
    try {
      const {
        id
      } = formData;
  
      let query = `
      SELECT s.id,s.invoice_number, s.chalan, s.yearly_serial_no, s.party_no, s.transaction_id, 
             s.serial_no, s.truck_id, t.truck_number, s.sale_type, s.customer_id, c.owner_name, s.sales_by, s.flag,
             s.total_quantity, s.total_sale_amount, s.other_cost, s.overall_discount, s.sale_date, 
             s.sale_from, 
             CONCAT('[', GROUP_CONCAT(DISTINCT
               JSON_OBJECT(
                 'product_package_id', sp.product_package_id,
                 'product_package', pc.product_name,
                 'quantity', sp.quantity,
                 'product_unit_price', sp.product_unit_price,
                 'product_total_price', sp.product_total_price
               )
             ), ']') AS sale_products_all,
             s.created_by, s.created_at,
             (SELECT COUNT(id) FROM sale) AS total
      FROM sale s
      LEFT JOIN sale_products sp ON sp.sale_id = s.id
      LEFT JOIN customer c ON c.id = s.customer_id
      LEFT JOIN truck t ON t.id = s.truck_id
      LEFT JOIN product_category pc ON pc.id = sp.product_package_id
      WHERE s.id = ?
      GROUP BY s.id, s.invoice_number, s.chalan, s.yearly_serial_no, s.party_no, s.transaction_id, 
               s.serial_no`;
      const [previousSale] = await db.query(query, [id]);
  
      const oldData = {
        id: previousSale[0].id,
        invoice_number: previousSale[0].invoice_number,
        chalan: previousSale[0].chalan,
        yearly_serial_no: previousSale[0].yearly_serial_no,
        party_no: previousSale[0].party_no,
        transaction_id: previousSale[0].transaction_id,
        serial_no: previousSale[0].serial_no,
        truck_id: previousSale[0].truck_id,
        truck_number: previousSale[0].truck_number,
        sale_type: previousSale[0].sale_type,
        customer_id: previousSale[0].customer_id,
        customer: previousSale[0].owner_name,
        sales_by: previousSale[0].sales_by,
        total_quantity: previousSale[0].total_quantity,
        total_sale_amount: previousSale[0].total_sale_amount,
        other_cost: previousSale[0].other_cost,
        overall_discount: previousSale[0].overall_discount,
        sale_date: previousSale[0].sale_date,
        sale_from: previousSale[0].sale_from,
        sale_products_all: previousSale[0].sale_products_all,
        created_by: previousSale[0].created_by,
        created_at: previousSale[0].created_at
      };
  
      const newData = {
        id: formData.id,
        invoice_number: previousSale[0].invoice_number,
        chalan: previousSale[0].chalan,
        yearly_serial_no: previousSale[0].yearly_serial_no,
        party_no: formData.party_no,
        transaction_id: previousSale[0].transaction_id,
        serial_no: previousSale[0].serial_no,
        truck_id: formData.truck_id,
        truck_number: formData.truck_number,
        sale_type: formData.sale_type,
        customer_id: formData.customer_id,
        customer: formData.customer,
        sales_by: previousSale[0].sales_by,
        total_quantity: formData.total_quantity,
        total_sale_amount: formData.total_sale_amount,
        other_cost: formData.other_cost,
        overall_discount: formData.overall_discount,
        sale_date: formData.sale_date,
        sale_from: formData.sale_from,
        sale_products_all: JSON.stringify(formData.sale_all_products),
        created_by: previousSale[0].created_by,
        created_at: previousSale[0].created_at
      };
  
      // Serialize objects to JSON strings
      const oldDataJSON = JSON.stringify(oldData);
      const newDataJSON = JSON.stringify(newData);
  
      const [response] = await db.execute(`INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data, 
        approval_status, approved_by, remarks, req_type,
        created_by, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW()
      )`, [
        'sale',
        previousSale[0].id,
        oldDataJSON,
        newDataJSON,
        'pending',
        null, // approved_by should be null for pending approvals
        null, // remarks
        "edit",
        updated_by, // created_by
      ]);
  
      return response;
    } catch (error) {
      console.error("Error in insertIntoApproval:", error);
      throw error; // Re-throw the error to be caught by the calling function
    }
  }

export async function insertIntoApprovalDel(sale_id, user_id) {
    try {
      let query = `
      SELECT s.id,s.invoice_number, s.chalan, s.yearly_serial_no, s.party_no, s.transaction_id, 
             s.serial_no, s.truck_id, t.truck_number, s.sale_type, s.customer_id, c.owner_name, s.sales_by,
             s.total_quantity, s.total_sale_amount, s.other_cost, s.overall_discount, s.sale_date, 
             s.sale_from, 
             CONCAT('[', GROUP_CONCAT(DISTINCT
               JSON_OBJECT(
                 'product_package_id', sp.product_package_id,
                 'product_package', pc.product_name,
                 'quantity', sp.quantity,
                 'product_unit_price', sp.product_unit_price,
                 'product_total_price', sp.product_total_price
               )
             ), ']') AS sale_products_all,
             s.created_by, s.created_at
      FROM sale s
      LEFT JOIN sale_products sp ON sp.sale_id = s.id
      LEFT JOIN customer c ON c.id = s.customer_id
      LEFT JOIN truck t ON t.id = s.truck_id
      LEFT JOIN product_category pc ON pc.id = sp.product_package_id
      WHERE s.id = ?
      GROUP BY s.id, s.invoice_number, s.chalan, s.yearly_serial_no, s.party_no, s.transaction_id, 
               s.serial_no`;
      const [previousSale] = await db.query(query, [sale_id]);

      const oldData = {
        id: previousSale[0].id,
        invoice_number: previousSale[0].invoice_number,
        chalan: previousSale[0].chalan,
        yearly_serial_no: previousSale[0].yearly_serial_no,
        party_no: previousSale[0].party_no,
        transaction_id: previousSale[0].transaction_id,
        serial_no: previousSale[0].serial_no,
        truck_id: previousSale[0].truck_id,
        truck_number: previousSale[0].truck_number,
        sale_type: previousSale[0].sale_type,
        customer_id: previousSale[0].customer_id,
        customer: previousSale[0].owner_name,
        sales_by: previousSale[0].sales_by,
        total_quantity: previousSale[0].total_quantity,
        total_sale_amount: previousSale[0].total_sale_amount,
        other_cost: previousSale[0].other_cost,
        overall_discount: previousSale[0].overall_discount,
        sale_date: previousSale[0].sale_date,
        sale_from: previousSale[0].sale_from,
        sale_products_all: previousSale[0].sale_products_all,
        created_by: previousSale[0].created_by,
        created_at: previousSale[0].created_at
      };

      const oldDataJSON = JSON.stringify(oldData);

      const [response] = await db.execute(`INSERT INTO approval_data_capture (
        table_name, row_id, previous_data, present_data, 
        approval_status, approved_by, remarks, req_type,
        created_by, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW()
      )`, [
        'sale',
        previousSale[0].id,
        oldDataJSON,
        JSON.stringify({}),
        'pending',
        null,
        null,
        'delete',
        user_id,
      ]);

      return response;
    } catch (error) {
      console.error("Error in insertIntoApprovalDel:", error);
      throw error;
    }
  }