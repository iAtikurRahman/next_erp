"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { getLocalStorage } from "../../../_utils/localStorage";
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

const HatcheryReport = () => {
  const [records, setRecords] = useState([]);
  const [filters, setFilters] = useState({
    type: "",
    customerSupplier: "",
    startDate: "",
    endDate: "",
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("report_hatchery_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("report_hatchery_report_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "hatchery_report");
  const [isClient, setIsClient] = useState(false);
  const [itemName, setItemName] = useState("");
  const [allItemNames, setAllItemNames] = useState([]);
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

  const fetchRecords = async (page) => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: PAGE_SIZE,
        startDate: filters.startDate,
        endDate: filters.endDate,
      };
      const res = await axios.get("/api/auth/report/hatchery_report/all", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data && Array.isArray(res.data.data)) {
        setRecords(res.data.data);
        setTotalPages(Math.ceil((res.data.total || 0) / PAGE_SIZE));
        const names = Array.from(
          new Set(res.data.data.map((i) => i.product_name))
        ).filter(Boolean);
        setAllItemNames(names);
      }
    } catch {
      setFeedbackMessage("Failed to fetch hatchery records");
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
        "/api/auth/report/hatchery_report/summary?" + params.toString(),
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.data && res.data.success) {
        // setSummary(res.data); // This line was removed as per the edit hint
      }
    } catch {
      // setSummary(null); // This line was removed as per the edit hint
    }
  };

  useEffect(() => {
    fetchRecords(currentPage);
    fetchSummary();
    // eslint-disable-next-line
  }, [currentPage, filters]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    setCurrentPage(1);
  };
  const clearFilters = () => {
    setFilters({ type: "", customerSupplier: "", startDate: "", endDate: "" });
    setCurrentPage(1);
  };
  const handlePageChange = (page) => {
    sessionStorage.setItem("report_hatchery_report_page", page);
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
  // const handleRowClick = (record) => { // This function was removed as per the edit hint
  //   setSelectedRecord(record);
  //   setIsModalOpen(true);
  // };

  // PDF Export (simplified for hatchery)
  const handleDownloadPDF = async () => {
    if (!isClient) return;
    try {
      const reportTitle = isBanglaMode ? "হ্যাচারি রিপোর্ট" : "Hatchery Report";

      // Fetch fresh company header data for PDF
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      // Always fetch all data from the database, ignoring filters
      const res = await axios.get("/api/auth/report/hatchery_report/all", {
        params: { page: 1, limit: 100000 }, // fetch all records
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

      // Calculate proper totals
      const totalIncome = allData
        .filter((r) => r.type === "income")
        .reduce((sum, r) => sum + parseFloat(r.total_price || 0), 0);

      const totalExpenditure = allData
        .filter((r) => r.type === "expenditure")
        .reduce((sum, r) => sum + parseFloat(r.total_price || 0), 0);

      const netTotal = totalIncome - totalExpenditure;

      // Build table rows with type indication
      const tableRows = allData
        .map(
          (r, idx) => `
        <tr style="${
          idx % 2 === 0
            ? "background-color: #fafafa;"
            : "background-color: #ffffff;"
        }">
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${formatDateForDisplay(
            r.date
          )}</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px; font-weight: bold; color: ${
            r.type === "income" ? "#059669" : "#dc2626"
          } !important;">
            ${
              r.type === "income"
                ? isBanglaMode
                  ? "আয়"
                  : "Income"
                : isBanglaMode
                ? "ব্যয়"
                : "Expenditure"
            }
          </td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            r.buyer_seller || ""
          }</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            r.product_name || ""
          }</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            isBanglaMode ? convertToBengaliNumbers(r.quantity) : r.quantity
          }</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            isBanglaMode
              ? convertToBengaliNumbers(
                  parseFloat(r.unit_price || 0).toLocaleString()
                )
              : parseFloat(r.unit_price || 0).toLocaleString()
          }</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px; font-weight: bold; color: ${
            r.type === "income" ? "#059669" : "#dc2626"
          } !important;">
            ${r.type === "income" ? "+" : "-"}${
            isBanglaMode
              ? convertToBengaliNumbers(
                  parseFloat(r.total_price || 0).toLocaleString()
                )
              : parseFloat(r.total_price || 0).toLocaleString()
          }
          </td>
        </tr>
      `
        )
        .join("");

      // PDF HTML
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.boxSizing = "border-box";
      pdfElement.innerHTML = `
        <style>
          @media print {
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            thead { display: table-header-group; }
            tfoot { display: table-footer-group; }
          }
        </style>
        ${companyHeaderHTML}
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "তারিখ" : "Date"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "ধরন" : "Type"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "ক্রেতা/বিক্রেতা" : "Buyer/Seller"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "পণ্যের নাম" : "Product Name"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "পরিমাণ" : "Quantity"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "একক মূল্য" : "Unit Price"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "মোট মূল্য" : "Total Price"
              }</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
          <tfoot>
            <tr style="background-color: #d1fae5; font-weight: bold;">
              <td colspan="6" style="padding: 12px 4px; border: 1px solid #ddd; text-align: right; color: #059669; height: 50px;">${
                isBanglaMode ? "মোট আয়" : "Total Income"
              }</td>
              <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: right; color: #059669; height: 50px;">+${
                isBanglaMode
                  ? convertToBengaliNumbers(totalIncome.toLocaleString())
                  : totalIncome.toLocaleString()
              }</td>
            </tr>
            <tr style="background-color: #fee2e2; font-weight: bold;">
              <td colspan="6" style="padding: 12px 4px; border: 1px solid #ddd; text-align: right; color: #dc2626; height: 50px;">${
                isBanglaMode ? "মোট ব্যয়" : "Total Expenditure"
              }</td>
              <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: right; color: #dc2626; height: 50px;">-${
                isBanglaMode
                  ? convertToBengaliNumbers(totalExpenditure.toLocaleString())
                  : totalExpenditure.toLocaleString()
              }</td>
            </tr>
            <tr style="background-color: ${
              netTotal >= 0 ? "#dbeafe" : "#fed7aa"
            }; font-weight: bold;">
              <td colspan="6" style="padding: 12px 4px; border: 1px solid #ddd; text-align: right; color: ${
                netTotal >= 0 ? "#1d4ed8" : "#ea580c"
              }; height: 50px;">${
        isBanglaMode ? "নেট ব্যালেন্স" : "Net Balance"
      }</td>
              <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: right; color: ${
                netTotal >= 0 ? "#1d4ed8" : "#ea580c"
              }; height: 50px;">${netTotal >= 0 ? "+" : ""}${
        isBanglaMode
          ? convertToBengaliNumbers(netTotal.toLocaleString())
          : netTotal.toLocaleString()
      }</td>
            </tr>
          </tfoot>
        </table>
        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div>
            <p style="margin: 0; font-weight: bold;">${
              isBanglaMode ? "মোট রেকর্ড" : "Total Records"
            }: ${
        isBanglaMode ? convertToBengaliNumbers(allData.length) : allData.length
      }</p>
          </div>
          <div>
            <p style="margin: 0;">${
              isBanglaMode ? "প্রিন্ট তারিখ" : "Print Date"
            }: ${
        isBanglaMode ? convertToBengaliNumbers(formattedDate) : formattedDate
      }</p>
          </div>
        </div>
        <div style="margin-top: 40px; font-size: 10px;">
          <div style="display: flex; justify-content: space-between; margin-top: 50px;">
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"
            }</p></div>
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"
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
        filename: `hatchery-report-${currentDate.getFullYear()}-${String(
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
      const filteredRows = records
        .filter((r) => !filters.type || r.type === filters.type)
        .filter(
          (r) =>
            !filters.customerSupplier ||
            (r.buyer_seller || "")
              .toLowerCase()
              .includes(filters.customerSupplier.toLowerCase())
        )
        .filter((r) => !itemName || r.product_name === itemName);

      if (!filteredRows || filteredRows.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      const rows = filteredRows.map((row, index) => ({
        SL: index + 1,
        Date: formatDateForDisplay(row.date),
        Type:
          row.type === "income"
            ? isBanglaMode
              ? "আয়"
              : "Income"
            : isBanglaMode
            ? "ব্যয়"
            : "Expenditure",
        "Buyer/Seller": row.buyer_seller || "N/A",
        "Product Name": row.product_name || "N/A",
        Quantity: Number(row.quantity || 0),
        "Unit Price": Number(row.unit_price || 0),
        "Total Price": Number(row.total_price || 0),
      }));

      rows.push({
        SL: "",
        Date: "",
        Type: "",
        "Buyer/Seller": "",
        "Product Name": "TOTAL",
        Quantity: "",
        "Unit Price": "",
        "Total Price": rows.reduce(
          (sum, row) => sum + Number(row["Total Price"] || 0),
          0
        ),
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Hatchery Report");

      const currentDate = new Date();
      const filename = `hatchery-report-${currentDate.getFullYear()}-${String(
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
          {isBanglaMode ? "হ্যাচারি রিপোর্ট" : "Hatchery Report"}
        </h1>
        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filters & Export Buttons */}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <select
            name="type"
            value={filters.type}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2"
          >
            <option value="">{isBanglaMode ? "সব ধরন" : "All Types"}</option>
            <option value="income">{isBanglaMode ? "আয়" : "Income"}</option>
            <option value="expenditure">{isBanglaMode ? "ব্যয়" : "Expenditure"}</option>
          </select>
          <input
            type="text"
            name="customerSupplier"
            placeholder={isBanglaMode ? "ক্রেতা/সরবরাহকারী" : "Buyer/Seller"}
            value={filters.customerSupplier}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow min-w-[140px]"
          />
          <input
            type="date"
            name="startDate"
            value={filters.startDate}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2"
          />
          <input
            type="date"
            name="endDate"
            value={filters.endDate}
            onChange={handleFilterChange}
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
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ধরন" : "Type"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ক্রেতা/সরবরাহকারী" : "Buyer/Seller"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "পণ্য" : "Product"}</th>
                  <th className="py-2 px-3 text-right">{isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
                  <th className="py-2 px-3 text-right">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</th>
                  <th className="py-2 px-3 text-right">{isBanglaMode ? "মোট মূল্য" : "Total Price"}</th>
                  <th className="py-2 px-3 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-gray-400">
                      {isBanglaMode ? "কোনো ডেটা পাওয়া যায়নি" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  records.map((record, index) => (
                    <tr key={record._id || index} className="border-t hover:bg-gray-100 transition-colors">
                      <td className="py-2 px-3">{isBanglaMode ? String(index + 1).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]) : index + 1}</td>
                      <td className="py-2 px-3">{formatDateForDisplay(record.date)}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${record.type === "income" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                          {record.type === "income" ? (isBanglaMode ? "আয়" : "Income") : (isBanglaMode ? "ব্যয়" : "Expenditure")}
                        </span>
                      </td>
                      <td className="py-2 px-3">{record.buyer_seller || "N/A"}</td>
                      <td className="py-2 px-3">{record.product_name || "N/A"}</td>
                      <td className="py-2 px-3 text-right">{record.quantity || 0}</td>
                      <td className="py-2 px-3 text-right">{parseFloat(record.unit_price || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                      <td className="py-2 px-3 text-right">{parseFloat(record.total_price || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                      <td className="py-2 px-3 text-center">
                        <button
                          onClick={() => { setSelectedRecord(record); setIsModalOpen(true); }}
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
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 p-4">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50 rounded-t-lg">
              <div>
                <h2 className="text-lg font-bold text-gray-800">
                  {selectedRecord.type === "income"
                    ? (isBanglaMode ? "হ্যাচারি আয় বিবরণ" : "Hatchery Income Details")
                    : (isBanglaMode ? "হ্যাচারি ব্যয় বিবরণ" : "Hatchery Expenditure Details")}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">{formatDateForDisplay(selectedRecord.date)}</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 text-2xl leading-none p-1 rounded hover:bg-gray-200 transition"
              >
                &times;
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              {/* Type Badge */}
              <div>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                  selectedRecord.type === "income" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                }`}>
                  {selectedRecord.type === "income"
                    ? (isBanglaMode ? "✔ আয়" : "✔ Income")
                    : (isBanglaMode ? "✖ ব্যয়" : "✖ Expenditure")}
                </span>
              </div>

              {/* Info Table */}
              <div className="border border-gray-200 rounded-lg overflow-hidden text-sm">
                <table className="w-full">
                  <tbody>
                    <tr className="border-b border-gray-100">
                      <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 w-2/5 text-left">{isBanglaMode ? "তারিখ" : "Date"}</td>
                      <td className="px-4 py-2.5 text-gray-800 font-semibold text-right">{formatDateForDisplay(selectedRecord.date)}</td>
                    </tr>
                    <tr className="border-b border-gray-100">
                      <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 text-left">
                        {selectedRecord.type === "income" ? (isBanglaMode ? "ক্রেতার নাম" : "Buyer Name") : (isBanglaMode ? "সরবরাহকারীর নাম" : "Supplier Name")}
                      </td>
                      <td className="px-4 py-2.5 text-gray-800 font-semibold text-right">{selectedRecord.buyer_seller || "N/A"}</td>
                    </tr>
                    <tr className="border-b border-gray-100">
                      <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 text-left">{isBanglaMode ? "পণ্য / আইটেম" : "Product / Item"}</td>
                      <td className="px-4 py-2.5 text-gray-800 font-semibold text-right">{selectedRecord.product_name || "N/A"}</td>
                    </tr>
                    {selectedRecord.type === "income" && (
                      <>
                        <tr className="border-b border-gray-100">
                          <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 text-left">{isBanglaMode ? "পরিমাণ" : "Quantity"}</td>
                          <td className="px-4 py-2.5 text-gray-800 text-right">
                            {isBanglaMode ? convertToBengaliNumbers(selectedRecord.quantity) : selectedRecord.quantity}
                          </td>
                        </tr>
                        <tr className="border-b border-gray-100">
                          <td className="px-4 py-2.5 bg-gray-50 font-medium text-gray-600 text-left">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</td>
                          <td className="px-4 py-2.5 text-gray-800 text-right">
                            {isBanglaMode
                              ? convertToBengaliNumbers(parseFloat(selectedRecord.unit_price || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 }))
                              : parseFloat(selectedRecord.unit_price || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Total Amount Box */}
              <div className={`rounded-lg p-4 border ${
                selectedRecord.type === "income" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
              }`}>
                <div className={`text-xs font-semibold uppercase tracking-wide mb-1 ${
                  selectedRecord.type === "income" ? "text-green-600" : "text-red-600"
                }`}>
                  {isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}
                </div>
                <div className={`text-2xl font-bold ${
                  selectedRecord.type === "income" ? "text-green-700" : "text-red-700"
                }`}>
                  {selectedRecord.type === "income" ? "+" : "−"}
                  {isBanglaMode
                    ? convertToBengaliNumbers(parseFloat(selectedRecord.total_price || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 }))
                    : parseFloat(selectedRecord.total_price || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  <span className="text-sm font-normal ml-1">{isBanglaMode ? "টাকা" : "Tk"}</span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t bg-gray-50 flex justify-end rounded-b-lg">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 bg-gray-700 hover:bg-gray-800 text-white rounded text-sm transition"
              >
                {isBanglaMode ? "বন্ধ করুন" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default HatcheryReport;
