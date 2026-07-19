"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CompanyHeader from "../../../../_components/CompanyHeader";

const convertToBengaliNumbers = (text) => {
  const map = { 0: "০", 1: "১", 2: "২", 3: "৩", 4: "৪", 5: "৫", 6: "৬", 7: "৭", 8: "৮", 9: "৯" };
  return String(text).replace(/[0-9]/g, (d) => map[d] || d);
};

const InvestmentViewContent = () => {
  const searchParams = useSearchParams();
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const componentRef = useRef(null);

  const id = searchParams.get("id") || "";
  const date = searchParams.get("date") || "";
  const investment_type = searchParams.get("investment_type") || "";
  const amount = searchParams.get("amount") || "";
  const payment_type = searchParams.get("payment_type") || "";
  const status = searchParams.get("status") || "";
  const reference_number = searchParams.get("reference_number") || "";
  const interest_rate = searchParams.get("interest_rate") || "";
  const duration_months = searchParams.get("duration_months") || "";
  const maturity_date = searchParams.get("maturity_date") || "";
  const matured_amount = searchParams.get("matured_amount") || "";
  const investment_bank_name = searchParams.get("investment_bank_name") || "";
  const payment_bank_name = searchParams.get("payment_bank_name") || "";
  const closing_date = searchParams.get("closing_date") || "";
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
        filename: `investment-${id || date}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      };
      html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error("PDF error:", err);
    }
  };

  const title = isBanglaMode ? "বিনিয়োগের রশিদ" : "Investment Receipt";

  return (
    <div className="min-h-screen bg-gray-100 p-4">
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

      <div
        ref={componentRef}
        className="bg-white shadow-md rounded-lg p-6 max-w-3xl mx-auto"
      >
        <CompanyHeader title={title} />

        <div className="flex justify-end mt-3 mb-3 text-xs text-gray-500">
          <span>
            {isBanglaMode ? "তারিখ:" : "Date:"}{" "}
            <strong>{formatDate(date)}</strong>
          </span>
        </div>

        <hr className="mb-4" />

        <div className="border border-gray-200 rounded-lg overflow-hidden text-sm mb-5">
          <table className="w-full">
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                  {isBanglaMode ? "বিনিয়োগের ধরন" : "Investment Type"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {investment_type || "N/A"}
                </td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                  {isBanglaMode ? "পরিমাণ" : "Amount"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {fmt(amount)} {isBanglaMode ? "টাকা" : "Tk"}
                </td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                  {isBanglaMode ? "পেমেন্ট টাইপ" : "Payment Type"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {payment_type || "N/A"}
                </td>
              </tr>
              {investment_bank_name && (
                <tr className="border-b border-gray-100">
                  <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                    {isBanglaMode ? "বিনিয়োগ ব্যাংক" : "Investment Bank"}
                  </td>
                  <td className="px-4 py-2.5 text-gray-800 font-semibold">
                    {investment_bank_name}
                  </td>
                </tr>
              )}
              {payment_bank_name && (
                <tr className="border-b border-gray-100">
                  <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                    {isBanglaMode ? "পেমেন্ট ব্যাংক" : "Payment Bank"}
                  </td>
                  <td className="px-4 py-2.5 text-gray-800 font-semibold">
                    {payment_bank_name}
                  </td>
                </tr>
              )}
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                  {isBanglaMode ? "সুদের হার" : "Interest Rate"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {interest_rate ? `${interest_rate}%` : "N/A"}
                </td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                  {isBanglaMode ? "মেয়াদ" : "Duration"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {duration_months ? `${duration_months} ${isBanglaMode ? "মাস" : "months"}` : "N/A"}
                </td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                  {isBanglaMode ? "পরিপক্কতার তারিখ" : "Maturity Date"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {formatDate(maturity_date)}
                </td>
              </tr>
              {reference_number && (
                <tr className="border-b border-gray-100">
                  <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                    {isBanglaMode ? "রেফারেন্স নং" : "Reference No."}
                  </td>
                  <td className="px-4 py-2.5 text-gray-800 font-semibold">
                    {reference_number}
                  </td>
                </tr>
              )}
              {remarks && (
                <tr className="border-b border-gray-100">
                  <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                    {isBanglaMode ? "মন্তব্য" : "Remarks"}
                  </td>
                  <td className="px-4 py-2.5 text-gray-800 font-semibold">
                    {remarks}
                  </td>
                </tr>
              )}
              {closing_date && (
                <tr className="border-b border-gray-100">
                  <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                    {isBanglaMode ? "ক্লোজিং তারিখ" : "Closing Date"}
                  </td>
                  <td className="px-4 py-2.5 text-gray-800 font-semibold">
                    {formatDate(closing_date)}
                  </td>
                </tr>
              )}
              <tr className="bg-blue-50">
                <td className="px-4 py-3 font-bold text-sm text-blue-700">
                  {isBanglaMode ? "স্ট্যাটাস" : "Status"}
                </td>
                <td className="px-4 py-3 font-bold text-blue-700">
                  {isBanglaMode
                    ? (status === "Active" ? "সক্রিয়" : status === "Matured" ? "পরিণত" : status === "Closed" ? "বন্ধ" : status)
                    : status || "N/A"}
                </td>
              </tr>
              {matured_amount && parseFloat(matured_amount) > 0 && (
                <tr className="bg-green-50">
                  <td className="px-4 py-3 font-bold text-sm text-green-700">
                    {isBanglaMode ? "পরিপক্ক পরিমাণ" : "Matured Amount"}
                  </td>
                  <td className="px-4 py-3 font-bold text-lg text-green-700">
                    {fmt(matured_amount)} {isBanglaMode ? "টাকা" : "Tk"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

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

        <div className="mt-6 pt-3 border-t text-xs text-gray-400 text-right print:block hidden">
          {isBanglaMode ? "মুদ্রণের তারিখ:" : "Printed:"}{" "}
          {new Date().toLocaleDateString(isBanglaMode ? "bn-BD" : "en-GB")}
        </div>
      </div>
    </div>
  );
};

const InvestmentViewPage = () => (
  <Suspense fallback={<div className="flex items-center justify-center h-screen">Loading...</div>}>
    <InvestmentViewContent />
  </Suspense>
);

export const dynamic = "force-dynamic";
export default InvestmentViewPage;
