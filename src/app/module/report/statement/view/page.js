"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import CompanyHeader from "../../../../_components/CompanyHeader";

const convertToBengaliNumbers = (text) => {
  const map = { 0: "০", 1: "১", 2: "২", 3: "৩", 4: "৪", 5: "৫", 6: "৬", 7: "৭", 8: "৮", 9: "৯" };
  return String(text).replace(/[0-9]/g, (d) => map[d] || d);
};

const StatementViewContent = () => {
  const searchParams = useSearchParams();
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";
  const detailsFilter = searchParams.get("detailsFilter") || "without";

  const [statements, setStatements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const componentRef = useRef(null);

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
    const n = Number(val || 0);
    const s = n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return isBanglaMode ? convertToBengaliNumbers(s) : s;
  };

  useEffect(() => {
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBanglaMode(savedBanglaMode);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const tokenRes = await axios.get("/api/auth/token");
        const token = tokenRes.data?.token;
        if (!token) throw new Error("No token");

        const params = { fetchAll: "true" };
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;

        const res = await axios.get("/api/auth/report/statement", {
          params,
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.data?.success && Array.isArray(res.data.data)) {
          const sorted = [...res.data.data].sort(
            (a, b) => new Date(b.date) - new Date(a.date)
          );
          setStatements(sorted);
        }
      } catch (err) {
        console.error("Error fetching statements:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [startDate, endDate]);

  const handlePrint = () => window.print();

  const handleDownloadPDF = async () => {
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const element = componentRef.current;
      const opt = {
        margin: [0.4, 0.3],
        filename: `statement-${startDate || "all"}-${endDate || "all"}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "in", format: "a4", orientation: "landscape" },
      };
      html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error("PDF error:", err);
    }
  };

  const showDetails = detailsFilter === "with";

  // Totals
  const totals = statements.reduce(
    (acc, s) => {
      const d = s?.details?.[0] || {};
      acc.sell += Number(d.sell || 0);
      acc.sell_return += Number(d.sell_return || 0);
      acc.supply += Number(d.supply || 0);
      acc.amount_receive += Number(d.amount_receive || 0);
      acc.amount_payment += Number(d.amount_payment || 0);
      acc.other_expenditure += Number(d.other_expenditure || 0);
      acc.other_income += Number(d.other_income || 0);
      acc.withdrawal += Number(d.withdrawal || 0);
      acc.hatchery_income += Number(d.hatchery_income || 0);
      acc.hatchery_expenditure += Number(d.hatchery_expenditure || 0);
      return acc;
    },
    {
      sell: 0, sell_return: 0, supply: 0, amount_receive: 0, amount_payment: 0,
      other_expenditure: 0, other_income: 0, withdrawal: 0,
      hatchery_income: 0, hatchery_expenditure: 0,
    }
  );

  const dateRangeLabel = () => {
    if (startDate && endDate)
      return `${formatDate(startDate)} – ${formatDate(endDate)}`;
    if (startDate) return `${isBanglaMode ? "থেকে:" : "From:"} ${formatDate(startDate)}`;
    if (endDate) return `${isBanglaMode ? "পর্যন্ত:" : "To:"} ${formatDate(endDate)}`;
    return isBanglaMode ? "সকল তারিখ" : "All Dates";
  };

  const cols = [
    { key: "sell", label: isBanglaMode ? "বিক্রয়" : "Sell" },
    { key: "sell_return", label: isBanglaMode ? "বিক্রয় ফেরত" : "Sell Return" },
    { key: "supply", label: isBanglaMode ? "সরবরাহ" : "Supply" },
    { key: "amount_receive", label: isBanglaMode ? "পাওনা টাকা" : "Amt. Receive" },
    { key: "amount_payment", label: isBanglaMode ? "প্রদান টাকা" : "Amt. Payment" },
    { key: "other_expenditure", label: isBanglaMode ? "খরচ" : "Expenditure" },
    { key: "other_income", label: isBanglaMode ? "অন্যান্য আয়" : "Other Income" },
    { key: "withdrawal", label: isBanglaMode ? "উত্তোলন" : "Withdrawal" },
    { key: "hatchery_income", label: isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income" },
    { key: "hatchery_expenditure", label: isBanglaMode ? "হ্যাচারি খরচ" : "Hatchery Exp." },
  ];

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      {/* Action buttons – hidden on print */}
      <div className="flex justify-end gap-3 mb-4 print:hidden">
        <button
          onClick={() => setIsBanglaMode((v) => !v)}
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

      {/* Printable / PDF area */}
      <div
        ref={componentRef}
        className="bg-white shadow-md rounded-lg p-6 max-w-[1200px] mx-auto"
      >
        {/* Company header */}
        <CompanyHeader title={isBanglaMode ? "বিবৃতি রিপোর্ট" : "Statement Report"} />

        {/* Date range */}
        <p className="text-center text-sm text-gray-500 mt-1 mb-4">{dateRangeLabel()}</p>

        <hr className="mb-4" />

        {loading ? (
          <p className="text-center py-12 text-gray-500">
            {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
          </p>
        ) : statements.length === 0 ? (
          <p className="text-center py-12 text-gray-500">
            {isBanglaMode ? "কোন তথ্য পাওয়া যায়নি" : "No data found"}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-200">
                  <th className="border border-gray-300 px-2 py-2 whitespace-nowrap text-left">
                    {isBanglaMode ? "তারিখ" : "Date"}
                  </th>
                  {cols.map((c) => (
                    <th key={c.key} className="border border-gray-300 px-2 py-2 whitespace-nowrap text-right">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {statements.map((statement, idx) => {
                  const d = statement?.details?.[0] || {};
                  return (
                    <React.Fragment key={statement.date || idx}>
                      <tr className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        <td className="border border-gray-200 px-2 py-1.5 whitespace-nowrap text-left">
                          {isBanglaMode
                            ? convertToBengaliNumbers(formatDate(statement.date))
                            : formatDate(statement.date)}
                        </td>
                        {cols.map((c) => (
                          <td key={c.key} className="border border-gray-200 px-2 py-1.5 text-right">
                            {fmt(d[c.key])}
                          </td>
                        ))}
                      </tr>
                      {/* Sub-details rows */}
                      {showDetails &&
                        statement.details &&
                        statement.details.length > 1 &&
                        statement.details.slice(1).map((detail, di) => (
                          <tr key={`${statement.date}-${di}`} className="bg-blue-50 text-xs text-gray-600">
                            <td className="border border-gray-200 px-2 py-1 pl-6 whitespace-nowrap text-left">
                              {isBanglaMode
                                ? convertToBengaliNumbers(formatDate(detail.date))
                                : formatDate(detail.date)}
                            </td>
                            {cols.map((c) => (
                              <td key={c.key} className="border border-gray-200 px-2 py-1 text-right">
                                {fmt(detail[c.key])}
                              </td>
                            ))}
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
              {/* Totals footer */}
              <tfoot>
                <tr className="bg-gray-800 text-white font-bold">
                  <td className="border border-gray-600 px-2 py-2">
                    {isBanglaMode ? "মোট" : "TOTAL"}
                  </td>
                  {cols.map((c) => (
                    <td key={c.key} className="border border-gray-600 px-2 py-2 text-right">
                      {fmt(totals[c.key])}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Summary cards */}
        {!loading && statements.length > 0 && (
          <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            {[
              {
                label: isBanglaMode ? "মোট বিক্রয়" : "Total Sell",
                value: totals.sell,
                color: "green",
              },
              {
                label: isBanglaMode ? "মোট সরবরাহ খরচ" : "Total Supply Cost",
                value: totals.supply,
                color: "orange",
              },
              {
                label: isBanglaMode ? "মোট খরচ" : "Total Expenditure",
                value: totals.other_expenditure + totals.supply + totals.amount_payment + totals.withdrawal + totals.hatchery_expenditure,
                color: "red",
              },
              {
                label: isBanglaMode ? "নেট আয়" : "Net Income",
                value:
                  totals.sell +
                  totals.amount_receive +
                  totals.other_income +
                  totals.hatchery_income -
                  totals.sell_return -
                  totals.supply -
                  totals.amount_payment -
                  totals.other_expenditure -
                  totals.withdrawal -
                  totals.hatchery_expenditure,
                color: "blue",
              },
            ].map((card) => (
              <div
                key={card.label}
                className={`rounded-lg p-3 border ${
                  card.color === "green"
                    ? "bg-green-50 border-green-200"
                    : card.color === "red"
                    ? "bg-red-50 border-red-200"
                    : card.color === "orange"
                    ? "bg-orange-50 border-orange-200"
                    : "bg-blue-50 border-blue-200"
                }`}
              >
                <div
                  className={`text-xs font-semibold uppercase tracking-wide mb-1 ${
                    card.color === "green"
                      ? "text-green-600"
                      : card.color === "red"
                      ? "text-red-600"
                      : card.color === "orange"
                      ? "text-orange-600"
                      : "text-blue-600"
                  }`}
                >
                  {card.label}
                </div>
                <div
                  className={`text-lg font-bold ${
                    card.color === "green"
                      ? "text-green-700"
                      : card.color === "red"
                      ? "text-red-700"
                      : card.color === "orange"
                      ? "text-orange-700"
                      : card.value >= 0
                      ? "text-blue-700"
                      : "text-red-700"
                  }`}
                >
                  {fmt(card.value)}
                  <span className="text-xs font-normal ml-1">
                    {isBanglaMode ? "টাকা" : "Tk"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Print footer */}
        <div className="mt-8 pt-4 border-t text-xs text-gray-400 text-right print:block hidden">
          {isBanglaMode ? "মুদ্রণের তারিখ:" : "Printed:"}{" "}
          {new Date().toLocaleDateString(isBanglaMode ? "bn-BD" : "en-GB")}
        </div>
      </div>
    </div>
  );
};

const StatementViewPage = () => (
  <Suspense fallback={<div className="flex items-center justify-center h-screen">Loading...</div>}>
    <StatementViewContent />
  </Suspense>
);

export const dynamic = "force-dynamic";
export default StatementViewPage;
