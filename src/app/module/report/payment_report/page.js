"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
// Import the reusable company header utility from hatchery report
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { toWords } from "number-to-words";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const PaymentReport = () => {
  // UPDATED: Using reusable company header utility from hatchery report
  // This replaces the old custom createPrintableCompanyHeader function with 
  // the centralized utility from companyHeaderUtils.js for consistency
  
  const [payments, setPayments] = useState([]);
  const [allPayments, setAllPayments] = useState([]);
  const [filters, setFilters] = useState({
    transaction_type: "",
    payment_type: "",
    ownerName: "",
    organizationName: "",
    startDate: "",
    endDate: "",
  });
  const [selectedPayment, setSelectedPayment] = useState(null);

  // States for sidebar collapse and dark mode
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("report_payment_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("report_payment_report_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "payment_report");

  // Add hydration state to prevent SSR/client mismatch
  const [isClient, setIsClient] = useState(false);

  // Add ref for PDF generation
  const componentRef = useRef(null);
  const paymentViewRef = useRef(null);

  if (selectedPayment && componentRef) {
  }

  useEffect(() => {
    // Set client flag and load preferences
    setIsClient(true);

    if (typeof window !== "undefined") {
      const savedBarMode = localStorage.getItem("isBarMode") === "true";
      const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
      setIsBarMode(savedBarMode);
      setIsBanglaMode(savedBanglaMode);
    }
  }, []);

  // Fixed date formatting function to prevent hydration errors
  const formatDateConsistently = (date = new Date()) => {
    if (!isClient) {
      return "";
    }

    try {
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
    } catch (error) {
      console.error("Error formatting date:", error);
      return "";
    }
  };

  // Fixed time formatting function
  const formatTimeConsistently = (date = new Date()) => {
    if (!isClient) {
      return "";
    }

    try {
      const hours = String(date.getHours()).padStart(2, "0");
      const minutes = String(date.getMinutes()).padStart(2, "0");
      const seconds = String(date.getSeconds()).padStart(2, "0");
      return `${hours}:${minutes}:${seconds}`;
    } catch (error) {
      console.error("Error formatting time:", error);
      return "";
    }
  };

  // Format date for display
  const formatDateForDisplay = (dateString) => {
    if (!dateString || !isClient) return "N/A";
    try {
      const date = new Date(dateString);
      return formatDateConsistently(date);
    } catch (error) {
      console.error("Error formatting date:", error);
      return "Invalid Date";
    }
  };

  // Convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (text) => {
    if (!text) return text;
    const bengaliNumbers = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
  };

  const handleDownloadPDF = async () => {
    if (!isClient) return;

    try {
      setFeedbackMessage("Loading all data for PDF...");

      // Always fetch fresh data for PDF to ensure we have all records
      const params = {
        transaction_type: filters.transaction_type,
        payment_type: filters.payment_type,
        owner_name: filters.ownerName,
        organization_name: filters.organizationName,
        start_date: filters.startDate,
        end_date: filters.endDate,
        fetchAll: "true", // This tells the API to return all data
      };

      const response = await axios.get("/api/auth/account/payment", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      console.log("PDF API response:", response.data);
      console.log("PDF API params sent:", params);

      if (!response.data || !Array.isArray(response.data.payments)) {
        setFeedbackMessage("No data available for PDF generation");
        return;
      }

      const pdfData = response.data.payments;
      console.log("PDF data loaded:", pdfData.length, "records");

      if (pdfData.length === 0) {
        setFeedbackMessage("No data available for PDF generation");
        return;
      }

      setFeedbackMessage(`Generating PDF with ${pdfData.length} records...`);

      const html2pdf = (await import("html2pdf.js")).default;

      const currentDate = new Date();
      const formattedDate = formatDateConsistently(currentDate);
      const formattedTime = formatTimeConsistently(currentDate);

      const totalReceive = pdfData
        .filter((p) => p.transaction_type === "receive")
        .reduce((sum, p) => sum + parseFloat(p.payment_amount || 0), 0);

      const totalPayment = pdfData
        .filter((p) => p.transaction_type === "payment")
        .reduce((sum, p) => sum + parseFloat(p.payment_amount || 0), 0);

      const netAmount = totalReceive - totalPayment;
      const amountInWords = toWords(netAmount).replace(/,/g, "");

      // Generate dynamic company header using the reusable utility from hatchery report
      const reportTitle = isBanglaMode ? "পেমেন্ট রিপোর্ট" : "Payment Report";
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const pdfElement = document.createElement("div");
      pdfElement.style.width = "100%";
      pdfElement.style.maxWidth = "210mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.boxSizing = "border-box";
      pdfElement.style.margin = "0";

      pdfElement.innerHTML = `
      <style>
        @media print {
          .page-break { page-break-before: always; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          thead { display: table-header-group; }
          tfoot { display: table-footer-group; }
        }
        body { margin: 0; padding: 0; }
        * { box-sizing: border-box; }
        table { page-break-inside: auto; }
        tr { page-break-inside: avoid; }
        thead { display: table-header-group; }
        tfoot { display: table-footer-group; }
      </style>
      <!-- Dynamic Company Header -->
      ${companyHeaderHTML}

      <!-- Table -->
      <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px; table-layout: fixed;">
        <thead>
          <tr style="background-color: #f5f5f5;">
            <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 8%;">${
              isBanglaMode ? "ক্রমিক" : "SL"
            }</th>
            <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 12%;">${
              isBanglaMode ? "তারিখ" : "Date"
            }</th>
            <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 25%;">${
              isBanglaMode ? "মালিকের নাম" : "Owner Name"
            }</th>
            <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 12%;">${
              isBanglaMode ? "ধরন" : "Type"
            }</th>
            <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 13%;">${
              isBanglaMode ? "পেমেন্ট ধরন" : "Payment Type"
            }</th>
            <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 15%;">${
              isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"
            }</th>
            <th style="padding: 4px; text-align: right; border: 1px solid #ddd; width: 15%;">${
              isBanglaMode ? "পরিমাণ" : "Amount"
            }</th>
          </tr>
        </thead>
        <tbody>
          ${pdfData
            .map(
              (p, index) => `
            <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
              <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 8%;">${
                isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1
              }</td>
              <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 12%;">${isBanglaMode ? convertToBengaliNumbers(formatDateForDisplay(p?.payment_date)) : formatDateForDisplay(p?.payment_date)}</td>
              <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 25%; word-wrap: break-word; white-space: normal;">${
                (p?.owner_name || '') + (p?.owner_name ? ` ${p?.organization_name || ''}` : '')
              }</td>
              <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 12%; font-weight: bold; color: ${
                p?.transaction_type === "receive" ? "#28a745" : "#dc3545"
              };">${
                p?.transaction_type === "receive"
                  ? isBanglaMode
                    ? "গ্রহণ"
                    : "Receive"
                  : isBanglaMode
                  ? "প্রদান"
                  : "Payment"
              }</td>
              <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 13%; text-transform: capitalize;">${
                p?.payment_type === "cash"
                  ? isBanglaMode
                    ? "নগদ"
                    : "Cash"
                  : p?.payment_type === "bank"
                  ? isBanglaMode
                    ? "ব্যাংক"
                    : "Bank"
                  : "N/A"
              }</td>
              <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 15%; word-wrap: break-word;">${
                p?.payment_type === "bank"
                  ? (p?.account_name || "N/A").substring(0, 15)
                  : "-"
              }</td>
              <td style="padding: 4px; border: 1px solid #ddd; text-align: right; width: 15%;">${isBanglaMode ? convertToBengaliNumbers(parseFloat(p?.payment_amount || 0).toLocaleString()) : parseFloat(p?.payment_amount || 0).toLocaleString()}</td>
            </tr>`
            )
            .join("")}
        </tbody>
        <tfoot>
          <tr style="background-color: #e9e9e9; font-weight: bold;">
            <td colspan="6" style="text-align: center; padding: 6px; border: 1px solid #ddd;">${
              isBanglaMode ? "মোট গ্রহণ" : "TOTAL RECEIVE"
            }</td>
            <td style="padding: 6px; text-align: right; border: 1px solid #ddd; color: #28a745;">${isBanglaMode ? convertToBengaliNumbers(totalReceive.toLocaleString()) : totalReceive.toLocaleString()}</td>
          </tr>
          <tr style="background-color: #e9e9e9; font-weight: bold;">
            <td colspan="6" style="text-align: center; padding: 6px; border: 1px solid #ddd;">${
              isBanglaMode ? "মোট প্রদান" : "TOTAL PAYMENT"
            }</td>
            <td style="padding: 6px; text-align: right; border: 1px solid #ddd; color: #dc3545;">${isBanglaMode ? convertToBengaliNumbers(totalPayment.toLocaleString()) : totalPayment.toLocaleString()}</td>
          </tr>
          <tr style="background-color: #d4edda; font-weight: bold;">
            <td colspan="6" style="text-align: center; padding: 6px; border: 1px solid #ddd;">${
              isBanglaMode ? "নেট ব্যালেন্স" : "NET BALANCE"
            }</td>
            <td style="padding: 6px; text-align: right; border: 1px solid #ddd; color: #155724;">${isBanglaMode ? convertToBengaliNumbers(netAmount.toLocaleString()) : netAmount.toLocaleString()}</td>
          </tr>
        </tfoot>
      </table>
<!-- Footer Info -->
<div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
  <div>
    <p style="margin: 0; font-weight: bold;">
      ${isBanglaMode ? "মোট ট্রানজেকশন:" : "Total Transactions:"} ${
        pdfData.length
      }
    </p>
  </div>
  <div>
    <p style="margin: 0;">
      ${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${formattedDate}
    </p>
  </div>
</div>

      <!-- Amount in Words & Signatures -->
      <div style="margin-top: 40px; font-size: 10px;">
        <p style="font-weight: bold; margin-bottom: 20px;">
          ${isBanglaMode ? "পরিমাণ শব্দে:" : "Amount in Words:"}
          <span style="font-weight: normal;">${amountInWords} ${
        isBanglaMode ? "মাত্র" : "taka only"
      }</span>
        </p>
        <div style="display: flex; justify-content: space-between; margin-top: 50px;">
          <div style="text-align: center;">
            <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
            <p style="margin-top: 4px;">${
              isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"
            }</p>
          </div>
          <div style="text-align: center;">
            <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
            <p style="margin-top: 4px;">${
              isBanglaMode ? "ম্যানেজার স্বাক্ষর" : "Manager Signature"
            }</p>
          </div>
          <div style="text-align: center;">
            <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
            <p style="margin-top: 4px;">${
              isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"
            }</p>
          </div>
        </div>
      </div>
    `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.5, 0.2, 0.5, 0.2],
        filename: `payment-report-${currentDate.getFullYear()}-${String(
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

      console.log("Starting PDF generation with", pdfData.length, "records");
      console.log(
        "PDF element created with content length:",
        pdfElement.innerHTML.length
      );

      const pdfBlob = await html2pdf().set(opt).from(pdfElement).output("blob");

      console.log("PDF blob created, size:", pdfBlob.size, "bytes");

      document.body.removeChild(pdfElement);

      const pdfUrl = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(pdfUrl, "_blank");
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.focus();
          // Add a small delay to ensure the PDF is fully loaded
          setTimeout(() => {
            printWindow.print();
            setTimeout(() => URL.revokeObjectURL(pdfUrl), 5000);
          }, 1000);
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

      setFeedbackMessage(
        `PDF generated successfully with ${pdfData.length} records! You can also download it by clicking the download button.`
      );
    } catch (error) {
      console.error("Error generating PDF:", error);
      setFeedbackMessage("Failed to generate PDF. Please try again.");
    }
  };

  const handleDownloadXLSX = () => {
    try {
      const exportData = allPayments?.length > 0 ? allPayments : payments;

      if (!exportData || exportData.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      const rows = exportData.map((payment, index) => ({
        SL: index + 1,
        "Transaction ID": payment?.transaction_id || "N/A",
        Type:
          payment?.transaction_type === "receive"
            ? isBanglaMode
              ? "গ্রহণ"
              : "Receive"
            : isBanglaMode
            ? "প্রদান"
            : "Payment",
        "Owner Name": payment?.owner_name || "N/A",
        Organization: payment?.organization_name || "N/A",
        "Payment Type":
          payment?.payment_type === "cash"
            ? isBanglaMode
              ? "নগদ"
              : "Cash"
            : isBanglaMode
            ? "ব্যাংক"
            : "Bank",
        "Bank Name":
          payment?.payment_type === "bank" ? payment?.account_name || "N/A" : "-",
        Amount: Number(payment?.payment_amount || 0),
        Date: formatDateForDisplay(payment?.payment_date),
        Description: payment?.description || "N/A",
      }));

      rows.push({
        SL: "",
        "Transaction ID": "",
        Type: "",
        "Owner Name": "",
        Organization: "",
        "Payment Type": "",
        "Bank Name": "TOTAL",
        Amount: exportData.reduce(
          (sum, payment) => sum + Number(payment?.payment_amount || 0),
          0
        ),
        Date: "",
        Description: "",
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Payment Report");

      const currentDate = new Date();
      const filename = `payment-report-${currentDate.getFullYear()}-${String(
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
  }, []);

  // Fetch payments data
  useEffect(() => {
    if (token) {
      fetchPayments(token, currentPage, false);
      fetchPayments(token, null, true);
    }
  }, [token, currentPage, filters]);

  const fetchPayments = async (token, page, fetchAll = false) => {
    setLoading(true);
    try {
      const params = {
        transaction_type: filters.transaction_type,
        payment_type: filters.payment_type,
        owner_name: filters.ownerName,
        organization_name: filters.organizationName,
        start_date: filters.startDate,
        end_date: filters.endDate,
      };

      if (!fetchAll && page) {
        params.page = page;
      }

      const response = await axios.get("/api/auth/account/payment", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && Array.isArray(response.data.payments)) {
        if (fetchAll) {
          setAllPayments(response.data.payments);
          console.log("All payments loaded:", response.data.payments.length);
        } else {
          setPayments(response.data.payments);
          if (response.data.pagination) {
            setTotalPages(response.data.pagination.totalPages || 0);
          }
        }
      } else {
        console.warn("Unexpected payments response:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching payments:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch payments");
    } finally {
      setLoading(false);
    }
  };

  const fetchAllPaymentsForPDF = async () => {
    try {
      const params = {
        transaction_type: filters.transaction_type,
        payment_type: filters.payment_type,
        owner_name: filters.ownerName,
        organization_name: filters.organizationName,
        start_date: filters.startDate,
        end_date: filters.endDate,
        fetchAll: "true", // This tells the API to return all data
      };

      const response = await axios.get("/api/auth/account/payment", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && Array.isArray(response.data.payments)) {
        setAllPayments(response.data.payments);
        console.log(
          "All payments loaded for PDF:",
          response.data.payments.length
        );
      } else {
        console.warn("Unexpected payments response for PDF:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching all payments for PDF:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch all payments for PDF");
    }
  };

  const handleRowClick = (payment) => {
    const targetId = payment?.id;
    if (!targetId) return;
    window.open(`/module/report/payment_report/view/${targetId}`, "_blank");
  };

  const buildSelectedPaymentPrintableHTML = async () => {
    if (!selectedPayment) return "";

    const currentDate = new Date();
    const formattedNowDate = formatDateConsistently(currentDate);
    const formattedNowTime = formatTimeConsistently(currentDate);
    const reportTitle = isBanglaMode ? "পেমেন্ট বিবরণ" : "Payment Details";
    const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

    const displayAmount = parseFloat(selectedPayment?.payment_amount || 0).toLocaleString();
    const amountInWords = toWords(Math.floor(Number(selectedPayment?.payment_amount || 0))).replace(/,/g, "");

    return `
      <div style="width:100%; max-width:210mm; background:#fff; padding:20px; font-family: Arial, sans-serif; box-sizing:border-box;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:10px;">
          <p style="margin:0;">${formattedNowDate}, ${formattedNowTime}</p>
          <p style="margin:0;">${isBanglaMode ? "ইনভয়েস নং" : "Invoice No"}: ${selectedPayment?.transaction_id || selectedPayment?.id || "N/A"}</p>
        </div>

        ${companyHeaderHTML}

        <div style="border-top:2px dotted #444; border-bottom:2px dotted #444; text-align:center; margin:8px 0 14px 0; padding:8px 0; font-size:18px; font-weight:500;">
          ${isBanglaMode ? "পেমেন্ট বিবরণ" : "Payment details"}
        </div>

        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:10px; gap:20px;">
          <div style="width:58%;">
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "মালিকের নাম" : "Owner Name"}:</strong> ${selectedPayment?.owner_name || "N/A"}</p>
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}:</strong> ${selectedPayment?.organization_name || "N/A"}</p>
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "তারিখ" : "Date"}:</strong> ${formatDateForDisplay(selectedPayment?.payment_date)}</p>
          </div>
          <div style="width:42%;">
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "লেনদেনের ধরন" : "Transaction Type"}:</strong> ${selectedPayment?.transaction_type === "receive" ? (isBanglaMode ? "গ্রহণ" : "Receive") : (isBanglaMode ? "প্রদান" : "Payment")}</p>
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "পেমেন্ট ধরন" : "Payment Type"}:</strong> ${selectedPayment?.payment_type === "cash" ? (isBanglaMode ? "নগদ" : "Cash") : (isBanglaMode ? "ব্যাংক" : "Bank")}</p>
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "বিবরণ" : "Description"}:</strong> ${selectedPayment?.description || "N/A"}</p>
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"}:</strong> ${selectedPayment?.payment_type === "bank" ? (selectedPayment?.account_name || "N/A") : "N/A"}</p>
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "ধরন" : "Type"}:</strong> ${selectedPayment?.type === "customer" ? (isBanglaMode ? "গ্রাহক" : "Customer") : (isBanglaMode ? "সরবরাহকারী" : "Supplier")}</p>
            <p style="margin:2px 0;"><strong>${isBanglaMode ? "পরিমাণ" : "Amount"}:</strong> ${displayAmount}</p>
          </div>
        </div>

        <p style="margin-top:16px; font-size:11px;"><strong>${isBanglaMode ? "পরিমাণ শব্দে" : "Amount in words"}:</strong> ${amountInWords} ${isBanglaMode ? "মাত্র" : "only"}</p>

        <div style="display:flex; justify-content:space-between; margin-top:56px; font-size:11px;">
          <div style="text-align:center;"><div style="border-top:1px solid #000; width:150px;"></div><p>${isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"}</p></div>
          <div style="text-align:center;"><div style="border-top:1px solid #000; width:150px;"></div><p>${isBanglaMode ? "ম্যানেজার স্বাক্ষর" : "Manager Signature"}</p></div>
          <div style="text-align:center;"><div style="border-top:1px solid #000; width:150px;"></div><p>${isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}</p></div>
        </div>
      </div>
    `;
  };

  const handleDownloadSelectedPaymentPDF = async () => {
    if (!selectedPayment || !isClient) return;

    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const printableHTML = await buildSelectedPaymentPrintableHTML();

      const container = document.createElement("div");
      container.innerHTML = printableHTML;
      document.body.appendChild(container);

      const opt = {
        margin: [0.4, 0.3, 0.4, 0.3],
        filename: `payment-details-${selectedPayment?.transaction_id || selectedPayment?.id || "report"}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      };

      await html2pdf().set(opt).from(container).save();
      document.body.removeChild(container);
    } catch (error) {
      console.error("Error generating selected payment PDF:", error);
      setFeedbackMessage("Failed to generate selected payment PDF.");
    }
  };

  const handlePrintSelectedPayment = async () => {
    if (!selectedPayment || !isClient) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setFeedbackMessage("Popup blocked. Please allow popups and try again.");
      return;
    }

    const printableHTML = await buildSelectedPaymentPrintableHTML();

    printWindow.document.write(`
      <html>
        <head>
          <title>Payment Details</title>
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

  const handlePageChange = (page) => {
    sessionStorage.setItem("report_payment_report_page", page);
    setCurrentPage(page);
    fetchPayments(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    if (typeof window !== "undefined") {
      localStorage.setItem("isBarMode", newBarMode);
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    if (typeof window !== "undefined") {
      localStorage.setItem("isBanglaMode", newLanguageMode);
    }
  };

  // Clear filters function
  const clearFilters = () => {
    setFilters({
      transaction_type: "",
      payment_type: "",
      ownerName: "",
      organizationName: "",
      startDate: "",
      endDate: "",
    });
  };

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
          {isBanglaMode ? "পেমেন্ট রিপোর্ট" : "Payment Report"}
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
            name="ownerName"
            placeholder={isBanglaMode ? "মালিকের নাম" : "Owner Name"}
            value={filters.ownerName}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow min-w-[140px]"
          />
          <input
            type="text"
            name="organizationName"
            placeholder={isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
            value={filters.organizationName}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow min-w-[140px]"
          />
          <select
            name="transaction_type"
            value={filters.transaction_type}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2"
          >
            <option value="">{isBanglaMode ? "সব ধরন" : "All Types"}</option>
            <option value="customer">{isBanglaMode ? "গ্রাহক" : "Customer"}</option>
            <option value="supplier">{isBanglaMode ? "সরবরাহকারী" : "Supplier"}</option>
          </select>
          <select
            name="payment_type"
            value={filters.payment_type}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2"
          >
            <option value="">{isBanglaMode ? "সব পেমেন্ট" : "All Payment Types"}</option>
            <option value="cash">{isBanglaMode ? "নগদ" : "Cash"}</option>
            <option value="bank">{isBanglaMode ? "ব্যাংক" : "Bank"}</option>
          </select>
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
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ট্রানজেকশন আইডি" : "Transaction ID"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ধরন" : "Type"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "মালিকের নাম" : "Owner Name"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "প্রতিষ্ঠান" : "Organization"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "পেমেন্ট ধরন" : "Payment Type"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ব্যাংক" : "Bank"}</th>
                  <th className="py-2 px-3 text-right">{isBanglaMode ? "পরিমাণ" : "Amount"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "তারিখ" : "Date"}</th>
                  <th className="py-2 px-3 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-6 text-center text-gray-400">
                      {isBanglaMode ? "কোনো ডেটা পাওয়া যায়নি" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  payments.map((payment, index) => (
                    <tr key={payment._id || index} className="border-t hover:bg-gray-100 transition-colors">
                      <td className="py-2 px-3">{isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1}</td>
                      <td className="py-2 px-3 font-mono text-sm">{payment.transaction_id || "N/A"}</td>
                      <td className="py-2 px-3 capitalize">{payment.transaction_type || "N/A"}</td>
                      <td className="py-2 px-3">{payment.owner_name || "N/A"}</td>
                      <td className="py-2 px-3">{payment.organization_name || "N/A"}</td>
                      <td className="py-2 px-3 capitalize">{payment.payment_type || "N/A"}</td>
                      <td className="py-2 px-3">{payment.bank_name || "N/A"}</td>
                      <td className="py-2 px-3 text-right">{parseFloat(payment.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                      <td className="py-2 px-3">{formatDateForDisplay(payment.payment_date || payment.date)}</td>
                      <td className="py-2 px-3 text-center">
                        <button
                          onClick={() => { setSelectedPayment(payment); setIsModalOpen(true); }}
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
      {isModalOpen && selectedPayment && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div ref={paymentViewRef} className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "পেমেন্টের বিস্তারিত" : "Payment Details"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ট্রানজেকশন আইডি:" : "Transaction ID:"}
                  </label>
                  <span className="w-1/2 text-gray-600 font-mono">
                    {selectedPayment?.transaction_id || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ট্রানজেকশন ধরন:" : "Transaction Type:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        selectedPayment?.transaction_type === "receive"
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {selectedPayment?.transaction_type === "receive"
                        ? isBanglaMode
                          ? "গ্রহণ"
                          : "Receive"
                        : isBanglaMode
                        ? "প্রদান"
                        : "Payment"}
                    </span>
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "পেমেন্ট ধরন:" : "Payment Type:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    <span
                      className={`px-2 py-1 rounded text-xs ${
                        selectedPayment?.payment_type === "cash"
                          ? "bg-yellow-100 text-yellow-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {selectedPayment?.payment_type === "cash"
                        ? isBanglaMode
                          ? "নগদ"
                          : "Cash"
                        : isBanglaMode
                        ? "ব্যাংক"
                        : "Bank"}
                    </span>
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "পরিমাণ:" : "Amount:"}
                  </label>
                  <span className="w-1/2 text-gray-600 font-semibold">
                    ৳
                    {isBanglaMode ? convertToBengaliNumbers(parseFloat(selectedPayment?.payment_amount || 0).toLocaleString()) : parseFloat(selectedPayment?.payment_amount || 0).toLocaleString()}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "তারিখ:" : "Date:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(formatDateForDisplay(selectedPayment?.payment_date)) : formatDateForDisplay(selectedPayment?.payment_date)}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "বিবরণ:" : "Description:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedPayment?.description || "N/A"}
                  </span>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মালিকের নাম:" : "Owner Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedPayment?.owner_name || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম:" : "Organization Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedPayment?.organization_name || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ধরন:" : "Type:"}
                  </label>
                  <span className="w-1/2 text-gray-600 capitalize">
                    {selectedPayment?.type === "customer"
                      ? isBanglaMode
                        ? "গ্রাহক"
                        : "Customer"
                      : isBanglaMode
                      ? "সরবরাহকারী"
                      : "Supplier"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ব্যাংকের নাম:" : "Bank Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedPayment?.payment_type === "bank"
                      ? selectedPayment?.account_name || "N/A"
                      : "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "তৈরিকারীর আইডি:" : "Created By ID:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedPayment?.created_by || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "আপডেটকারীর আইডি:" : "Updated By ID:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedPayment?.updated_by || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "তৈরির তারিখ:" : "Created Date:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedPayment?.created_at
                      ? formatDateForDisplay(selectedPayment.created_at)
                      : "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "আপডেটের তারিখ:" : "Updated Date:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedPayment?.updated_at
                      ? formatDateForDisplay(selectedPayment.updated_at)
                      : "N/A"}
                  </span>
                </div>
              </div>
            </div>

            {/* Transaction Summary */}
            <div className="mt-8 p-4 bg-gray-50 rounded-lg">
              <h3 className="text-lg font-semibold mb-4 text-center">
                {isBanglaMode ? "লেনদেনের সারসংক্ষেপ" : "Transaction Summary"}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div className="bg-white p-3 rounded shadow">
                  <div className="text-sm text-gray-600">
                    {isBanglaMode ? "লেনদেনের ধরন" : "Transaction Type"}
                  </div>
                  <div className="text-lg font-bold">
                    {selectedPayment?.transaction_type === "receive"
                      ? isBanglaMode
                        ? "গ্রহণ"
                        : "Receive"
                      : isBanglaMode
                      ? "প্রদান"
                      : "Payment"}
                  </div>
                </div>
                <div className="bg-white p-3 rounded shadow">
                  <div className="text-sm text-gray-600">
                    {isBanglaMode ? "পেমেন্ট পদ্ধতি" : "Payment Method"}
                  </div>
                  <div className="text-lg font-bold">
                    {selectedPayment?.payment_type === "cash"
                      ? isBanglaMode
                        ? "নগদ"
                        : "Cash"
                      : isBanglaMode
                      ? "ব্যাংক"
                      : "Bank"}
                  </div>
                </div>
                <div className="bg-white p-3 rounded shadow">
                  <div className="text-sm text-gray-600">
                    {isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}
                  </div>
                  <div className="text-lg font-bold text-green-600">
                    ৳
                    {isBanglaMode ? convertToBengaliNumbers(parseFloat(selectedPayment?.payment_amount || 0).toLocaleString()) : parseFloat(selectedPayment?.payment_amount || 0).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal actions */}
            <div className="flex justify-center gap-3 mt-6 flex-wrap">
              <button
                onClick={handleDownloadSelectedPaymentPDF}
                className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
              >
                {isBanglaMode ? "পিডিএফ ডাউনলোড" : "Download PDF"}
              </button>
              <button
                onClick={handlePrintSelectedPayment}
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

export default PaymentReport;
