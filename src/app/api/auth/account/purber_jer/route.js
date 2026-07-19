export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
    try {
      // Validate the client request token
      const clientValidation = isValidRequestFromClient(req);
      if (!clientValidation.valid) {
        return NextResponse.json({
          status: 401,
          success: false,
          message: clientValidation.message,
        });
      }
  
      // Validate the server token
      await validateServerToken();
  
      const { searchParams } = new URL(req.url);
      const supplier_id = searchParams.get("supplier_id");
      const customer_id = searchParams.get("customer_id");
      const date = searchParams.get("date");
      let totalDueAmount = 0;
      
      // If customer_id is provided
      if (customer_id) {
        const [totalPayment] = await db.execute(`
          SELECT 
            customer_id, 
            SUM(total_sale_amount) AS total_amount_to_pay
          FROM 
            sale
          WHERE 
            flag = 0 AND customer_id = ?
            AND DATE(sale_date) <= ?
          GROUP BY 
            customer_id
        `, [customer_id, date]);

        const paymentAmount = totalPayment[0]?.total_amount_to_pay || 0;
        
        const [priviousP] = await db.execute(`
          SELECT * FROM payment 
          WHERE type = "customer" 
          AND customer_supplier_id = ? 
          AND created_at <= ? 
          ORDER BY id DESC LIMIT 1
        `, [customer_id, date]);
        
        if (priviousP && priviousP.length > 0) {
          const dateOne = priviousP[0].created_at; // Add [0] to access the first row
          
          const [totalPaid] = await db.execute(`
            SELECT 
              IFNULL(SUM(CASE WHEN transaction_type = 'receive' THEN payment_amount ELSE 0 END), 0) AS received_amount,
              IFNULL(SUM(CASE WHEN transaction_type = 'payment' THEN payment_amount ELSE 0 END), 0) AS paid_amount
            FROM 
              payment
            WHERE 
              type = 'customer'
              AND customer_supplier_id = ?
              AND created_at BETWEEN ? AND ?
          `, [customer_id, dateOne, date]);
      
          const received_amount = totalPaid[0]?.received_amount || 0;
          const paid_amount = totalPaid[0]?.paid_amount || 0;
      
          // Final Calculation
          const totalAmountToPay = Number(paymentAmount);
          const totalReceiveAmount = Number(received_amount);
          const totalPaidAmount = Number(paid_amount);
          totalDueAmount = (totalReceiveAmount - totalPaidAmount) - totalAmountToPay;
        } else {
          const [totalPaid] = await db.execute(`
            SELECT 
              IFNULL(SUM(CASE WHEN transaction_type = 'receive' THEN payment_amount ELSE 0 END), 0) AS received_amount,
              IFNULL(SUM(CASE WHEN transaction_type = 'payment' THEN payment_amount ELSE 0 END), 0) AS paid_amount
            FROM 
              payment
            WHERE 
              type = 'customer'
              AND customer_supplier_id = ?
              AND DATE(created_at) <= ?
          `, [customer_id, date]); // Fixed: Use customer_id instead of supplier_id
      
          const received_amount = totalPaid[0]?.received_amount || 0;
          const paid_amount = totalPaid[0]?.paid_amount || 0;
      
          // Final Calculation
          const totalAmountToPay = Number(paymentAmount);
          const totalReceiveAmount = Number(received_amount);
          const totalPaidAmount = Number(paid_amount);
          totalDueAmount = (totalReceiveAmount - totalPaidAmount) - totalAmountToPay;
        }  
      }

      // If supplier_id is provided (This block had incorrect condition)
      if (supplier_id) {
        const [totalPayment] = await db.execute(`
          SELECT 
            supplier_id, 
            SUM(total_payable_amount) AS total_amount_to_pay
          FROM 
            supply_stock
          WHERE 
            is_deleted = 0 AND supplier_id = ?
          GROUP BY 
            supplier_id
        `, [supplier_id]);

        const paymentAmount = totalPayment[0]?.total_amount_to_pay || 0;
    
        const [totalPaid] = await db.execute(`
          SELECT 
            IFNULL(SUM(CASE WHEN transaction_type = 'receive' THEN payment_amount ELSE 0 END), 0) AS received_amount,
            IFNULL(SUM(CASE WHEN transaction_type = 'payment' THEN payment_amount ELSE 0 END), 0) AS paid_amount
          FROM 
            payment
          WHERE 
            type = 'supplier'
            AND customer_supplier_id = ?
        `, [supplier_id]); // Fixed: Use supplier_id instead of customer_id
    
        const received_amount = totalPaid[0]?.received_amount || 0;
        const paid_amount = totalPaid[0]?.paid_amount || 0;
    
        // Final Calculation
        const totalAmountToPay = Number(paymentAmount);
        const totalReceiveAmount = Number(received_amount);
        const totalPaidAmount = Number(paid_amount);
        totalDueAmount = (totalReceiveAmount - totalPaidAmount) - totalAmountToPay;
      }
  
      return NextResponse.json({
        status: 200,
        success: true,
        jerAmount: totalDueAmount,
      });
    } catch (error) {
      console.error("Error while fetching payments:", error);
      return NextResponse.json({
        status: 500,
        success: false,
        message: "An error occurred while fetching payments.",
        error: error.message,
      });
    }
}