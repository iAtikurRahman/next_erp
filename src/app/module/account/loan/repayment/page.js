"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../../_components/ErpHeader";
import ErpSidebar from "../../../../_components/ErpSidebar";
import CompanyHeader from "../../../../_components/CompanyHeader";
import Select from "react-select";
import { useRef } from "react";
import Head from 'next/head';
import { toWords } from "number-to-words";
import MultiLangNumberInput from "../../../../_components/MultiLangNumberInput";
import { useModulePermissions } from "../../../../_components/PermissionsContext";
const Repayment = () => {
  const [allRepayments, setAllRepayments] = useState([]);
  const [filters, setFilters] = useState({
    loan_number: "",
    bank_name: "",
    start_date: "",
    end_date: "",
  });
  const [loanNumbersList, setLoanNumbersList] = useState([]);
  const [selectedLoanNumber, setSelectedLoanNumber] = useState(null);
  const [selectedBankId, setSelectedBankId] = useState(null);

  const [editRepaymentId, setEditRepaymentId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_loan_repayment_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_loan_repayment_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "loan");
  const [userId, setUserId] = useState(1);
  const [requiredFildMessage, setRequiredFildMessage] = useState("");
  const [bankAccounts, setBankAccounts] = useState([]);
  const [touchedFields, setTouchedFields] = useState({});
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const firstInputRef = useRef(null);

  // Add hydration state to prevent SSR/client mismatch
  const [isClient, setIsClient] = useState(false);

  // Add ref for PDF generation
  const componentRef = useRef(null);

  // Function to convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (text) => {
    if (!text) return text;
    const bengaliNumbers = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
  };

  // Fixed date formatting function to prevent hydration errors
  const formatDateConsistently = (date = new Date()) => {
    if (!isClient) {
      return "";
    }

    try {
      const day = date.getDate();
      const month = date.toLocaleDateString("en-US", { month: "long" });
      const year = date.getFullYear();
      return `${day} ${month} ${year}`;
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

  // Focus first input when modal opens
  useEffect(() => {
    if (isModalOpen && firstInputRef.current) {
      firstInputRef.current.focus();
    }
  }, [isModalOpen]);

  // Close modal on Escape key
  useEffect(() => {
    if (!isModalOpen) return;
    const handleEsc = (e) => {
      if (e.key === "Escape") setIsModalOpen(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isModalOpen]);

  // Show toast and auto-close modal on success
  useEffect(() => {
    if (feedbackMessage && (feedbackMessage.includes("successfully") || feedbackMessage.includes("Failed"))) {
      setShowToast(true);
      setToastMessage(feedbackMessage);
      if (feedbackMessage.includes("successfully")) {
        setTimeout(() => {
          setShowToast(false);
          setIsModalOpen(false);
        }, 1500);
      } else {
        setTimeout(() => setShowToast(false), 2000);
      }
    }
  }, [feedbackMessage]);

  useEffect(() => {
    // Set client flag and load preferences
    setIsClient(true);

    if (typeof window !== "undefined") {
      const savedBarMode = localStorage.getItem("isBarMode") === "true";
      const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
      const savedUser = localStorage.getItem("user_id");
      setIsBarMode(savedBarMode);
      setIsBanglaMode(savedBanglaMode);
      setUserId(savedUser);
    }
  }, []);
  const [newRepayment, setNewRepayment] = useState({
    loan_id: "",
    loan_number: "",
    paid_amount: "",
    payment_date: "",
    remarks: "",
    updated_by: userId,
    created_by: userId,
  });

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

  // Fetch banks when token is available
  useEffect(() => {
    if (!token) return;
    const fetchBanks = async () => {
      try {
        const response = await axios.get("/api/auth/account/other_income?type=bank_account", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && response.data.success) {
          setBankAccounts(response.data.data);
        } else {
          setBankAccounts([]);
        }
      } catch (err) {
        setBankAccounts([]);
      }
    };
    fetchBanks();
  }, [token]);

  // Fetch loan numbers for selected bank or all if none selected
  useEffect(() => {
    if (!token) return;
    const fetchLoans = async () => {
      try {
        let response;
        if (selectedBankId) {
          response = await axios.get('/api/auth/account/loan/get_all_loan', {
            params: { bank_id: selectedBankId, status: 'active' },
            headers: { Authorization: `Bearer ${token}` },
          });
        } else {
          response = await axios.get('/api/auth/account/loan/get_all_loan', {
            params: { status: 'active' },
            headers: { Authorization: `Bearer ${token}` },
          });
        }
        if (response.data && Array.isArray(response.data.data)) {
          setLoanNumbersList(response.data.data.map(loan => ({
            value: loan.id,
            label: loan.loan_number,
          })));
        } else {
          setLoanNumbersList([]);
        }
      } catch (err) {
        setLoanNumbersList([]);
      }
    };
    fetchLoans();
  }, [selectedBankId, token]);

  useEffect(() => {
    if (token && currentPage) {
      fetchAllRepayment(token, currentPage);
    }
  }, [token, currentPage]);

  const fetchAllRepayment = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get(
        "/api/auth/account/loan/loan_repayment",
        {
          params: { page: currentPage },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && Array.isArray(response.data.data)) {
        setAllRepayments(response.data.data);
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching repayments:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch repayments");
    } finally {
      setLoading(false);
    }
  };

  // PDF Generation Function
  const handleDownloadPDF = async () => {
    if (!isClient) return;

    try {
      setFeedbackMessage("Loading all data for PDF...");
      
      // Fetch all repayment data for PDF
      const response = await axios.get("/api/auth/account/loan/loan_repayment", {
        params: { page: 1 },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.data || !Array.isArray(response.data.data)) {
        setFeedbackMessage("No data available for PDF generation");
        return;
      }

      // Get all data by fetching multiple pages if needed
      let allData = [];
      const firstPageData = response.data.data;
      const totalRecords = firstPageData[0]?.total || 0;
      const recordsPerPage = 10;
      const totalPages = Math.ceil(totalRecords / recordsPerPage);

      for (let page = 1; page <= totalPages; page++) {
        const pageResponse = await axios.get("/api/auth/account/loan/loan_repayment", {
          params: { page },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (pageResponse.data && Array.isArray(pageResponse.data.data)) {
          allData = [...allData, ...pageResponse.data.data];
        }
      }

      let pdfData = allData;

      // Apply client-side filtering only if filters are provided
      if (filters.loan_number) {
        pdfData = pdfData.filter(repayment => 
          repayment.loan_number && repayment.loan_number.toLowerCase().includes(filters.loan_number.toLowerCase())
        );
      }
      if (filters.bank_name) {
        pdfData = pdfData.filter(repayment => 
          repayment.bank_name && repayment.bank_name.toLowerCase().includes(filters.bank_name.toLowerCase())
        );
      }

      console.log("Filtered PDF data:", pdfData.length, "records");

      if (pdfData.length === 0) {
        setFeedbackMessage("No data available for PDF generation with current filters");
        return;
      }

      setFeedbackMessage(`Generating PDF with ${pdfData.length} records...`);

      const html2pdf = (await import("html2pdf.js")).default;

      const currentDate = new Date();
      const formattedDate = formatDateConsistently(currentDate);
      const formattedTime = formatTimeConsistently(currentDate);

      // Calculate totals
      const totalPaidAmount = pdfData.reduce((sum, repayment) => sum + parseFloat(repayment.paid_amount || 0), 0);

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
        <!-- Company Header Container -->
        <div id="company-header-container" style="margin-bottom: 20px;"></div>

        <!-- Filter Information -->
        ${(filters.loan_number || filters.bank_name || filters.start_date || filters.end_date) ? `
        <div style="margin-bottom: 15px; padding: 8px; background-color: #f8f9fa; border-radius: 4px; font-size: 10px;">
          <p style="margin: 0; font-weight: bold;">${isBanglaMode ? "ফিল্টার তথ্য:" : "Filter Information:"}</p>
          ${filters.loan_number ? `<p style="margin: 2px 0;">• ${isBanglaMode ? "ঋণ নম্বর" : "Loan Number"}: ${isBanglaMode ? convertToBengaliNumbers(filters.loan_number) : filters.loan_number}</p>` : ''}
          ${filters.bank_name ? `<p style="margin: 2px 0;">• ${isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"}: ${isBanglaMode ? convertToBengaliNumbers(filters.bank_name) : filters.bank_name}</p>` : ''}
          ${filters.start_date ? `<p style="margin: 2px 0;">• ${isBanglaMode ? "শুরুর তারিখ" : "Start Date"}: ${isBanglaMode ? convertToBengaliNumbers(formatDateForDisplay(filters.start_date)) : formatDateForDisplay(filters.start_date)}</p>` : ''}
          ${filters.end_date ? `<p style="margin: 2px 0;">• ${isBanglaMode ? "শেষের তারিখ" : "End Date"}: ${isBanglaMode ? convertToBengaliNumbers(formatDateForDisplay(filters.end_date)) : formatDateForDisplay(filters.end_date)}</p>` : ''}
        </div>
        ` : ''}

        <!-- Table -->
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px; table-layout: fixed;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 12%;">${isBanglaMode ? "তারিখ" : "Date"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 18%;">${isBanglaMode ? "ঋণ নম্বর" : "Loan Number"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 20%;">${isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"}</th>
              <th style="padding: 4px; text-align: right; border: 1px solid #ddd; width: 18%;">${isBanglaMode ? "পরিশোধিত পরিমাণ" : "Paid Amount"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 20%;">${isBanglaMode ? "মন্তব্য" : "Remarks"}</th>
            </tr>
          </thead>
          <tbody>
            ${pdfData.map((repayment, index) => `
              <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 12%;">${isBanglaMode ? convertToBengaliNumbers(formatDateForDisplay(repayment?.payment_date)) : formatDateForDisplay(repayment?.payment_date)}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 18%; word-wrap: break-word;">${repayment?.loan_number || "N/A"}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 20%; word-wrap: break-word;">${(repayment?.bank_name || "N/A").substring(0, 20)}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: right; width: 18%;">${isBanglaMode ? convertToBengaliNumbers(parseFloat(repayment?.paid_amount || 0).toLocaleString()) : parseFloat(repayment?.paid_amount || 0).toLocaleString()}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 20%; word-wrap: break-word;">${(repayment?.remarks || "").substring(0, 15)}</td>
              </tr>`).join("")}
          </tbody>
          <tfoot>
            <tr style="background-color: #e9e9e9; font-weight: bold;">
              <td colspan="3" style="text-align: center; padding: 6px; border: 1px solid #ddd;">${isBanglaMode ? "মোট পরিশোধিত পরিমাণ" : "TOTAL PAID AMOUNT"}</td>
              <td style="padding: 6px; text-align: right; border: 1px solid #ddd; color: #155724;">${isBanglaMode ? convertToBengaliNumbers(totalPaidAmount.toLocaleString()) : totalPaidAmount.toLocaleString()}</td>
              <td style="text-align: center; padding: 6px; border: 1px solid #ddd;">${isBanglaMode ? "মোট পরিশোধ" : "TOTAL REPAYMENTS"}: ${isBanglaMode ? convertToBengaliNumbers(pdfData.length) : pdfData.length}</td>
            </tr>
          </tfoot>
        </table>

        <!-- Footer Info -->
        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div>
            <p style="margin: 0; font-weight: bold;">
              ${isBanglaMode ? "মোট পরিশোধ:" : "Total Repayments:"} ${isBanglaMode ? convertToBengaliNumbers(pdfData.length) : pdfData.length}
            </p>
          </div>
          <div>
            <p style="margin: 0;">
              ${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${isBanglaMode ? convertToBengaliNumbers(formattedDate) : formattedDate}
            </p>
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
            <p style="margin-top: 4px;">${isBanglaMode ? "ম্যানেজার স্বাক্ষর" : "Manager Signature"}</p>
          </div>
          <div style="text-align: center;">
            <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
            <p style="margin-top: 4px;">${isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}</p>
          </div>
        </div>
      `;

      document.body.appendChild(pdfElement);

      // Create a temporary container to render CompanyHeader component
      const tempContainer = document.createElement('div');
      tempContainer.style.position = 'absolute';
      tempContainer.style.left = '-9999px';
      tempContainer.style.top = '-9999px';
      document.body.appendChild(tempContainer);

      // Render CompanyHeader component
      const { createRoot } = await import('react-dom/client');
      const root = createRoot(tempContainer);
      
      const headerElement = React.createElement(CompanyHeader, {
        title: isBanglaMode ? "ঋণ পরিশোধ রিপোর্ট" : "Loan Repayment Report",
      });
      
      root.render(headerElement);
      
      // Wait for the component to load data
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Copy the rendered HTML to PDF
      const headerContainer = pdfElement.querySelector('#company-header-container');
      if (headerContainer && tempContainer.innerHTML) {
        headerContainer.innerHTML = tempContainer.innerHTML;
      }
      
      // Clean up
      root.unmount();
      document.body.removeChild(tempContainer);

      const opt = {
        margin: [0.5, 0.2, 0.5, 0.2],
        filename: `loan-repayment-report-${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, letterRendering: true, logging: false },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      };

      console.log("Starting PDF generation with", pdfData.length, "records");
      
      const pdfBlob = await html2pdf().set(opt).from(pdfElement).output("blob");
      
      console.log("PDF blob created, size:", pdfBlob.size, "bytes");

      document.body.removeChild(pdfElement);

      const pdfUrl = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(pdfUrl, "_blank");
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.focus();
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

      setFeedbackMessage(`PDF generated successfully with ${pdfData.length} records!`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      setFeedbackMessage("Failed to generate PDF. Please try again.");
    }
  };

  const handleAddRepayment = () => {
    const today = new Date().toISOString().split("T")[0];
    setNewRepayment({
      loan_id: "",
      loan_number: "",
      paid_amount: "",
      payment_date: today,
      remarks: "",
      updated_by: userId,
      created_by: userId,
    });
    setSelectedLoanNumber(null);
    setSelectedBankId(null);
    setIsAdding(true);
    setIsModalOpen(true);
    setTouchedFields({});
    setRequiredFildMessage("");
  };

  const handleSaveRepayment = async () => {
    const loanId = selectedLoanNumber ? selectedLoanNumber.value : newRepayment.loan_id;
    const loanNumberValue = selectedLoanNumber ? selectedLoanNumber.label : newRepayment.loan_number;
    if (
      !loanId ||
      !loanNumberValue ||
      !newRepayment.paid_amount ||
      !newRepayment.payment_date
    ) {
      setRequiredFildMessage(
        `Loan Number, Paid Amount, and Payment Date are required.`
      );
      return;
    }

    setLoading(true);

    try {
      const requestData = {
        loan_id: loanId,
        loan_number: loanNumberValue,
        paid_amount: newRepayment.paid_amount,
        payment_date: newRepayment.payment_date,
        remarks: newRepayment.remarks,
        updated_by: newRepayment.updated_by,
        created_by: newRepayment.created_by,
      };
      if (isAdding) {
        requestData.created_by = userId;
        requestData.updated_by = userId;
      } else {
        requestData.updated_by = userId;
      }
      const url = isAdding
        ? "/api/auth/account/loan/loan_repayment"
        : `/api/auth/account/loan/loan_repayment?id=${editRepaymentId}`;
      const method = isAdding ? "post" : "patch";
      const resResult = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        data: JSON.stringify(requestData),
      });
      if (resResult.status === 200 && resResult.data.success === true) {
        await fetchAllRepayment(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Repayment added successfully!"
            : "Repayment updated successfully!"
        );
        setNewRepayment({
          loan_id: "",
          loan_number: "",
          paid_amount: "",
          payment_date: "",
          remarks: "",
          updated_by: userId,
          created_by: userId,
        });
        setSelectedLoanNumber(null);
        setSelectedBankId(null);
        setTouchedFields({});
        setIsModalOpen(false);
        setIsAdding(false);
        setEditRepaymentId(null);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      let errorMessage = "Failed to save repayment.";
      if (error.response) {
        errorMessage = error.response.data.message || errorMessage;
      } else if (error.message) {
        errorMessage = error.message;
      }
      setFeedbackMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRepayment = async (id) => {
    if (!window.confirm("Are you sure you want to delete this repayment?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/account/loan/loan_repayment?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      await fetchAllRepayment(token, currentPage);
      setFeedbackMessage("Repayment deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete repayment: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditRepayment = (data) => {
    const toPlainNumber = (v) => {
      if (v === "" || v === null || v === undefined) return "";
      const n = parseFloat(v);
      return isNaN(n) ? "" : n.toString();
    };
    setNewRepayment({
      loan_id: data.loan_id || "",
      loan_number: data.loan_number || "",
      paid_amount: toPlainNumber(data.paid_amount),
      payment_date: data.payment_date ? data.payment_date.split("T")[0] : "",
      remarks: data.remarks || "",
      updated_by: userId,
      created_by: userId,
    });
    setEditRepaymentId(data.id);
    setIsAdding(false);
    setIsModalOpen(true);
    setSelectedLoanNumber(
      loanNumbersList.find((opt) => opt.value === data.loan_id) || null
    );
    if (data.loan_id) {
      const loan = loanNumbersList.find((opt) => opt.value === data.loan_id);
      if (loan) {
        setSelectedBankId(
          bankAccounts.find(b => b.account_name === data.bank_name)?.id || null
        );
      }
    }
    setTouchedFields({});
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredRepayment = allRepayments.filter((repayment) => {
    const { loan_number, bank_name, start_date, end_date } = filters;

    const repaymentDate = repayment.payment_date
      ? new Date(repayment.payment_date).toISOString().split("T")[0]
      : null;

    return (
      (!loan_number ||
        repayment.loan_number
          .toLowerCase()
          .includes(loan_number.toLowerCase())) &&
      (!bank_name ||
        (repayment.bank_name &&
          repayment.bank_name.toLowerCase().includes(bank_name.toLowerCase()))) &&
      (!start_date || (repaymentDate && repaymentDate >= start_date)) &&
      (!end_date || (repaymentDate && repaymentDate <= end_date))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_loan_repayment_page", page);
    setCurrentPage(page);
    fetchAllRepayment(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleChange = (e, name) => {
    if (e?.target) {
      const { name, value } = e.target;
      setNewRepayment((prevState) => ({
        ...prevState,
        [name]: value,
      }));
    } else {
      setNewRepayment((prevState) => ({
        ...prevState,
        [name]: e ? e.value : "",
      }));
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };
  // const handlePaymentMethodChange = (e) => {
  //   setSelectedPaymentMethod(e.target.value);
  // };

  // const handleBankChange = (e) => {
  //   setSelectedBank(e.target.value);
  // };

  const selectStyles = {
    control: (base) => ({
      ...base,
      height: "48px",
      minHeight: "48px",
    }),
    menu: (base) => ({
      ...base,
      color: "#222",
      zIndex: 9999,
    }),
    option: (base, state) => ({
      ...base,
      color: "#222",
      backgroundColor: state.isSelected
        ? "#e0e7ff"
        : state.isFocused
        ? "#f1f5f9"
        : "#fff",
    }),
    singleValue: (base) => ({
      ...base,
      color: "#222",
    }),
    input: (base) => ({
      ...base,
      color: "#222",
    }),
  };

  const handleFieldBlur = (field) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
  };

  // Sync selectedLoanNumber when modal opens (edit)
  useEffect(() => {
    if (isModalOpen && !isAdding && editRepaymentId) {
      const found = loanNumbersList.find(
        (opt) => opt.value === newRepayment.loan_id
      );
      if (found) setSelectedLoanNumber(found);
    }
  }, [isModalOpen, isAdding, editRepaymentId, loanNumbersList]);

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] bottom-0 left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "ঋণ পরিশোধ" : "Repayment"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filters & Buttons */}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="text"
            name="loan_number"
            placeholder={isBanglaMode ? "ঋণ নম্বর দিয়ে ছাঁকুন" : "Filter by Loan Number"}
            value={filters.loan_number}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="text"
            name="bank_name"
            placeholder={isBanglaMode ? "ব্যাংকের নাম দিয়ে ছাঁকুন" : "Filter by Bank Name"}
            value={filters.bank_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="date"
            name="start_date"
            value={filters.start_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 h-10 min-w-[140px]"
          />
          <input
            type="date"
            name="end_date"
            value={filters.end_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 h-10 min-w-[140px]"
          />

          <button
            onClick={handleDownloadPDF}
            className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "পিডিএফ" : "PDF"}
          </button>
          {canAdd && (
            <button
              onClick={handleAddRepayment}
              className="bg-purple-500 text-white px-4 py-2 rounded hover:bg-purple-600 transition-colors h-10 whitespace-nowrap"
            >
              {isBanglaMode ? "পরিশোধ যুক্ত করুন" : "Add Repayment"}
            </button>
          )}
        </div>

        {/* Table */}
        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "তারিখ" : "Date"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "ঋণ নম্বর" : "Loan Number"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিশোধিত পরিমাণ" : "Paid Amount"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "মন্তব্য" : "Remarks"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredRepayment.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-gray-400">
                      {isBanglaMode ? "কোনো তথ্য পাওয়া যায়নি" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  filteredRepayment.map((repayment, index) => (
                    <tr key={repayment.id || index} className="border-t hover:bg-gray-50">
                      <td className="py-2 px-4">{formatDateForDisplay(repayment?.payment_date)}</td>
                      <td className="py-2 px-4">{repayment?.loan_number || "N/A"}</td>
                      <td className="py-2 px-4">{repayment?.bank_name || "N/A"}</td>
                      <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(parseFloat(repayment?.paid_amount || 0).toLocaleString()) : parseFloat(repayment?.paid_amount || 0).toLocaleString()}</td>
                      <td className="py-2 px-4 text-center">{repayment?.remarks || "-"}</td>
                      <td className="py-2 px-4 text-center flex gap-2 justify-center">
                        {canEdit && (
                          <button
                            onClick={() => repayment.loan_status !== "close" && handleEditRepayment(repayment)}
                            disabled={repayment.loan_status === "close"}
                            title={repayment.loan_status === "close" ? (isBanglaMode ? "লোন বন্ধ" : "Loan Closed") : (isBanglaMode ? "সম্পাদনা" : "Edit")}
                            className={`p-1 rounded ${repayment.loan_status === "close" ? "text-gray-400 cursor-not-allowed" : "text-yellow-600 hover:bg-yellow-100"}`}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => repayment.loan_status !== "close" && handleDeleteRepayment(repayment.id)}
                            disabled={repayment.loan_status === "close"}
                            title={repayment.loan_status === "close" ? (isBanglaMode ? "লোন বন্ধ" : "Loan Closed") : (isBanglaMode ? "মুছুন" : "Delete")}
                            className={`p-1 rounded ${repayment.loan_status === "close" ? "text-gray-400 cursor-not-allowed" : "text-red-600 hover:bg-red-100"}`}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>
                        )}
                        <button
                          onClick={() => {
                            const params = new URLSearchParams({
                              loan_number: repayment?.loan_number || "",
                              bank_name: repayment?.bank_name || "",
                              payment_date: repayment?.payment_date || "",
                              amount_paid: repayment?.paid_amount ?? "",
                              remaining_balance: repayment?.remaining_balance ?? "",
                              payment_status: repayment?.payment_status || "",
                              is_paid: repayment?.is_paid ?? "",
                              remarks: repayment?.remarks || "",
                            });
                            window.open(`/module/account/loan/repayment/view?${params.toString()}`, "_blank");
                          }}
                          title={isBanglaMode ? "বিস্তারিত" : "View Details"}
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

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-2 flex flex-col max-h-[90vh] animate-fadeIn"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-center relative px-6 py-4 bg-white border-b border-gray-200 rounded-t-2xl flex-shrink-0">
              <h2 className="text-lg font-bold text-gray-800 tracking-wide text-center">
                {isBanglaMode ? (isAdding ? "ঋণ পরিশোধ যোগ করুন" : "ঋণ পরিশোধ সম্পাদনা করুন") : isAdding ? "Add Repayment" : "Edit Repayment"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute right-4 text-gray-400 hover:text-red-500 text-2xl font-bold transition-colors focus:outline-none leading-none"
                aria-label="Close modal"
              >
                ✖
              </button>
            </div>

            {/* Toast */}
            {showToast && (
              <div className={`absolute top-16 left-1/2 -translate-x-1/2 px-5 py-2 rounded-lg shadow-lg text-white text-sm z-50 ${toastMessage.includes("successfully") ? "bg-green-500" : "bg-red-500"}`}>
                {toastMessage}
              </div>
            )}

            {/* Form Body */}
            <div className="overflow-y-auto px-6 py-5 flex-1">
              <form autoComplete="off" className="grid grid-cols-2 gap-x-5 gap-y-4">

                {/* Payment Date */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {isBanglaMode ? "পেমেন্ট তারিখ" : "Payment Date"} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="payment_date"
                    value={newRepayment.payment_date ? new Date(newRepayment.payment_date).toISOString().split("T")[0] : ""}
                    onChange={handleChange}
                    onBlur={() => handleFieldBlur('payment_date')}
                    className={`border h-9 w-full text-sm px-3 rounded-lg bg-white focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all ${touchedFields.payment_date && !newRepayment.payment_date ? 'border-red-500' : 'border-gray-300'}`}
                  />
                </div>

                {/* Bank - filter for loan numbers */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {isBanglaMode ? "ব্যাংক" : "Bank"}
                  </label>
                  <Select
                    value={
                      selectedBankId
                        ? bankAccounts.map(b => ({ value: b.id, label: b.account_name })).find(o => o.value === selectedBankId)
                        : null
                    }
                    onChange={(option) => setSelectedBankId(option ? option.value : null)}
                    options={bankAccounts.map(b => ({ value: b.id, label: b.account_name }))}
                    placeholder={isBanglaMode ? "ব্যাংক নির্বাচন করুন" : "Select Bank"}
                    isClearable
                    classNamePrefix="select"
                    maxMenuHeight={200}
                    styles={{
                      control: (base, state) => ({
                        ...base,
                        minHeight: '2.25rem', height: '2.25rem', borderRadius: '0.5rem',
                        borderColor: state.isFocused ? '#60a5fa' : '#d1d5db',
                        boxShadow: state.isFocused ? '0 0 0 2px #bfdbfe' : 'none',
                      }),
                      menu: base => ({ ...base, zIndex: 9999 }),
                      menuPortal: base => ({ ...base, zIndex: 9999 }),
                    }}
                    menuPortalTarget={typeof window !== 'undefined' ? document.body : null}
                    menuPosition="fixed"
                  />
                </div>

                {/* Loan Number */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {isBanglaMode ? "ঋণ নম্বর" : "Loan Number"} <span className="text-red-500">*</span>
                  </label>
                  <Select
                    value={selectedLoanNumber}
                    onChange={option => {
                      setSelectedLoanNumber(option);
                      setNewRepayment(prev => ({
                        ...prev,
                        loan_id: option ? option.value : "",
                        loan_number: option ? option.label : "",
                      }));
                    }}
                    options={loanNumbersList}
                    placeholder={isBanglaMode ? "ঋণ নম্বর নির্বাচন করুন" : "Select Loan Number"}
                    isClearable
                    classNamePrefix="select"
                    onBlur={() => handleFieldBlur('loan_number')}
                    maxMenuHeight={200}
                    styles={{
                      control: (base, state) => ({
                        ...base,
                        minHeight: '2.25rem', height: '2.25rem', borderRadius: '0.5rem',
                        borderColor: touchedFields.loan_number && !selectedLoanNumber ? '#ef4444' : state.isFocused ? '#60a5fa' : '#d1d5db',
                        boxShadow: state.isFocused ? '0 0 0 2px #bfdbfe' : 'none',
                      }),
                      menu: base => ({ ...base, zIndex: 9999 }),
                      menuPortal: base => ({ ...base, zIndex: 9999 }),
                    }}
                    menuPortalTarget={typeof window !== 'undefined' ? document.body : null}
                    menuPosition="fixed"
                  />
                </div>

                {/* Paid Amount */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {isBanglaMode ? "পরিশোধিত পরিমাণ" : "Paid Amount"} <span className="text-red-500">*</span>
                  </label>
                  <MultiLangNumberInput
                    name="paid_amount"
                    value={newRepayment.paid_amount}
                    onChange={handleChange}
                    onBlur={() => handleFieldBlur('paid_amount')}
                    placeholder={isBanglaMode ? "পরিশোধিত পরিমাণ" : "Paid Amount"}
                    className={`border h-9 w-full text-sm px-3 rounded-lg bg-white focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all ${touchedFields.paid_amount && !newRepayment.paid_amount ? 'border-red-500' : 'border-gray-300'}`}
                    allowDecimals allowNegative={false}
                    enabledLanguages={['bn', 'en']}
                    preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                  />
                </div>

                {/* Remarks */}
                <div className="col-span-2 flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {isBanglaMode ? "মন্তব্য" : "Remarks"}
                  </label>
                  <textarea
                    name="remarks"
                    value={newRepayment.remarks}
                    onChange={handleChange}
                    rows={2}
                    placeholder={isBanglaMode ? "মন্তব্য লিখুন..." : "Enter remarks..."}
                    className="border border-gray-300 w-full text-sm px-3 py-2 rounded-lg bg-white focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all resize-none"
                  />
                </div>

                {/* Required field error */}
                {requiredFildMessage && (
                  <div className="col-span-2 text-red-600 text-xs bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {requiredFildMessage}
                  </div>
                )}

              </form>
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl flex-shrink-0">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="bg-white border border-gray-300 text-gray-700 px-5 py-2 rounded-lg hover:bg-gray-100 focus:outline-none transition-all duration-200 text-sm font-medium"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleSaveRepayment}
                disabled={loading}
                className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-400 transition-all duration-200 text-sm font-medium shadow disabled:opacity-60"
              >
                {loading
                  ? (isBanglaMode ? "লোড হচ্ছে..." : "Saving...")
                  : isAdding
                    ? (isBanglaMode ? "সংরক্ষণ করুন" : "Save")
                    : (isBanglaMode ? "আপডেট" : "Update")}
              </button>
            </div>

          </div>
        </div>
      )}
      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(40px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s cubic-bezier(0.4,0,0.2,1) both;
        }
        .material-icons {
          font-family: 'Material Icons';
          font-style: normal;
          font-weight: normal;
          font-size: 1.5rem;
          line-height: 1;
          letter-spacing: normal;
          text-transform: none;
          display: inline-block;
          direction: ltr;
          -webkit-font-feature-settings: 'liga';
          -webkit-font-smoothing: antialiased;
        }
      `}</style>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default Repayment;
