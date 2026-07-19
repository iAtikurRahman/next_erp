"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CompanyHeader from "../../../../_components/CompanyHeader";

const convertToBengaliNumbers = (text) => {
  const map = { 0: "০", 1: "১", 2: "২", 3: "৩", 4: "৪", 5: "৫", 6: "৬", 7: "৭", 8: "৮", 9: "৯" };
  return String(text).replace(/[0-9]/g, (d) => map[d] || d);
};

const HatcheryViewContent = () => {
  const searchParams = useSearchParams();
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const componentRef = useRef(null);

  // Read all data from URL params
  const type = searchParams.get("type") || "";
  const date = searchParams.get("date") || "";
  const buyer_seller = searchParams.get("buyer_seller") || "";
  const product_name = searchParams.get("product_name") || "";
  const quantity = searchParams.get("quantity") || "";
  const unit_price = searchParams.get("unit_price") || "";
  const total_price = searchParams.get("total_price") || "";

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
        filename: `hatchery-${type}-${date}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      };
      html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error("PDF error:", err);
    }
  };

  const isIncome = type === "income";

  const title = isIncome
    ? isBanglaMode ? "হ্যাচারি আয় বিবরণ" : "Hatchery Income Details"
    : isBanglaMode ? "হ্যাচারি ব্যয় বিবরণ" : "Hatchery Expenditure Details";

  const totalAmount = parseFloat(total_price || 0);
  const unitPriceNum = parseFloat(unit_price || 0);
  const quantityNum = parseFloat(quantity || 0);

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
        {/* Company header — logo + address */}
        <CompanyHeader title={title} />

        {/* Date / invoice line */}
        <div className="flex justify-end items-center mt-3 mb-1 text-xs text-gray-500">
          <span>
            {isBanglaMode ? "তারিখ:" : "Date:"}{" "}
            <strong>{formatDate(date)}</strong>
          </span>
        </div>

        <hr className="my-3" />

        {/* Detail rows table */}
        <div className="border border-gray-200 rounded-lg overflow-hidden text-sm mb-5">
          <table className="w-full">
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5">
                  {isBanglaMode ? "তারিখ" : "Date"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {formatDate(date)}
                </td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600">
                  {isIncome
                    ? isBanglaMode ? "ক্রেতার নাম" : "Buyer Name"
                    : isBanglaMode ? "সরবরাহকারীর নাম" : "Supplier Name"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {buyer_seller || "N/A"}
                </td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600">
                  {isBanglaMode ? "পণ্য / আইটেম" : "Product / Item"}
                </td>
                <td className="px-4 py-2.5 text-gray-800 font-semibold">
                  {product_name || "N/A"}
                </td>
              </tr>
              {isIncome && (
                <>
                  <tr className="border-b border-gray-100">
                    <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600">
                      {isBanglaMode ? "পরিমাণ" : "Quantity"}
                    </td>
                    <td className="px-4 py-2.5 text-gray-800">
                      {isBanglaMode ? convertToBengaliNumbers(quantityNum) : quantityNum}
                    </td>
                  </tr>
                  <tr className="border-b border-gray-100">
                    <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600">
                      {isBanglaMode ? "একক মূল্য" : "Unit Price"}
                    </td>
                    <td className="px-4 py-2.5 text-gray-800">
                      {fmt(unitPriceNum)} {isBanglaMode ? "টাকা" : "Tk"}
                    </td>
                  </tr>
                </>
              )}
              {/* Total amount as last row */}
              <tr className={isIncome ? "bg-green-50" : "bg-red-50"}>
                <td className={`px-4 py-3 font-bold text-sm ${isIncome ? "text-green-700" : "text-red-700"}`}>
                  {isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}
                </td>
                <td className={`px-4 py-3 font-bold text-lg ${isIncome ? "text-green-700" : "text-red-700"}`}>
                  {fmt(totalAmount)}{" "}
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

const HatcheryViewPage = () => (
  <Suspense fallback={<div className="flex items-center justify-center h-screen">Loading...</div>}>
    <HatcheryViewContent />
  </Suspense>
);

export const dynamic = "force-dynamic";
export default HatcheryViewPage;
