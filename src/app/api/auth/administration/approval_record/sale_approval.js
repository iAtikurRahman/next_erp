import db from "../../../../lib/db_connec"

export default async function SaleApproval(data, action) {
  const req_type = data.req_type;

  if (req_type === 'delete') {
    if (action === 'approved') {
      // Restore product stock before deleting
      const [saleProducts] = await db.execute(
        `SELECT * FROM sale_products WHERE sale_id = ?`, [data.row_id]
      );
      for (const product of saleProducts) {
        const product_package_id = product.product_package_id;
        const quantity = product.quantity;
        const [stockRows] = await db.execute(
          `SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1`,
          [product_package_id]
        );
        if (stockRows.length > 0) {
          const latestStock = stockRows[0];
          const total_remaining_quantity = Number(latestStock.total_remaining_quantity || 0) + Number(quantity);
          const warehouse_remaing_quantity = Number(latestStock.warehouse_remaing_quantity || 0) + Number(quantity);
          let newProductData = latestStock.product_json
            ? (typeof latestStock.product_json === 'string' ? JSON.parse(latestStock.product_json) : latestStock.product_json)
            : {};
          newProductData[product_package_id] = Number(newProductData[product_package_id] || 0) + Number(quantity);
          let newWarehouseData = latestStock.warehouse_json
            ? (typeof latestStock.warehouse_json === 'string' ? JSON.parse(latestStock.warehouse_json) : latestStock.warehouse_json)
            : {};
          newWarehouseData[latestStock.warehouse_id] = Number(newWarehouseData[latestStock.warehouse_id] || 0) + Number(quantity);
          await db.execute(
            `INSERT INTO product_stock_history
              (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
               initial_quantity, sale_stock_quantity, warehouse_remaing_quantity,
               total_remaining_quantity, updated_at, updated_by, created_at, created_by)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?)`,
            [
              'sale', data.row_id, product_package_id,
              JSON.stringify(newProductData), latestStock.warehouse_id,
              JSON.stringify(newWarehouseData), 0, quantity,
              warehouse_remaing_quantity, total_remaining_quantity,
              data.updated_by, data.updated_by,
            ]
          );
        }
      }
      await db.execute(`DELETE FROM sale_products WHERE sale_id = ?`, [data.row_id]);
      await db.execute(`DELETE FROM sale WHERE id = ?`, [data.row_id]);
    } else if (action === 'rejected') {
      await db.query(
        `UPDATE sale SET flag = 0, updated_by = ?, updated_at = NOW() WHERE id = ?`,
        [data.updated_by, data.row_id]
      );
    }
    return true;
  }

  //present data will update
    const present_data = typeof data.present_data === 'string' ? JSON.parse(data.present_data) : data.present_data;

    if (action == 'approved') {

    // Update the sale table
    const saleQuery = `
      UPDATE sale 
      SET 
        party_no = ?, 
        truck_id = ?, 
        sale_type = ?, 
        customer_id = ?, 
        total_quantity = ?, 
        total_sale_amount = ?, 
        overall_discount = ?, 
        other_cost = ?,
        updated_by = ?, 
        updated_at = NOW()
      WHERE id = ?
    `;

    await db.execute(saleQuery, [
      present_data.party_no ||null,
      present_data.truck_id || null,
      present_data.sale_type,
      present_data.customer_id,
      present_data.total_quantity,
      present_data.total_sale_amount,
      present_data.overall_discount || 0,
      present_data.other_cost || 0,
      data.updated_by,
      present_data.id, // Sale ID for WHERE clause
    ]);

    const sale_products_all = Array.isArray(present_data.sale_products_all)
      ? present_data.sale_products_all
      : JSON.parse(present_data.sale_products_all || "[]");

    // Keep stock history in sync for approved edits (same behavior as direct admin edit).
    const [previousProducts] = await db.execute(
      "SELECT * FROM sale_products WHERE sale_id = ?",
      [data.row_id]
    );
    const valueMap = Object.fromEntries(
      sale_products_all.map((d) => [d.product_package_id, d.quantity])
    );

    for (const product of previousProducts) {
      const newQuantity = Number(valueMap[product.product_package_id] || 0);
      if (newQuantity === Number(product.quantity)) {
        continue;
      }

      const quantityDiff = newQuantity - Number(product.quantity);
      const [stockRows] = await db.execute(
        "SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1",
        [product.product_package_id]
      );

      if (stockRows.length > 0) {
        const latestStock = stockRows[0];
        const total_remaining_quantity =
          Number(latestStock.total_remaining_quantity || 0) - quantityDiff;
        const warehouse_remaing_quantity =
          Number(latestStock.warehouse_remaing_quantity || 0) - quantityDiff;

        const newProductData = latestStock.product_json
          ? typeof latestStock.product_json === "string"
            ? JSON.parse(latestStock.product_json)
            : latestStock.product_json
          : {};
        newProductData[product.product_package_id] =
          Number(newProductData[product.product_package_id] || 0) - quantityDiff;

        const newWarehouseData = latestStock.warehouse_json
          ? typeof latestStock.warehouse_json === "string"
            ? JSON.parse(latestStock.warehouse_json)
            : latestStock.warehouse_json
          : {};
        newWarehouseData[latestStock.warehouse_id] =
          Number(newWarehouseData[latestStock.warehouse_id] || 0) - quantityDiff;

        await db.execute(
          `INSERT INTO product_stock_history
            (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
             initial_quantity, sale_stock_quantity, warehouse_remaing_quantity,
             total_remaining_quantity, updated_at, updated_by, created_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?)`,
          [
            "sale",
            data.row_id,
            product.product_package_id,
            JSON.stringify(newProductData),
            latestStock.warehouse_id,
            JSON.stringify(newWarehouseData),
            0,
            product.quantity,
            warehouse_remaing_quantity,
            total_remaining_quantity,
            data.updated_by,
            data.updated_by,
          ]
        );
      }
    }

    // Delete existing sale products to prevent duplicates
    await db.execute("DELETE FROM sale_products WHERE sale_id = ?", [data.row_id]);

    // Insert updated sale products in bulk
    const productQuery = `
      INSERT INTO sale_products (
        sale_id, product_package_id, quantity, product_unit_price, 
        product_unit_additional_price, product_unit_discount_price, 
        product_total_price, updated_by, created_by
      ) VALUES ?
    `;
    
    const productValues = sale_products_all.map((product) => [
      data.row_id, // Use existing sale ID
      product.product_package_id,
      product.quantity,
      product.product_unit_price,
      product.product_unit_additional_price ?? 0, // Default 0 if undefined
      product.product_unit_discount_price ?? 0, // Default 0 if undefined
      product.product_total_price,
      data.updated_by,
      data.updated_by, // Keeping same as updated_by, you can adjust this
    ]);


    if (productValues.length > 0) {
      await db.query(productQuery, [productValues]);
    }

    //update the sale table
    await db.query(
      `UPDATE sale 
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
            `UPDATE sale 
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