import db from "../../../../../lib/db_connec";

export async function insertIntoApproval(formData, updated_by, hatcheryIncomeId) {
  try {
    const query = `
      SELECT
        hi.id,
        hi.customer_name,
        hi.customer_address,
        hi.total_amount,
        hi.income_date,
        hi.additional_cost,
        hi.discount,
        hi.flag,
        hi.total_receivable_amount,
        hi.remarks,
        hi.updated_by,
        hi.updated_at,
        hi.created_by,
        hi.created_at,
        COALESCE(CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', hii.id,
            'expense_type', hii.type,
            'product_name', hii.product_name,
            'product_unit_price', hii.unit_price,
            'quantity', hii.quantity,
            'total_price', hii.total_price
          )
        ), ']'), '[]') AS hatchery_income_items
      FROM hatchery_income hi
      LEFT JOIN hatchery_income_items hii ON hii.hatchery_income_id = hi.id
      WHERE hi.id = ?
      GROUP BY hi.id
    `;
    const [previousIncome] = await db.query(query, [hatcheryIncomeId]);

    const oldData = {
      id: previousIncome?.[0]?.id ?? null,
      customer_name: previousIncome?.[0]?.customer_name ?? null,
      customer_address: previousIncome?.[0]?.customer_address ?? null,
      total_amount: previousIncome?.[0]?.total_amount ?? null,
      income_date: previousIncome?.[0]?.income_date ?? null,
      additional_cost: previousIncome?.[0]?.additional_cost ?? null,
      discount: previousIncome?.[0]?.discount ?? null,
      total_receivable_amount:
        previousIncome?.[0]?.total_receivable_amount ?? null,
      remarks: previousIncome?.[0]?.remarks ?? null,
      hatchery_income_items: previousIncome?.[0]?.hatchery_income_items ?? [],
    };

    const newData = {
      id: hatcheryIncomeId,
      customer_name: formData?.customer ?? null,
      customer_address: formData?.buyer_address ?? null,
      total_amount: formData?.total_sale_amount ?? null,
      income_date: formData?.sale_date ?? null,
      additional_cost: formData?.other_cost ?? null,
      discount: formData?.overall_discount ?? null,
      total_receivable_amount: formData?.total_receivable_amount ?? null,
      remarks: formData?.remarks ?? null,
      hatchery_income_items: formData?.sale_all_products ?? [],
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
        "hatchery_income",
        previousIncome[0].id,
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
    console.error("Error in insertIntoApproval:", error);
    throw error;
  }
}

export async function insertIntoApprovalDel(hatcheryIncomeId, user_id) {
  try {
    const query = `
      SELECT
        hi.id,
        hi.customer_name,
        hi.customer_address,
        hi.total_amount,
        hi.income_date,
        hi.additional_cost,
        hi.discount,
        hi.total_receivable_amount,
        hi.remarks,
        hi.created_by,
        hi.created_at,
        COALESCE(CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', hii.id,
            'expense_type', hii.type,
            'product_name', hii.product_name,
            'product_unit_price', hii.unit_price,
            'quantity', hii.quantity,
            'total_price', hii.total_price
          )
        ), ']'), '[]') AS hatchery_income_items
      FROM hatchery_income hi
      LEFT JOIN hatchery_income_items hii ON hii.hatchery_income_id = hi.id
      WHERE hi.id = ?
      GROUP BY hi.id
    `;
    const [previousIncome] = await db.query(query, [hatcheryIncomeId]);

    const oldData = {
      id: previousIncome?.[0]?.id ?? null,
      customer_name: previousIncome?.[0]?.customer_name ?? null,
      customer_address: previousIncome?.[0]?.customer_address ?? null,
      total_amount: previousIncome?.[0]?.total_amount ?? null,
      income_date: previousIncome?.[0]?.income_date ?? null,
      additional_cost: previousIncome?.[0]?.additional_cost ?? null,
      discount: previousIncome?.[0]?.discount ?? null,
      total_receivable_amount:
        previousIncome?.[0]?.total_receivable_amount ?? null,
      remarks: previousIncome?.[0]?.remarks ?? null,
      hatchery_income_items: previousIncome?.[0]?.hatchery_income_items ?? [],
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
        "hatchery_income",
        previousIncome[0].id,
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
    console.error("Error in insertIntoApprovalDel:", error);
    throw error;
  }
}