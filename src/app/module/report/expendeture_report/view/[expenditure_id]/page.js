"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import axios from "axios";
import html2pdf from "html2pdf.js";
import CompanyHeader from "../../../../../_components/CompanyHeader";
import { useModulePermissions } from "../../../../../_components/PermissionsContext";

const ExpenditureReportViewPage = () => {
  const { expenditure_id } = useParams();
  const [expenditure, setExpenditure] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [token, setToken] = useState(null);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "expendeture_report");
  const componentRef = useRef(null);
  const hasAutoPrintedRef = useRef(false);

  const t = (en, bn) => (isBanglaMode ? bn : en);

  useEffect(() => {
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBanglaMode(savedBanglaMode);
  }, []);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        setToken(res.data?.token);
      } catch (err) {
        setError("Failed to retrieve token");
        setLoading(false);
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (!expenditure_id || !token) return;

    const fetchExpenditure = async () => {
      try {
        const res = await axios.get(`/api/auth/report/expendeture_report?id=${expenditure_id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const row = res.data?.data?.[0];
        if (!row) {
          setError("Expenditure not found");
          setLoading(false);
          return;
        }

        let parsedItems = [];
        if (Array.isArray(row.items)) {
          parsedItems = row.items;
        } else if (typeof row.items === "string") {
          try {
            parsedItems = JSON.parse(row.items);
          } catch {
            parsedItems = [];
          }
        }

        setExpenditure({ ...row, items: parsedItems });
        setLoading(false);
      } catch (err) {
        setError("Failed to fetch expenditure details");
        setLoading(false);
      }
    };

    fetchExpenditure();
  }, [expenditure_id, token]);

  useEffect(() => {
    if (!loading && expenditure && !hasAutoPrintedRef.current) {
      hasAutoPrintedRef.current = true;
      setTimeout(() => {
        window.print();
      }, 300);
    }
  }, [loading, expenditure]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    if (!componentRef.current || !expenditure) return;

    const opt = {
      margin: 0.3,
      filename: `expenditure-details-${expenditure?.expenditure_id || expenditure?.id || "record"}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
    };

    html2pdf().set(opt).from(componentRef.current).save();
  };

  if (loading) return <div className="text-center py-10 text-lg">{t("Loading...", "লোড হচ্ছে...")}</div>;
  if (error) return <div className="text-center py-10 text-red-600">{error}</div>;

  const totalItemCost = Number(expenditure?.total_item_cost || 0);
  const otherCost = Number(expenditure?.other_cost || 0);
  const transportationCost = Number(expenditure?.transportion_cost || 0);
  const totalAmount = Number(expenditure?.total_amount || 0);

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(dateString));
    } catch {
      return "N/A";
    }
  };

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <div className="flex justify-end mb-4 print:hidden">
        <button
          onClick={() => {
            const next = !isBanglaMode;
            setIsBanglaMode(next);
            localStorage.setItem("isBanglaMode", String(next));
          }}
          className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
        >
          {t("বাংলা দেখুন", "Show English")}
        </button>
      </div>

      <div ref={componentRef} className="bg-white p-4 shadow-md print-container flex flex-col min-h-[calc(100vh-120px)]">
        <div className="flex justify-start items-center mb-4">
          <p className="text-xs">{new Date().toLocaleDateString()}, {new Date().toLocaleTimeString()}</p>
        </div>

        <CompanyHeader title={t("Expenditure Details", "ব্যয়ের বিস্তারিত")} />

        <div className="grid grid-cols-2 gap-8 text-xs mb-4">
          <div>
            <p><strong>{t("Date", "তারিখ")}:</strong> {formatDate(expenditure?.expenditure_date)}</p>
            <p><strong>{t("Payment Type", "পেমেন্ট ধরন")}:</strong> {expenditure?.payment_type || "N/A"}</p>
            <p><strong>{t("Generated By", "তৈরি করেছেন")}:</strong> {expenditure?.created_by_name || expenditure?.created_by || "N/A"}</p>
          </div>
          <div className="text-right">
            <p><strong>{t("Expenditure Type", "খরচের ধরন")}:</strong> {expenditure?.type === "Others" ? (expenditure?.other_type || "Others") : expenditure?.type || "N/A"}</p>
            <p><strong>{t("Description", "বিবরণ")}:</strong> {expenditure?.description || "N/A"}</p>
          </div>
        </div>

        <table className="w-full border border-black mb-3 text-xs">
          <thead className="bg-gray-100">
            <tr>
              <th className="border border-black p-2 text-left">{t("Item", "আইটেম")}</th>
              <th className="border border-black p-2 text-right">{t("Quantity", "পরিমাণ")}</th>
              <th className="border border-black p-2 text-right">{t("Unit Price", "একক মূল্য")}</th>
              <th className="border border-black p-2 text-right">{t("Amount", "পরিমাণ")}</th>
            </tr>
          </thead>
          <tbody>
            {(expenditure?.items || []).length > 0 ? (
              expenditure.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="border border-black p-2">{item?.item_name || "N/A"}</td>
                  <td className="border border-black p-2 text-right">{Number(item?.quantity || 0).toLocaleString(isBanglaMode ? "bn-BD" : "en-GB")}</td>
                  <td className="border border-black p-2 text-right">{Number(item?.unit_price || 0).toLocaleString(isBanglaMode ? "bn-BD" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="border border-black p-2 text-right">{Number(item?.total_price || 0).toLocaleString(isBanglaMode ? "bn-BD" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="border border-black p-2 text-center">No items</td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="flex justify-end w-full mt-3">
          <table className="w-1/2 border border-black text-xs">
            <tbody>
              <tr>
                <td className="border border-black p-2 font-semibold">{t("Total Item Cost", "মোট আইটেম খরচ")}:</td>
                <td className="border border-black p-2 text-right">{totalItemCost.toLocaleString(isBanglaMode ? "bn-BD" : "en-GB")}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-semibold">{t("Other Cost", "অন্যান্য খরচ")}:</td>
                <td className="border border-black p-2 text-right">{otherCost.toLocaleString(isBanglaMode ? "bn-BD" : "en-GB")}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-semibold">{t("Transportation Cost", "পরিবহন খরচ")}:</td>
                <td className="border border-black p-2 text-right">{transportationCost.toLocaleString(isBanglaMode ? "bn-BD" : "en-GB")}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold">{t("Total Amount", "মোট পরিমাণ")}:</td>
                <td className="border border-black p-2 text-right font-bold">{totalAmount.toLocaleString(isBanglaMode ? "bn-BD" : "en-GB")}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex justify-between mt-auto pb-[5px] text-xs">
          <div><p>__________________</p><p>{t("Preparer Signature", "প্রস্তুতকারীর স্বাক্ষর")}</p></div>
          <div className="text-center"><p>__________________</p><p>{t("Manager Signature", "ম্যানেজার স্বাক্ষর")}</p></div>
          <div className="text-right"><p>__________________</p><p>{t("Owner Signature", "মালিকের স্বাক্ষর")}</p></div>
        </div>
      </div>

      <div className="flex justify-between mb-6 gap-4 flex-wrap pt-6 print:hidden">
        <button onClick={handleDownloadPDF} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
          {t("⬇️ Download PDF", "⬇️ পিডিএফ ডাউনলোড করুন")}
        </button>
        <button onClick={handlePrint} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
          {t("🖨️ Print", "🖨️ প্রিন্ট করুন")}
        </button>
      </div>

      <style jsx global>{`
        @media print {
          body * { visibility: hidden; }
          .print-container, .print-container * { visibility: visible; }
          .print-container { position: absolute; left: 0; top: 0; width: 100%; min-height: 100vh; display: flex; flex-direction: column; }
          button { display: none !important; }
          .print-container table,
          .print-container th,
          .print-container td {
            border: 1px solid black !important;
            border-collapse: collapse !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ExpenditureReportViewPage;
