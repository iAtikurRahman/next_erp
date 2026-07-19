"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { toWords } from "number-to-words";
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const PAGE_SIZE = 10;

/**
 * Convert English numbers to Bengali numbers
 * @param {string|number} text - Text containing English numbers
 * @returns {string} - Text with Bengali numbers
 */
const convertToBengaliNumbers = (text) => {
  const englishToBengali = {
    0: "০",
    1: "১",
    2: "২",
    3: "৩",
    4: "৪",
    5: "৫",
    6: "৬",
    7: "৭",
    8: "৮",
    9: "৯",
  };
  return String(text).replace(
    /[0-9]/g,
    (digit) => englishToBengali[digit] || digit
  );
};

/**
 * Translate payment methods to Bengali
 * @param {string} paymentMethod - English payment method
 * @returns {string} - Bengali payment method
 */
const translatePaymentMethod = (paymentMethod) => {
  const translations = {
    // Basic payment methods
    cash: "নগদ",
    bank: "ব্যাংক",
    card: "কার্ড",
    "credit card": "ক্রেডিট কার্ড",
    "debit card": "ডেবিট কার্ড",
    check: "চেক",
    cheque: "চেক",
    online: "অনলাইন",
    transfer: "ট্রান্সফার",
    "wire transfer": "ওয়্যার ট্রান্সফার",
    "bank transfer": "ব্যাংক ট্রান্সফার",

    // Mobile banking
    "mobile banking": "মোবাইল ব্যাংকিং",
    bkash: "বিকাশ",
    nagad: "নগদ",
    rocket: "রকেট",
    upay: "উপায়",
    "sure cash": "নিশ্চিত নগদ",
    mcash: "এমক্যাশ",
    tap: "ট্যাপ",

    // Digital payments
    paypal: "পেপাল",
    stripe: "স্ট্রাইপ",
    visa: "ভিসা",
    mastercard: "মাস্টারকার্ড",
    "american express": "আমেরিকান এক্সপ্রেস",

    // Other methods
    installment: "কিস্তি",
    emi: "ইএমআই",
    deposit: "জমা",
    advance: "অগ্রিম",
    credit: "ঋণ",
    loan: "ঋণ",
  };
  return (
    translations[paymentMethod?.toLowerCase()?.trim()] || paymentMethod || ""
  );
};

/**
 * Translate income sources to Bengali
 * @param {string} source - English income source
 * @returns {string} - Bengali income source
 */
const translateIncomeSource = (source) => {
  const translations = {
    // Common income sources
    sales: "বিক্রয়",
    sale: "বিক্রয়",
    service: "সেবা",
    services: "সেবা",
    rent: "ভাড়া",
    rental: "ভাড়া",
    interest: "সুদ",
    commission: "কমিশন",
    consultation: "পরামর্শ",
    consulting: "পরামর্শ",
    other: "অন্যান্য",
    others: "অন্যান্য",
    bonus: "বোনাস",
    gift: "উপহার",
    loan: "ঋণ",
    investment: "বিনিয়োগ",
    profit: "লাভ",
    dividend: "লভ্যাংশ",
    royalty: "রয়ালটি",
    license: "লাইসেন্স",
    franchise: "ফ্র্যাঞ্চাইজি",
    subscription: "সাবস্ক্রিপশন",
    membership: "সদস্যতা",
    donation: "দান",
    grant: "অনুদান",
    subsidy: "ভর্তুকি",
    refund: "ফেরত",
    cashback: "ক্যাশব্যাক",
    reward: "পুরস্কার",
    prize: "পুরস্কার",
    lottery: "লটারি",
    insurance: "বীমা",
    pension: "পেনশন",
    salary: "বেতন",
    wage: "মজুরি",
    wages: "মজুরি",
    overtime: "অতিরিক্ত সময়",
    allowance: "ভাতা",
    tips: "টিপস",
    freelance: "ফ্রিল্যান্স",
    contract: "চুক্তি",
    project: "প্রকল্প",
    maintenance: "রক্ষণাবেক্ষণ",
    repair: "মেরামত",
    training: "প্রশিক্ষণ",
    course: "কোর্স",
    tuition: "টিউশন",
    teaching: "শিক্ষকতা",
    coaching: "কোচিং",
    tutoring: "শিক্ষা",
    workshop: "কর্মশালা",
    seminar: "সেমিনার",
  };
  return translations[source?.toLowerCase()?.trim()] || source || "";
};

const OtherIncomeReport = () => {
  const [records, setRecords] = useState([]);
  const [filters, setFilters] = useState({
    income_source: "",
    consumer_name: "",
    payment_method: "",
    startDate: "",
    endDate: "",
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("report_other_income_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("report_other_income_report_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "other_income_report");
  const [isClient, setIsClient] = useState(false);
  const [token, setToken] = useState("");

  useEffect(() => {
    setIsClient(true);
    if (typeof window !== "undefined") {
      const savedBarMode = localStorage.getItem("isBarMode") === "true";
      const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
      setIsBarMode(savedBarMode);
      setIsBanglaMode(savedBanglaMode);
      setToken(localStorage.getItem("token") || "");
    }
  }, []);

  const formatDateConsistently = (date = new Date()) => {
    if (!isClient) return "";
    try {
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
    } catch {
      return "";
    }
  };
  const formatDateForDisplay = (dateString) => {
    if (!dateString || !isClient) return "N/A";
    try {
      const date = new Date(dateString);
      return formatDateConsistently(date);
    } catch {
      return "Invalid Date";
    }
  };

  const fetchRecords = async (page, fetchAll = false) => {
    setLoading(true);
    try {
      const params = {
        page: fetchAll ? 1 : page,
        startDate: filters.startDate,
        endDate: filters.endDate,
        income_source: filters.income_source,
        consumer_name: filters.consumer_name,
        payment_method: filters.payment_method,
      };
      const res = await axios.get("/api/auth/report/other_income_report", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data && Array.isArray(res.data.data)) {
        if (fetchAll) {
          // setAllRecords(res.data.data); // Removed unused variable
        } else {
          setRecords(res.data.data);
          setTotalPages(Math.ceil((res.data.total || 0) / PAGE_SIZE));
        }
      }
    } catch {
      console.error("Error fetching other income records:");
      setFeedbackMessage("Failed to fetch other income records");
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    try {
      const params = new URLSearchParams({
        startDate: filters.startDate || "2020-01-01",
        endDate: filters.endDate || new Date().toISOString().split("T")[0],
      });
      const res = await axios.get(
        "/api/auth/report/other_income_report/summary?" + params.toString(),
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.data && res.data.success) {
        // setSummary(res.data); // Removed unused variable
      }
    } catch {
      // setSummary({ total_amount: 0 }); // Removed unused variable
    }
  };

  useEffect(() => {
    fetchRecords(currentPage, false);
    fetchRecords(1, true);
    fetchSummary();
    // eslint-disable-next-line
  }, [currentPage, filters]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    setCurrentPage(1);
  };
  const clearFilters = () => {
    setFilters({
      income_source: "",
      consumer_name: "",
      payment_method: "",
      startDate: "",
      endDate: "",
    });
    setCurrentPage(1);
  };
  const handlePageChange = (page) => {
    sessionStorage.setItem("report_other_income_report_page", page);
    setCurrentPage(page);
    fetchRecords(page);
  };
  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    if (typeof window !== "undefined")
      localStorage.setItem("isBarMode", newBarMode);
  };
  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    if (typeof window !== "undefined")
      localStorage.setItem("isBanglaMode", newLanguageMode);
  };
  const handleRowClick = (record) => {
    setSelectedRecord(record);
    setIsModalOpen(true);
  };

  // PDF Export (hatchery style for other income)
  const handleDownloadPDF = async () => {
    if (!isClient) return;
    try {
      setIsModalOpen(false);
      await new Promise((resolve) => setTimeout(resolve, 100));

      const reportTitle = isBanglaMode
        ? "অন্যান্য আয় প্রতিবেদন"
        : "Other Income Report";

      // Fetch fresh company header data for PDF
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      // সব ডেটা ফেচ করো
      const params = {
        page: 1,
        limit: 100000,
        startDate: filters.startDate,
        endDate: filters.endDate,
        income_source: filters.income_source,
        consumer_name: filters.consumer_name,
        payment_method: filters.payment_method,
      };
      const res = await axios.get("/api/auth/report/other_income_report/all", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      const allData =
        res.data && Array.isArray(res.data.data) ? res.data.data : [];
      if (!allData || allData.length === 0) {
        setFeedbackMessage("No data available for PDF generation");
        return;
      }
      const html2pdf = (await import("html2pdf.js")).default;
      const currentDate = new Date();
      const formattedDate = formatDateConsistently(currentDate);
      const formattedTime = currentDate.toLocaleTimeString();
      const total = allData.reduce(
        (sum, r) => sum + parseFloat(r.amount || 0),
        0
      );
      const amountInWords = toWords(total).replace(/,/g, "");
      const tableRows = allData
        .map(
          (r, idx) => `
        <tr style="${idx % 2 === 0 ? "background-color: #fafafa;" : ""}">
          <td style="padding: 4px; border: 1px solid #ddd; text-align: center;">${
            isBanglaMode
              ? convertToBengaliNumbers(formatDateForDisplay(r.income_date))
              : formatDateForDisplay(r.income_date)
          }</td>
          <td style="padding: 4px; border: 1px solid #ddd; text-align: center;">${
            isBanglaMode
              ? translateIncomeSource(r.income_source)
              : r.income_source || ""
          }</td>
          <td style="padding: 4px; border: 1px solid #ddd; text-align: center;">${
            r.consumer_name || ""
          }</td>
          <td style="padding: 4px; border: 1px solid #ddd; text-align: center;">${
            isBanglaMode
              ? translatePaymentMethod(r.payment_method)
              : r.payment_method || ""
          }</td>
          <td style="padding: 4px; border: 1px solid #ddd; text-align: right; font-weight: bold;">৳${
            isBanglaMode
              ? convertToBengaliNumbers(
                  parseFloat(r.amount || 0).toLocaleString()
                )
              : parseFloat(r.amount || 0).toLocaleString()
          }</td>
        </tr>
      `
        )
        .join("");
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.boxSizing = "border-box";
      pdfElement.innerHTML = `
        ${companyHeaderHTML}
        <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd;">${
                isBanglaMode ? "তারিখ" : "Date"
              }</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd;">${
                isBanglaMode ? "উৎস" : "Income Source"
              }</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd;">${
                isBanglaMode ? "ভোক্তা" : "Consumer Name"
              }</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd;">${
                isBanglaMode ? "পেমেন্ট পদ্ধতি" : "Payment Type"
              }</th>
              <th style="padding: 4px; text-align: right; border: 1px solid #ddd;">${
                isBanglaMode ? "পরিমাণ" : "Amount"
              }</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
          <tfoot>
            <tr style="background-color: #f5f5f5; font-weight: bold;">
              <td colspan="4" style="text-align: right; padding: 4px; border: 1px solid #ddd;">${
                isBanglaMode ? "মোট" : "Total"
              }</td>
              <td style="padding: 4px; text-align: right; border: 1px solid #ddd;">৳${
                isBanglaMode
                  ? convertToBengaliNumbers(total.toLocaleString())
                  : total.toLocaleString()
              }</td>
            </tr>
          </tfoot>
        </table>
        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div>
            <p style="margin: 0; font-weight: bold;">${
              isBanglaMode ? "মোট রেকর্ড:" : "Total Records:"
            } ${
        isBanglaMode ? convertToBengaliNumbers(allData.length) : allData.length
      }</p>
          </div>
          <div>
            <p style="margin: 0;">${
              isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"
            } ${
        isBanglaMode ? convertToBengaliNumbers(formattedDate) : formattedDate
      }</p>
          </div>
        </div>
        <div style="margin-top: 40px; font-size: 10px;">
          <p style="font-weight: bold; margin-bottom: 20px;">${
            isBanglaMode ? "পরিমাণ শব্দে:" : "Amount in Words:"
          } <span style="font-weight: normal;">${amountInWords} ${
        isBanglaMode ? "মাত্র" : "taka only"
      }</span></p>
          <div style="display: flex; justify-content: space-between; margin-top: 50px;">
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"
            }</p></div>
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "ম্যানেজার স্বাক্ষর" : "Manager Signature"
            }</p></div>
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"
            }</p></div>
          </div>
        </div>
      `;
      document.body.appendChild(pdfElement);
      const opt = {
        margin: [0.5, 0.2, 0.5, 0.2],
        filename: `other-income-report-${currentDate.getFullYear()}-${String(
          currentDate.getMonth() + 1
        ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
          2,
          "0"
        )}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          letterRendering: true,
          logging: false,
        },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      };
      const pdfBlob = await html2pdf().set(opt).from(pdfElement).output("blob");
      document.body.removeChild(pdfElement);
      const pdfUrl = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(pdfUrl, "_blank");
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.focus();
          printWindow.print();
          setTimeout(() => URL.revokeObjectURL(pdfUrl), 5000);
        };
      } else {
        const downloadLink = document.createElement("a");
        downloadLink.href = pdfUrl;
        downloadLink.download = opt.filename;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
        URL.revokeObjectURL(pdfUrl);
      }
      setFeedbackMessage("PDF generated successfully!");
    } catch {
      setFeedbackMessage("Failed to generate PDF. Please try again.");
    }
  };

  const handleDownloadXLSX = () => {
    try {
      if (!records || records.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      const rows = records.map((record, index) => ({
        SL: index + 1,
        Date: formatDateForDisplay(record.income_date),
        "Income Source":
          isBanglaMode
            ? translateIncomeSource(record.income_source || "")
            : record.income_source || "N/A",
        "Consumer Name": record.consumer_name || "N/A",
        "Payment Type":
          isBanglaMode
            ? translatePaymentMethod(record.payment_method?.toLowerCase() || "")
            : record.payment_method || "N/A",
        Amount: Number(record.amount || 0),
      }));

      rows.push({
        SL: "",
        Date: "",
        "Income Source": "",
        "Consumer Name": "",
        "Payment Type": "TOTAL",
        Amount: records.reduce((sum, r) => sum + Number(r.amount || 0), 0),
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Other Income Report");

      const currentDate = new Date();
      const filename = `other-income-report-${currentDate.getFullYear()}-${String(
        currentDate.getMonth() + 1
      ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
        2,
        "0"
      )}.xlsx`;

      XLSX.writeFile(workbook, filename);
      setFeedbackMessage(
        isBanglaMode ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে" : "XLSX exported successfully"
      );
    } catch (error) {
      console.error("XLSX export error:", error);
      setFeedbackMessage(
        isBanglaMode ? "XLSX এক্সপোর্ট ব্যর্থ হয়েছে" : "Failed to export XLSX"
      );
    }
  };

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "অন্যান্য আয় প্রতিবেদন" : "Other Income Report"}
        </h1>
        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filters & Export Buttons */}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="text"
            name="income_source"
            placeholder={isBanglaMode ? "আয়ের উৎস" : "Income Source"}
            value={filters.income_source}
            onChange={(e) => setFilters((p) => ({ ...p, income_source: e.target.value }))}
            className="border border-gray-300 rounded p-2 flex-grow min-w-[140px]"
          />
          <input
            type="text"
            name="consumer_name"
            placeholder={isBanglaMode ? "ভোক্তার নাম" : "Consumer Name"}
            value={filters.consumer_name}
            onChange={(e) => setFilters((p) => ({ ...p, consumer_name: e.target.value }))}
            className="border border-gray-300 rounded p-2 flex-grow min-w-[140px]"
          />
          <input
            type="text"
            name="payment_method"
            placeholder={isBanglaMode ? "পেমেন্ট পদ্ধতি" : "Payment Method"}
            value={filters.payment_method}
            onChange={(e) => setFilters((p) => ({ ...p, payment_method: e.target.value }))}
            className="border border-gray-300 rounded p-2 flex-grow min-w-[140px]"
          />
          <input
            type="date"
            name="startDate"
            value={filters.startDate}
            onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
            className="border border-gray-300 rounded p-2"
          />
          <input
            type="date"
            name="endDate"
            value={filters.endDate}
            onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
            className="border border-gray-300 rounded p-2"
          />
          <button
            onClick={handleDownloadPDF}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors"
          >
            PDF
          </button>
          <button
            onClick={handleDownloadXLSX}
            className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition-colors"
          >
            XLSX
          </button>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "তারিখ" : "Date"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "আয়ের উৎস" : "Income Source"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ভোক্তার নাম" : "Consumer Name"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "পেমেন্ট পদ্ধতি" : "Payment Method"}</th>
                  <th className="py-2 px-3 text-right">{isBanglaMode ? "পরিমাণ" : "Amount"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ব্যাংক" : "Bank"}</th>
                  <th className="py-2 px-3 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-gray-400">
                      {isBanglaMode ? "কোনো ডেটা পাওয়া যায়নি" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  records.map((record, index) => (
                    <tr key={record._id || index} className="border-t hover:bg-gray-100 transition-colors">
                      <td className="py-2 px-3">{isBanglaMode ? String(index + 1).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]) : index + 1}</td>
                      <td className="py-2 px-3">{formatDateForDisplay(record.income_date)}</td>
                      <td className="py-2 px-3">{record.income_source || "N/A"}</td>
                      <td className="py-2 px-3">{record.consumer_name || "N/A"}</td>
                      <td className="py-2 px-3">{record.payment_method || "N/A"}</td>
                      <td className="py-2 px-3 text-right">{parseFloat(record.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                      <td className="py-2 px-3">{record.bank_name || "-"}</td>
                      <td className="py-2 px-3 text-center">
                        <button
                          onClick={() => handleRowClick(record)}
                          title="View"
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="mt-4 mb-2 flex justify-between items-center">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পেছনে" : "Previous"}
              </button>
              <div className="flex items-center gap-2">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                  .reduce((acc, p, i, arr) => {
                    if (i > 0 && arr[i - 1] !== p - 1) acc.push("...");
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((item, i) =>
                    item === "..." ? (
                      <span key={`ellipsis-${i}`} className="px-2 text-gray-400">...</span>
                    ) : (
                      <button
                        key={item}
                        onClick={() => handlePageChange(item)}
                        className={`px-3 py-1 rounded font-medium ${
                          currentPage === item
                            ? "bg-blue-600 text-white"
                            : "bg-gray-200 hover:bg-gray-300 text-gray-700"
                        }`}
                      >
                        {isBanglaMode ? String(item).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]) : item}
                      </button>
                    )
                  )}
              </div>
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পরবর্তী" : "Next"}
              </button>
            </div>
          </div>
        )}
      </div>
      {/* View Modal */}
      {isModalOpen && selectedRecord && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "আয় বিস্তারিত" : "Income Details"}
            </h2>
            <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <strong>{isBanglaMode ? "তারিখ:" : "Date:"}</strong>{" "}
                {isBanglaMode ? convertToBengaliNumbers(formatDateForDisplay(selectedRecord.income_date)) : formatDateForDisplay(selectedRecord.income_date)}
              </div>
              <div>
                <strong>{isBanglaMode ? "উৎস:" : "Income Source:"}</strong>{" "}
                {selectedRecord.income_source || "N/A"}
              </div>
              <div>
                <strong>{isBanglaMode ? "ভোক্তা:" : "Consumer Name:"}</strong>{" "}
                {selectedRecord.consumer_name || "N/A"}
              </div>
              <div>
                <strong>
                  {isBanglaMode ? "পেমেন্ট পদ্ধতি:" : "Payment Type:"}
                </strong>{" "}
                {isBanglaMode ? translatePaymentMethod(selectedRecord.payment_method?.toLowerCase() || "n/a") : (selectedRecord.payment_method || "N/A")}
              </div>
              <div>
                <strong>{isBanglaMode ? "পরিমাণ:" : "Amount:"}</strong> ৳
                {isBanglaMode ? convertToBengaliNumbers(parseFloat(selectedRecord.amount || 0).toLocaleString()) : parseFloat(selectedRecord.amount || 0).toLocaleString()}
              </div>
              <div>
                <strong>{isBanglaMode ? "ব্যাংক:" : "Bank:"}</strong>{" "}
                {selectedRecord.bank_name || "-"}
              </div>
              <div className="sm:col-span-2">
                <strong>{isBanglaMode ? "বিবরণ:" : "Remarks:"}</strong>{" "}
                {selectedRecord.remarks || ""}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default OtherIncomeReport;
