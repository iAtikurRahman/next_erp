export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import SaleApproval from "./sale_approval";
import ExpenditureApproval from "./expenditure_approval";
import PaymentApproval from "./payment_approval";
import OtherIncomeApproval from "./other_income_approval";
import WithdrawalApproval from "./withdrawal_approval";
import HatcheryIncomeApproval from "./hatchery_income_approval";
import HatcheryExpenditureApproval from "./hatchery_expenditure_approval";
import BankTransferApproval from "./bank_transfer_approval";

//make a post request to update the approval status of the record
export async function POST(req) {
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
      

      // Parse the JSON request body
      const formData = await req.json();  

      const { 
          id, 
          table_name, 
          row_id,  
          approval_status,
          created_by, 
          updated_by 
      } = formData;

      // Validate required fields
      if (!id || !table_name || !row_id || !approval_status || !created_by) {
          return NextResponse.json({
              status: 400,
              success: false,
              message: "Missing required fields (id, table_name, row_id, approval_status, created_by are required).",
          });
      }

      // chekc the approval status
      if (formData.approval_status == 'approved' || 'rejected') {
        if (formData.table_name == 'sale') {
          await SaleApproval(formData,formData.approval_status)
        }else if(formData.table_name == 'expenditure'){
          await ExpenditureApproval(formData,formData.approval_status)
        }else if(formData.table_name == 'payment'){
          await PaymentApproval(formData,formData.approval_status)
        }else if(formData.table_name == 'other_income'){
          await OtherIncomeApproval(formData,formData.approval_status)
        }else if(formData.table_name == 'withdrawal'){
          await WithdrawalApproval(formData,formData.approval_status)
        }else if(formData.table_name == 'hatchery_income'){
          await HatcheryIncomeApproval(formData,formData.approval_status)
        }else if(formData.table_name == 'hatchery_expenditure'){
          await HatcheryExpenditureApproval(formData,formData.approval_status)
        }else if(formData.table_name == 'bank_transfer'){
          await BankTransferApproval(formData,formData.approval_status)
        }else{
            return NextResponse.json({
              status: 200,
              success: true,
              message: "Approval status updated successfully.",
          })       
        }    
      }else{
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Approval status updated successfully.",
        })
      }
      

      // Update the approval status in the database
      const [result] = await db.query(
          `UPDATE approval_data_capture 
           SET approval_status = ?, 
               approved_by = ?, 
               updated_by = ?, 
               updated_at = NOW() 
           WHERE id = ?`,
          [
              approval_status,
              updated_by || null,
              updated_by || null,
              id,
          ]
      );

      // Check if the record was found and updated
      if (result.affectedRows === 0) {
          return NextResponse.json({
              status: 404,
              success: false,
              message: "Record not found or no changes made.",
          });
      }

      return NextResponse.json({
          status: 200,
          success: true,
          message: "Approval status updated successfully.",
      });
  } catch (error) {
      console.error("Error updating approval data:", error);
      return NextResponse.json({
          status: 500,
          success: false,
          message: "An error occurred while updating the approval status.",
          error: error.message,
      });
  }
}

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
      const page = parseInt(searchParams.get("page"), 10) || 1;
      const id = parseInt(searchParams.get("id"));
      const table_name = searchParams.get("table_name");  // table_name is not an integer, should be a string
      const limit = 10;
      const offset = (page - 1) * limit;
  
      if (isNaN(limit) || isNaN(offset)) {
        throw new Error("Invalid pagination parameters");
      }
  
      // Start with the basic query
      let query = `
        SELECT 
          adc.id,
          adc.table_name,
          adc.row_id,
          adc.previous_data,
          adc.present_data,
          adc.req_type,
          adc.approval_status,
          adc.approved_by,
          adc.remarks,
          adc.created_by,
          adc.updated_by,
          CAST(adc.created_at AS CHAR) AS created_at,
          adc.updated_at,
          u.name AS created_by_name, 
          u.email AS created_by_email
        FROM approval_data_capture AS adc
        LEFT JOIN users AS u ON adc.created_by = u.id
        WHERE approval_status = 'pending'`;
  
      let params = [];
  
      // Add conditions based on the presence of id and table_name
      if (id) {
        query += ` AND adc.id = ?`;
        params.push(id);
      }
      if (table_name) {
        query += ` AND adc.TABLE_NAME = ?`;
        params.push(table_name);
      }
  
      // Count total pending records for pagination
      const countQuery = `SELECT COUNT(id) AS total FROM approval_data_capture WHERE approval_status = 'pending'`;
      const [countRows] = await db.query(countQuery);
      const total = countRows[0]?.total || 0;

      // Add pagination
      query += ` ORDER BY adc.created_at DESC LIMIT ? OFFSET ?`;
      params.push(limit, offset);
  
      const [rows] = await db.query(query, params);
  
      return NextResponse.json({
        status: 200,
        success: true,
        data: rows,
        total,
      });
    } catch (error) {
      return NextResponse.json({
        status: 500,
        success: false,
        message: "An error occurred while fetching products.",
        error: error.message,
      });
    }
  }