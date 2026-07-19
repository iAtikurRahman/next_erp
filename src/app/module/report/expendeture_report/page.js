"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
// Import the reusable company header utility from hatchery report
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const ExpendetureReport = () => {
  // UPDATED: Using reusable company header utility from hatchery report
  // This replaces the old custom createPrintableCompanyHeader function with 
  // the centralized utility from companyHeaderUtils.js for consistency
  
  const [expenditures, setExpenditures] = useState([]);
  const [filters, setFilters] = useState({
    type: "",
    startDate: "",
    endDate: "",
  });
  const [selectedExpenditure, setSelectedExpenditure] = useState(null);

  // States for sidebar collapse and dark mode
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("report_expendeture_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("report_expendeture_report_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "expendeture_report");

  // State to track if component is mounted (client-side)
  const [isMounted, setIsMounted] = useState(false);

  // Add ref for PDF generation
  const componentRef = useRef(null);
  const expenditureViewRef = useRef(null);

  useEffect(() => {
    // Set mounted to true and run only in the client
    setIsMounted(true);
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  // Convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (text) => {
    if (!text) return text;
    const bengaliNumbers = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
  };

  const formatReadableDate = (dateValue) => {
    if (!dateValue) return "N/A";
    try {
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(dateValue));
    } catch (error) {
      return "N/A";
    }
  };

  // PDF Download Handler with dynamic import
  const handleDownloadPDF = async () => {
    if (!componentRef.current || !isMounted) {
      console.error("componentRef is not available or component not mounted");
      return;
    }

    try {
      setFeedbackMessage("Generating PDF...");

      // Dynamic import to ensure it only runs on client-side
      const html2pdf = (await import("html2pdf.js")).default;

      // Generate dynamic company header using the reusable utility from hatchery report
      const reportTitle = isBanglaMode ? "ব্যয় রিপোর্ট" : "Expenditure Report";
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      // Create the PDF content dynamically
      const currentDate = new Date();
      const formattedDate = formatReadableDate(currentDate);
      const formattedTime = currentDate.toLocaleTimeString();

      // Update the componentRef content with fresh data
      componentRef.current.innerHTML = `
        <!-- Dynamic Company Header -->
        <div style="margin-bottom: 15px;">
          ${companyHeaderHTML}
        </div>

        <!-- Expenditure Details Table -->
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px;">
          <thead style="background-color: #f5f5f5;">
            <tr>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 8%;">${isBanglaMode ? "ক্রমিক" : "SL"}</th>
              <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 18%;">${isBanglaMode ? "খরচের ধরন" : "Expenditure Type"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 10%;">${isBanglaMode ? "তারিখ" : "Date"}</th>
              <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 13%;">${isBanglaMode ? "মোট আইটেম খরচ" : "Total Item Cost"}</th>
              <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 13%;">${isBanglaMode ? "অন্যান্য খরচ" : "Other Cost"}</th>
              <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 13%;">${isBanglaMode ? "পরিবহন খরচ" : "Transportation Cost"}</th>
              <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 13%;">${isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 12%;">${isBanglaMode ? "পেমেন্ট ধরন" : "Payment Type"}</th>
            </tr>
          </thead>
          <tbody>
            ${filteredExpenditures.map((expenditure, index) => `
              <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">${isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd;">${expenditure.type === "Others" ? expenditure.other_type : expenditure.type}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">${formatReadableDate(expenditure.expenditure_date)}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? convertToBengaliNumbers(parseFloat(expenditure.total_item_cost || 0).toLocaleString()) : parseFloat(expenditure.total_item_cost || 0).toLocaleString()}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? convertToBengaliNumbers(parseFloat(expenditure.other_cost || 0).toLocaleString()) : parseFloat(expenditure.other_cost || 0).toLocaleString()}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? convertToBengaliNumbers(parseFloat(expenditure.transportion_cost || 0).toLocaleString()) : parseFloat(expenditure.transportion_cost || 0).toLocaleString()}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? convertToBengaliNumbers(parseFloat(expenditure.total_amount || 0).toLocaleString()) : parseFloat(expenditure.total_amount || 0).toLocaleString()}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">${expenditure.payment_type?.toLowerCase() === "cash" ? (isBanglaMode ? "নগদ" : "Cash") : expenditure.payment_type?.toLowerCase() === "bank" ? (isBanglaMode ? "ব্যাংক" : "Bank") : expenditure.payment_type}</td>
              </tr>
            `).join("")}
          </tbody>
          <tfoot>
            <tr style="background-color: #e9e9e9; font-weight: bold;">
              <td colspan="7" style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">${isBanglaMode ? "মোট" : "TOTAL"}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? convertToBengaliNumbers(filteredExpenditures.reduce((sum, exp) => sum + parseFloat(exp.total_amount || 0), 0).toLocaleString()) : filteredExpenditures.reduce((sum, exp) => sum + parseFloat(exp.total_amount || 0), 0).toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>

        <!-- Footer -->
        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div>
            <p style="margin: 0; font-weight: bold;">${isBanglaMode ? "মোট ব্যয়:" : "Total Expenditures:"} ${isBanglaMode ? convertToBengaliNumbers(filteredExpenditures.length) : filteredExpenditures.length}</p>
          </div>
          <div>
            <p style="margin: 0;">${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${formattedDate}</p>
          </div>
        </div>

        <!-- Signatures -->
        <div style="display: flex; justify-content: space-between; margin-top: 50px; font-size: 10px;">
          <div style="text-align: center;">
            <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
            <p style="margin-top: 4px;">${isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"}</p>
          </div>
          <div style="text-align: center;">
            <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
            <p style="margin-top: 4px;">${isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"}</p>
          </div>
          <div style="text-align: center;">
            <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
            <p style="margin-top: 4px;">${isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}</p>
          </div>
        </div>
      `;

      // Temporarily show the element
      componentRef.current.style.display = "block";

      const element = componentRef.current;
      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `expenditure-report-${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}.pdf`,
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

      const pdfBlob = await html2pdf().set(opt).from(element).output("blob");

      // Hide the element again after PDF generation
      componentRef.current.style.display = "none";

      // Create blob URL and open for printing
      const pdfUrl = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(pdfUrl, "_blank");

      if (printWindow) {
        printWindow.onload = function () {
          printWindow.focus();
          printWindow.print();
          setTimeout(() => URL.revokeObjectURL(pdfUrl), 5000);
        };
      } else {
        // Fallback: download the PDF if popup blocked
        const downloadLink = document.createElement("a");
        downloadLink.href = pdfUrl;
        downloadLink.download = opt.filename;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
        URL.revokeObjectURL(pdfUrl);
      }

      setFeedbackMessage("PDF generated successfully!");
    } catch (error) {
      console.error("Error generating PDF:", error);
      setFeedbackMessage("Failed to generate PDF. Please try again.");
    }
  };

  const handleDownloadXLSX = () => {
    try {
      if (!filteredExpenditures || filteredExpenditures.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      const rows = filteredExpenditures.map((expenditure, index) => ({
        SL: index + 1,
        "Expenditure Type":
          expenditure.type === "Others"
            ? expenditure.other_type || "Others"
            : expenditure.type || "N/A",
        Date: formatReadableDate(expenditure.expenditure_date),
        "Total Item Cost": Number(expenditure.total_item_cost || 0),
        "Other Cost": Number(expenditure.other_cost || 0),
        "Transportation Cost": Number(expenditure.transportion_cost || 0),
        "Total Amount": Number(expenditure.total_amount || 0),
        "Payment Type":
          expenditure.payment_type?.toLowerCase() === "cash"
            ? isBanglaMode
              ? "নগদ"
              : "Cash"
            : expenditure.payment_type?.toLowerCase() === "bank"
            ? isBanglaMode
              ? "ব্যাংক"
              : "Bank"
            : expenditure.payment_type || "N/A",
      }));

      rows.push({
        SL: "",
        "Expenditure Type": "",
        Date: "",
        "Total Item Cost": "",
        "Other Cost": "",
        "Transportation Cost": "",
        "Total Amount": filteredExpenditures.reduce(
          (sum, expenditure) => sum + Number(expenditure.total_amount || 0),
          0
        ),
        "Payment Type": "TOTAL",
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Expenditure Report");

      const currentDate = new Date();
      const filename = `expenditure-report-${currentDate.getFullYear()}-${String(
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

  // Fetch the token
  useEffect(() => {
    if (!isMounted) return;

    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data && response.data.token) {
          setToken(response.data.token);
        } else {
          throw new Error("Token not found in response");
        }
      } catch (error) {
        setFeedbackMessage(
          `Failed to retrieve authentication token: ${error.message}`
        );
      }
    };

    fetchToken();
  }, [isMounted]);

  useEffect(() => {
    if (token && currentPage && isMounted) {
      fetchExpenditures(token, currentPage);
    }
  }, [token, currentPage, isMounted]);

  const fetchExpenditures = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/report/expendeture_report", {
        params: {
          page: currentPage,
          type: filters.type,
          startDate: filters.startDate,
          endDate: filters.endDate,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setExpenditures(response.data.data);
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10) || 1);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching expenditures:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch expenditures");
    } finally {
      setLoading(false);
    }
  };

  const handleRowClick = (expenditure) => {
    const targetId = expenditure?.expenditure_id || expenditure?.id;
    if (!targetId) return;
    window.open(`/module/report/expendeture_report/view/${targetId}`, "_blank");
  };

  const buildSelectedExpenditurePrintableHTML = async () => {
    if (!selectedExpenditure) return "";

    const currentDate = new Date();
    const formattedDate = formatReadableDate(currentDate);
    const formattedTime = currentDate.toLocaleTimeString();
    const reportTitle = isBanglaMode ? "ব্যয়ের বিস্তারিত" : "Expenditure Details";
    const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

    const totalItemCost = parseFloat(selectedExpenditure?.total_item_cost || 0).toLocaleString();
    const otherCost = parseFloat(selectedExpenditure?.other_cost || 0).toLocaleString();
    const transportCost = parseFloat(selectedExpenditure?.transportion_cost || 0).toLocaleString();
    const totalAmount = parseFloat(selectedExpenditure?.total_amount || 0).toLocaleString();

    const items = Array.isArray(selectedExpenditure?.items) ? selectedExpenditure.items : [];

    return `
      <div style="width:100%; max-width:210mm; background:#fff; padding:20px; font-family: Arial, sans-serif; box-sizing:border-box;">
        ${companyHeaderHTML}

        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:10px; gap:20px;">
          <div style="width:58%;">
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "তারিখ" : "Date"}:</strong> ${formatReadableDate(selectedExpenditure?.expenditure_date)}</p>
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "পেমেন্ট ধরন" : "Payment Type"}:</strong> ${selectedExpenditure?.payment_type || "N/A"}</p>
          </div>
          <div style="width:42%; text-align:right;">
            <p style="margin:2px 0; text-align:right;"><strong>${isBanglaMode ? "খরচের ধরন" : "Expenditure Type"}:</strong> ${selectedExpenditure?.type === "Others" ? (selectedExpenditure?.other_type || "Others") : (selectedExpenditure?.type || "N/A")}</p>
            <p style="margin:2px 0; text-align:right;"><strong>${isBanglaMode ? "বিবরণ" : "Description"}:</strong> ${selectedExpenditure?.description || "N/A"}</p>
          </div>
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:11px; margin-top:14px;">
          <thead>
            <tr style="background:#f5f5f5;">
              <th style="border:1px solid #000; padding:6px;">${isBanglaMode ? "আইটেম" : "Item"}</th>
              <th style="border:1px solid #000; padding:6px;">${isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
              <th style="border:1px solid #000; padding:6px;">${isBanglaMode ? "একক মূল্য" : "Unit Price"}</th>
              <th style="border:1px solid #000; padding:6px;">${isBanglaMode ? "মোট" : "Total"}</th>
            </tr>
          </thead>
          <tbody>
            ${items.length > 0 ? items.map((item) => `
              <tr>
                <td style="border:1px solid #000; padding:6px;">${item?.item_name || "N/A"}</td>
                <td style="border:1px solid #000; padding:6px; text-align:right;">${item?.quantity || 0}</td>
                <td style="border:1px solid #000; padding:6px; text-align:right;">${item?.unit_price || 0}</td>
                <td style="border:1px solid #000; padding:6px; text-align:right;">${item?.total_price || 0}</td>
              </tr>
            `).join("") : `<tr><td colspan="4" style="border:1px solid #000; padding:8px; text-align:center;">No items</td></tr>`}
          </tbody>
        </table>

        <div style="display:flex; justify-content:flex-end; width:100%; margin-top:14px;">
          <table style="width:48%; border-collapse:collapse; font-size:11px;">
            <tbody>
              <tr>
                <td style="border:1px solid #000; padding:6px; font-weight:600;">${isBanglaMode ? "মোট আইটেম খরচ" : "Total Item Cost"}:</td>
                <td style="border:1px solid #000; padding:6px; text-align:right;">${totalItemCost}</td>
              </tr>
              <tr>
                <td style="border:1px solid #000; padding:6px; font-weight:600;">${isBanglaMode ? "অন্যান্য খরচ" : "Other Cost"}:</td>
                <td style="border:1px solid #000; padding:6px; text-align:right;">${otherCost}</td>
              </tr>
              <tr>
                <td style="border:1px solid #000; padding:6px; font-weight:600;">${isBanglaMode ? "পরিবহন খরচ" : "Transportation Cost"}:</td>
                <td style="border:1px solid #000; padding:6px; text-align:right;">${transportCost}</td>
              </tr>
              <tr>
                <td style="border:1px solid #000; padding:6px; font-weight:700;">${isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}:</td>
                <td style="border:1px solid #000; padding:6px; text-align:right; font-weight:700;">${totalAmount}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style="display:flex; justify-content:space-between; margin-top:56px; font-size:11px;">
          <div style="text-align:center;"><div style="border-top:1px solid #000; width:150px;"></div><p>${isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"}</p></div>
          <div style="text-align:center;"><div style="border-top:1px solid #000; width:150px;"></div><p>${isBanglaMode ? "ম্যানেজার স্বাক্ষর" : "Manager Signature"}</p></div>
          <div style="text-align:center;"><div style="border-top:1px solid #000; width:150px;"></div><p>${isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}</p></div>
        </div>
      </div>
    `;
  };

  const handleDownloadSelectedExpenditurePDF = async () => {
    if (!selectedExpenditure || !isMounted) return;

    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const printableHTML = await buildSelectedExpenditurePrintableHTML();

      const container = document.createElement("div");
      container.innerHTML = printableHTML;
      document.body.appendChild(container);

      const opt = {
        margin: [0.4, 0.3, 0.4, 0.3],
        filename: `expenditure-details-${selectedExpenditure?.id || "report"}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      };

      await html2pdf().set(opt).from(container).save();
      document.body.removeChild(container);
    } catch (error) {
      console.error("Error generating selected expenditure PDF:", error);
      setFeedbackMessage("Failed to generate selected expenditure PDF.");
    }
  };

  const handlePrintSelectedExpenditure = async () => {
    if (!selectedExpenditure || !isMounted) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setFeedbackMessage("Popup blocked. Please allow popups and try again.");
      return;
    }

    const printableHTML = await buildSelectedExpenditurePrintableHTML();

    printWindow.document.write(`
      <html>
        <head>
          <title>Expenditure Details</title>
        </head>
        <body>${printableHTML}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.onload = () => printWindow.print();
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prevFilters) => ({
      ...prevFilters,
      [name]: value,
    }));
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchExpenditures(token, 1);
  };

  const filteredExpenditures = expenditures.filter((expenditure) => {
    const { type, startDate, endDate } = filters;
    const expenditureDate = new Date(expenditure.expenditure_date);

    return (
      (!type ||
        expenditure.type?.toLowerCase().includes(type.toLowerCase()) ||
        (expenditure.type === "Others" &&
          expenditure.other_type
            ?.toLowerCase()
            .includes(type.toLowerCase()))) &&
      (!startDate || expenditureDate >= new Date(startDate)) &&
      (!endDate || expenditureDate <= new Date(endDate))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("report_expendeture_report_page", page);
    setCurrentPage(page);
    fetchExpenditures(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    if (isMounted) {
      localStorage.setItem("isBarMode", newBarMode);
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    if (isMounted) {
      localStorage.setItem("isBanglaMode", newLanguageMode);
    }
  };

  // Don't render until component is mounted to avoid hydration issues
  if (!isMounted) {
    return null;
  }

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
          {isBanglaMode ? "ব্যয় তালিকা" : "Expenditure Report"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <form
          onSubmit={handleFilterSubmit}
          className="flex justify-between items-center mb-6 w-11/12 max-w-7xl"
        >
          <div className="flex flex-wrap gap-2 w-full">
            <select
              name="type"
              className="border border-gray-300 rounded p-2 flex-grow"
              value={filters.type}
              onChange={handleFilterChange}
            >
              <option value="">
                {isBanglaMode ? "ধরন অনুযায়ী ফিল্টার করুন" : "Filter by Type"}
              </option>
              <option value="Maintenance">
                {isBanglaMode ? "রক্ষণাবেক্ষণ" : "Maintenance"}
              </option>
              <option value="Machinery">
                {isBanglaMode ? "যন্ত্রপাতি" : "Machinery"}
              </option>
              <option value="Utility Bills">
                {isBanglaMode ? "ইউটিলিটি বিল" : "Utility Bills"}
              </option>
              <option value="Licenses and Permits">
                {isBanglaMode ? "লাইসেন্স এবং অনুমতি" : "Licenses and Permits"}
              </option>
              <option value="Labor">{isBanglaMode ? "শ্রম" : "Labor"}</option>
              <option value="Packaging Materials">
                {isBanglaMode ? "প্যাকেজিং উপকরণ" : "Packaging Materials"}
              </option>
              <option value="Repairing">
                {isBanglaMode ? "মেরামত" : "Repairing"}
              </option>
              <option value="Taxes">{isBanglaMode ? "কর" : "Taxes"}</option>
              <option value="Electricity">
                {isBanglaMode ? "বিদ্যুৎ" : "Electricity"}
              </option>
              <option value="Gas">{isBanglaMode ? "গ্যাস" : "Gas"}</option>
              <option value="Internet">
                {isBanglaMode ? "ইন্টারনেট" : "Internet"}
              </option>
              <option value="Others">
                {isBanglaMode ? "অন্যান্য" : "Others"}
              </option>
            </select>
            <input
              type="date"
              name="startDate"
              placeholder={isBanglaMode ? "শুরুর তারিখ" : "Start Date"}
              value={filters.startDate}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2"
            />
            <input
              type="date"
              name="endDate"
              placeholder={isBanglaMode ? "শেষ তারিখ" : "End Date"}
              value={filters.endDate}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2"
            />
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadXLSX}
              className="bg-emerald-600 text-white px-4 py-2 rounded hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              XLSX
            </button>
          </div>
        </form>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            {/* PDF Content - Hidden from screen but visible to PDF generator */}
            <div
              ref={componentRef}
              className="bg-white p-4 shadow-md print-container hidden-screen"
              style={{ display: "none" }}
            >
              {/* PDF content is generated dynamically in handleDownloadPDF function */}
            </div>

            {/* Screen Display Table */}
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "তারিখ" : "Date"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "খরচের ধরন" : "Expenditure Type"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মোট আইটেম খরচ" : "Total Item Cost"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পেমেন্ট ধরন" : "Payment Type"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredExpenditures.map((expenditure, index) => (
                  <tr
                    key={index}
                    className="border-t hover:bg-gray-100 transition-colors duration-200"
                  >
                    <td className="py-2 px-4">
                      {formatReadableDate(expenditure.expenditure_date)}
                    </td>
                    <td className="py-2 px-4">
                      {expenditure.type === "Others"
                        ? expenditure.other_type
                        : expenditure.type}
                    </td>
                    <td className="py-2 px-4">{isBanglaMode ? convertToBengaliNumbers(expenditure.total_item_cost) : expenditure.total_item_cost}</td>
                    <td className="py-2 px-4">{isBanglaMode ? convertToBengaliNumbers(expenditure.total_amount) : expenditure.total_amount}</td>
                    <td className="py-2 px-4">{expenditure.payment_type?.toLowerCase() === "cash" ? (isBanglaMode ? "নগদ" : "Cash") : expenditure.payment_type?.toLowerCase() === "bank" ? (isBanglaMode ? "ব্যাংক" : "Bank") : expenditure.payment_type}</td>
                    <td className="py-2 px-4">
                      {/* <button
                        onClick={() => handleRowClick(expenditure)}
                        className="bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600 transition-colors duration-200"
                      >
                        {isBanglaMode ? "দেখুন" : "View"}
                      </button> */}

                      <button
                        onClick={() => handleRowClick(expenditure)}
                        title="View"
                        className="p-1 text-blue-600 rounded hover:bg-blue-100"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                        >
                          <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                          <path
                            fillRule="evenodd"
                            d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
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
      {isModalOpen && selectedExpenditure && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div ref={expenditureViewRef} className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "ব্যয়ের বিস্তারিত" : "Expenditure Details"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "খরচের ধরন:" : "Expenditure Type:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedExpenditure.type === "Others"
                      ? selectedExpenditure.other_type
                      : selectedExpenditure.type}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "তারিখ:" : "Date:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {formatReadableDate(selectedExpenditure.expenditure_date)}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট আইটেম খরচ:" : "Total Item Cost:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedExpenditure.total_item_cost) : selectedExpenditure.total_item_cost}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "অন্যান্য খরচ:" : "Other Cost:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedExpenditure.other_cost) : selectedExpenditure.other_cost}
                  </span>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "পরিবহন খরচ:" : "Transportation Cost:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedExpenditure.transportion_cost) : selectedExpenditure.transportion_cost}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট পরিমাণ:" : "Total Amount:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedExpenditure.total_amount) : selectedExpenditure.total_amount}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "পেমেন্ট ধরন:" : "Payment Type:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedExpenditure.payment_type?.toLowerCase() === "cash" ? (isBanglaMode ? "নগদ" : "Cash") : selectedExpenditure.payment_type?.toLowerCase() === "bank" ? (isBanglaMode ? "ব্যাংক" : "Bank") : selectedExpenditure.payment_type}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "বিবরণ:" : "Description:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedExpenditure.description || "N/A"}
                  </span>
                </div>
              </div>
            </div>

            {/* Items Table */}
            <div className="mt-6">
              <h3 className="text-lg font-semibold mb-2">
                {isBanglaMode ? "আইটেম তালিকা" : "Items List"}
              </h3>
              <table className="w-full border">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="py-2 px-4 border text-left">
                      {isBanglaMode ? "আইটেম নাম" : "Item Name"}
                    </th>
                    <th className="py-2 px-4 border text-center">
                      {isBanglaMode ? "পরিমাণ" : "Quantity"}
                    </th>
                    <th className="py-2 px-4 border text-center">
                      {isBanglaMode ? "একক মূল্য" : "Unit Price"}
                    </th>
                    <th className="py-2 px-4 border text-right">
                      {isBanglaMode ? "মোট মূল্য" : "Total Price"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {selectedExpenditure.items?.map((item, index) => (
                    <tr key={index} className="border">
                      <td className="py-2 px-4 border text-left">{item.item_name}</td>
                      <td className="py-2 px-4 border text-center">{item.quantity}</td>
                      <td className="py-2 px-4 border text-center">{item.unit_price}</td>
                      <td className="py-2 px-4 border text-right">{item.total_price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Modal actions */}
            <div className="flex justify-center gap-3 mt-6 flex-wrap">
              <button
                onClick={handleDownloadSelectedExpenditurePDF}
                className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
              >
                {isBanglaMode ? "পিডিএফ ডাউনলোড" : "Download PDF"}
              </button>
              <button
                onClick={handlePrintSelectedExpenditure}
                className="bg-indigo-600 text-white px-6 py-2 rounded hover:bg-indigo-700"
              >
                {isBanglaMode ? "প্রিন্ট" : "Print"}
              </button>
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600"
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

export default ExpendetureReport;
