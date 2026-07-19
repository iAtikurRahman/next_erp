"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import axios from "axios";
import html2pdf from "html2pdf.js";
import { toWords } from "number-to-words";
import CompanyHeader from "../../../../../_components/CompanyHeader";
import { useModulePermissions } from "../../../../../_components/PermissionsContext";

const PaymentReportViewPage = () => {
  const { payment_id } = useParams();
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [token, setToken] = useState(null);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "payment_report");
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
    if (!payment_id || !token) return;

    const fetchPayment = async () => {
      try {
        const res = await axios.get(`/api/auth/account/payment?id=${payment_id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const paymentData = res.data?.payments?.[0];
        if (!paymentData) {
          setError("Payment not found");
          setLoading(false);
          return;
        }

        setPayment(paymentData);
        setLoading(false);
      } catch (err) {
        setError("Failed to fetch payment details");
        setLoading(false);
      }
    };

    fetchPayment();
  }, [payment_id, token]);

  useEffect(() => {
    if (!loading && payment && !hasAutoPrintedRef.current) {
      hasAutoPrintedRef.current = true;
      setTimeout(() => {
        window.print();
      }, 300);
    }
  }, [loading, payment]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    if (!componentRef.current || !payment) return;

    const opt = {
      margin: 0.3,
      filename: `payment-details-${payment?.transaction_id || payment?.id || "record"}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
    };

    html2pdf().set(opt).from(componentRef.current).save();
  };

  if (loading) return <div className="text-center py-10 text-lg">{t("Loading...", "লোড হচ্ছে...")}</div>;
  if (error) return <div className="text-center py-10 text-red-600">{error}</div>;

  const paymentAmount = Number(payment?.payment_amount || 0);

  const toBanglaWords = (n) => {
    if (n === 0) return 'শূন্য';
    const ones = ['', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়়', 'সাত', 'আট', 'নয়়',
      'দশ', 'এগারো', 'বারো', 'তেরো', 'চোদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ'];
    const tens = ['', '', 'বিশ', 'ত্রিশ', 'চল্লিশ', 'পঞ্চাশ', 'ষাট', 'সত্তর', 'আশি', 'নব্বই'];
    const inWords = (num) => {
      if (num === 0) return '';
      if (num < 20) return ones[num];
      if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 !== 0 ? ' ' + ones[num % 10] : '');
      if (num < 1000) return ones[Math.floor(num / 100)] + ' শত' + (num % 100 !== 0 ? ' ' + inWords(num % 100) : '');
      if (num < 100000) return inWords(Math.floor(num / 1000)) + ' হাজার' + (num % 1000 !== 0 ? ' ' + inWords(num % 1000) : '');
      if (num < 10000000) return inWords(Math.floor(num / 100000)) + ' লক্ষ' + (num % 100000 !== 0 ? ' ' + inWords(num % 100000) : '');
      return inWords(Math.floor(num / 10000000)) + ' কোটি' + (num % 10000000 !== 0 ? ' ' + inWords(num % 10000000) : '');
    };
    return inWords(n);
  };

  const convertToBengaliDigits = (val) => {
    if (val === null || val === undefined) return "N/A";
    const bengali = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
    return String(val).replace(/\d/g, (d) => bengali[parseInt(d)]);
  };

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

        <CompanyHeader title={t("Payment details", "পেমেন্ট বিবরণ")} />

        <div className="grid grid-cols-2 gap-8 text-xs mb-4">
          <div>
            <p><strong>{t("Date", "তারিখ")}:</strong> {formatDate(payment?.payment_date)}</p>
            <p><strong>{t("Organization Name", "প্রতিষ্ঠানের নাম")}:</strong> {payment?.organization_name || "N/A"}</p>
            <p><strong>{t("Owner Name", "মালিকের নাম")}:</strong> {payment?.owner_name || "N/A"}</p>
          </div>
          <div className="text-right">
            <p><strong>{t("Description", "বিবরণ")}:</strong> {payment?.description || "N/A"}</p>
            <p><strong>{t("Generated By", "তৈরি করেছেন")}:</strong> {payment?.created_by_name || payment?.created_by || "N/A"}</p>
          </div>
        </div>

        <table className="w-full border border-black text-xs mb-4">
          <thead className="bg-gray-100">
            <tr>
              <th className="border border-black p-2 text-left">{t("Transaction ID", "ট্রানজেকশন আইডি")}</th>
              <th className="border border-black p-2 text-left">{t("Transaction Type", "ট্রানজেকশনের ধরন")}</th>
              <th className="border border-black p-2 text-left">{t("Payment Type", "পেমেন্ট ধরন")}</th>
              <th className="border border-black p-2 text-left">{t("Bank", "ব্যাংক")}</th>
              <th className="border border-black p-2 text-right">{t("Amount", "পরিমাণ")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black p-2">{isBanglaMode ? convertToBengaliDigits(payment?.transaction_id) : (payment?.transaction_id || "N/A")}</td>
              <td className="border border-black p-2">{payment?.transaction_type || "N/A"}</td>
              <td className="border border-black p-2">{payment?.payment_type || "N/A"}</td>
              <td className="border border-black p-2">{payment?.account_name || "N/A"}</td>
              <td className="border border-black p-2 text-right">{isBanglaMode ? convertToBengaliDigits(paymentAmount.toLocaleString()) : paymentAmount.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>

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

export default PaymentReportViewPage;
