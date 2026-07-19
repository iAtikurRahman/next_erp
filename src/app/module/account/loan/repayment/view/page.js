"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CompanyHeader from "../../../../../_components/CompanyHeader";

const convertToBengaliNumbers = (text) => {
  const map = { 0: "০", 1: "১", 2: "২", 3: "৩", 4: "৪", 5: "৫", 6: "৬", 7: "৭", 8: "৮", 9: "৯" };
  return String(text).replace(/[0-9]/g, (d) => map[d] || d);
};

const LoanRepaymentViewContent = () => {
  const searchParams = useSearchParams();
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const componentRef = useRef(null);

  const loan_number = searchParams.get("loan_number") || "";
  const bank_name = searchParams.get("bank_name") || "";
  const payment_date = searchParams.get("payment_date") || "";
  const amount_paid = searchParams.get("amount_paid") || "";
  const remaining_balance = searchParams.get("remaining_balance") || "";
  const payment_status = searchParams.get("payment_status") || "";
  const is_paid = searchParams.get("is_paid") || "";
  const remarks = searchParams.get("remarks") || "";

  useEffect(() => {
    const saved = localStorage.getItem("isBanglaMode") === "true";
    setIsBanglaMode(saved);
  }, []);

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      const datePart = String(dateString).split("T")[0].split(" ")[0];
      const [year, month, day] = datePart.split("-");
      if (!year || !month || !day) return datePart;
      const parsed = new Date(Number(year), Number(month) - 1, Number(day));
      if (isNaN(parsed.getTime())) return datePart;
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(parsed);
    } catch {
      return "N/A";
    }
  };

  const fmt = (val) => {
    const n = parseFloat(val || 0);
    const s = n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return isBanglaMode ? convertToBengaliNumbers(s) : s;
  };

  const handlePrint = () => window.print();

  const handleDownloadPDF = async () => {
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const element = componentRef.current;
      const opt = {
        margin: 0.4,
        filename: `loan-repayment-${loan_number}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      };
      html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error("PDF error:", err);
    }
  };

  const title = isBanglaMode ? "ঋণ পরিশোধ বিবরণ" : "Loan Repayment Details";

  const paidStatusLabel = is_paid === "1"
    ? (isBanglaMode ? "পরিশোধিত" : "Paid")
    : (isBanglaMode ? "অপরিশোধিত" : "Unpaid");

  const rows = [
    { label: isBanglaMode ? "তারিখ" : "Date", value: formatDate(payment_date) },
    { label: isBanglaMode ? "ঋণ নম্বর" : "Loan Number", value: loan_number || "N/A" },
    { label: isBanglaMode ? "ব্যাংকের নাম" : "Bank Name", value: bank_name || "N/A" },
    { label: isBanglaMode ? "অবশিষ্ট ব্যালেন্স" : "Remaining Balance", value: remaining_balance ? `${fmt(remaining_balance)} ${isBanglaMode ? "টাকা" : "Tk"}` : "N/A" },
    { label: isBanglaMode ? "পেমেন্ট স্ট্যাটাস" : "Payment Status", value: payment_status || "N/A" },
    { label: isBanglaMode ? "পরিশোধ অবস্থা" : "Paid Status", value: paidStatusLabel },
    remarks ? { label: isBanglaMode ? "মন্তব্য" : "Remarks", value: remarks } : null,
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      {/* Action buttons — hidden on print */}
      <div className="flex justify-end gap-3 mb-4 print:hidden">
        <button
          onClick={() => {
            const newMode = !isBanglaMode;
            setIsBanglaMode(newMode);
            localStorage.setItem("isBanglaMode", String(newMode));
          }}
          className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 text-sm"
        >
          {isBanglaMode ? "Show English" : "বাংলা দেখুন"}
        </button>
        <button
          onClick={handleDownloadPDF}
          className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
        >
          ⬇ PDF
        </button>
        <button
          onClick={handlePrint}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
        >
          🖨 {isBanglaMode ? "প্রিন্ট" : "Print"}
        </button>
      </div>

      {/* Printable area */}
      <div
        ref={componentRef}
        className="bg-white shadow-md rounded-lg p-6 max-w-2xl mx-auto"
      >
        {/* Company header */}
        <CompanyHeader title={title} />

        {/* Date right-aligned */}
        <div className="flex justify-end mt-3 mb-3 text-xs text-gray-500">
          <span>
            {isBanglaMode ? "তারিখ:" : "Date:"}{" "}
            <strong>{formatDate(payment_date)}</strong>
          </span>
        </div>

        <hr className="mb-4" />

        {/* Detail rows table */}
        <div className="border border-gray-200 rounded-lg overflow-hidden text-sm mb-5">
          <table className="w-full">
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-gray-100 last:border-b-0">
                  <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                    {row.label}
                  </td>
                  <td className="px-4 py-2.5 text-gray-800 font-semibold">
                    {row.value}
                  </td>
                </tr>
              ))}
              {/* Amount paid row */}
              <tr className="bg-blue-50">
                <td className="px-4 py-3 font-bold text-sm text-blue-700">
                  {isBanglaMode ? "পরিশোধিত পরিমাণ" : "Amount Paid"}
                </td>
                <td className="px-4 py-3 font-bold text-lg text-blue-700">
                  {fmt(amount_paid)}{" "}
                  <span className="text-sm font-normal">{isBanglaMode ? "টাকা" : "Tk"}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Signature section */}
        <div className="flex justify-between mt-16 text-sm text-gray-600">
          <div className="text-center">
            <div className="border-t border-gray-400 w-32 mx-auto mb-1" />
            {isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Prepared By"}
          </div>
          <div className="text-center">
            <div className="border-t border-gray-400 w-32 mx-auto mb-1" />
            {isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"}
          </div>
          <div className="text-center">
            <div className="border-t border-gray-400 w-32 mx-auto mb-1" />
            {isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}
          </div>
        </div>

        {/* Print footer */}
        <div className="mt-6 pt-3 border-t text-xs text-gray-400 text-right print:block hidden">
          {isBanglaMode ? "মুদ্রণের তারিখ:" : "Printed:"}{" "}
          {new Date().toLocaleDateString(isBanglaMode ? "bn-BD" : "en-GB")}
        </div>
      </div>
    </div>
  );
};

const LoanRepaymentViewPage = () => (
  <Suspense fallback={<div className="flex items-center justify-center h-screen">Loading...</div>}>
    <LoanRepaymentViewContent />
  </Suspense>
);

export const dynamic = "force-dynamic";
export default LoanRepaymentViewPage;
