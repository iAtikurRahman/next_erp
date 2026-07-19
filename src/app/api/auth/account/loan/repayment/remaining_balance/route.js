export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../../lib/db_connec";
export async function GET(req) {
  // Create a URL object from the request URL to get search parameters
  const { searchParams } = new URL(req.url);

  // Extract the loan_number from the searchParams
  const loan_number = searchParams.get("loan_number");

  if (!loan_number) {
    return NextResponse.json({
      status: 400,
      success: false,
      message: "Loan number is required",
    });
  }

  const query = `
      SELECT 
        l.id,
        l.loan_number,
        l.total_payable_amount,
        l.total_amount_paid
      FROM 
        loan l
      WHERE
        l.loan_number = ?
      ORDER BY 
        l.id DESC
      LIMIT 1;
  `;

  try {
    const [rows] = await db.query(query, [loan_number]);

    if (rows.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Loan not found",
      });
    }

    const loan = rows[0];

    // Calculate the remaining balance
    const remainingBalance = loan.total_payable_amount - loan.total_amount_paid;

    return NextResponse.json({
      status: 200,
      success: true,
      data: {
        loan_number: loan.loan_number,
        total_payable_amount: loan.total_payable_amount,
        total_amount_paid: loan.total_amount_paid,
        remaining_balance: remainingBalance,
      },
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching loan data.",
      error: error.message,
    });
  }
}
