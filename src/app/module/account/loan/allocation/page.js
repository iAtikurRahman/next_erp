"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ErpHeader from "../../../../_components/ErpHeader";
import ErpSidebar from "../../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../../_components/PermissionsContext";
import CompanyHeader from "../../../../_components/CompanyHeader";
import Select from "react-select";
import { toWords } from "number-to-words";
import MultiLangNumberInput from "../../../../_components/MultiLangNumberInput";

const LoanAllocation = () => {
  // Function to convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (number) => {
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return number.toString().replace(/\d/g, digit => bengaliDigits[digit]);
  };

  const [allLoanAllocationList, setAllLoanAllocationList] = useState([]);
  const [filters, setFilters] = useState({
    loan_number: "",
    bank_id: "",
  });
  // States for sidebar collapse and dark mode
  const [bankAccounts, setBankAccounts] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);
  const [loanNumberOptions, setLoanNumberOptions] = useState([]);
  const [editLoanAllocationId, setEditLoanAllocationId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_loan_allocation_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_loan_allocation_page");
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
  const [userId, setUserId] = useState(false);

  const [requiredFildMessage, setRequiredFildMessage] = useState("");
  const [error, setError] = useState("");
  const [invalidFields, setInvalidFields] = useState([]);

  // Add hydration state to prevent SSR/client mismatch
  const [isClient, setIsClient] = useState(false);

  // Add ref for PDF generation
  const componentRef = useRef(null);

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

  const [newLoanAllocation, setNewLoanAllocation] = useState({
    loan_id: "",
    loan_number: "",
    loan_allocation_date: "",
    loan_amount: "",
    updated_by: userId,
    created_by: userId,
  });
  const [selectedBankId, setSelectedBankId] = useState(null);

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
  // Create options from 1 to 100
  const loanTenureOptions = Array.from({ length: 100 }, (_, index) => ({
    value: index + 1, // Value from 1 to 100
    label: `${index + 1} Months`, // Label like "1 Month", "2 Months", etc.
  }));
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

  useEffect(() => {
    if (token && currentPage) {
      fetchLoanAllocations(token, currentPage);
      fetchBankAccounts(token);
      fetchStatusOptions(token);
    }
  }, [token, currentPage]);

  useEffect(() => {
    if (token && selectedBankId) {
      fetchLoanNumbersByBank(token, selectedBankId);
    } else {
      setLoanNumberOptions([]);
    }
  }, [token, selectedBankId]);

  // PDF Generation Function
  const handleDownloadPDF = async () => {
    if (!isClient) return;

    try {
      setFeedbackMessage("Loading all data for PDF...");
      
      // Fetch company data for PDF
      let companyData = {
        company_name: "Company Name",
        address: "Company Address",
        logo: "https://via.placeholder.com/150"
      };

      try {
        const companyId = localStorage.getItem("company_id") || localStorage.getItem("user_id");
        if (companyId && token) {
          const response = await axios.get(
            "/api/auth/administration/company_profile",
            {
              params: { company_id: companyId },
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          if (response.data && response.data.success) {
            const { company_info, phones } = response.data.data;
            companyData = {
              company_name: company_info.company_name || "Company Name",
              address: company_info.address || "Company Address",
              logo: company_info.logo || "https://via.placeholder.com/150",
              phone: phones && phones.length > 0 ? phones[0].phone_number : ""
            };
          }
        }
      } catch (error) {
        console.error("Error fetching company data for PDF:", error);
      }
      
      // Fetch fresh data for PDF - get all records first
      const response = await axios.get("/api/auth/account/loan/get_all_loan", {
        params: { page: 1 }, // Get first page to determine total
        headers: { Authorization: `Bearer ${token}` },
      });

      console.log("PDF API response:", response.data);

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

      // Fetch all pages to get complete data
      for (let page = 1; page <= totalPages; page++) {
        const pageResponse = await axios.get("/api/auth/account/loan/get_all_loan", {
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
        pdfData = pdfData.filter(loan => 
          loan.loan_number.toLowerCase().includes(filters.loan_number.toLowerCase())
        );
      }
      if (filters.bank_id) {
        pdfData = pdfData.filter(loan => 
          loan.bank_name && loan.bank_name.toLowerCase().includes(filters.bank_id.toLowerCase())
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
      const totalLoanAmount = pdfData.reduce((sum, loan) => sum + parseFloat(loan.loan_amount || 0), 0);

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
        ${(filters.loan_number || filters.bank_id) ? `
        <div style="margin-bottom: 15px; padding: 8px; background-color: #f8f9fa; border-radius: 4px; font-size: 10px;">
          <p style="margin: 0; font-weight: bold;">${isBanglaMode ? "ফিল্টার তথ্য:" : "Filter Information:"}</p>
          ${filters.loan_number ? `<p style="margin: 2px 0;">• ${isBanglaMode ? "ঋণ নম্বর" : "Loan Number"}: ${filters.loan_number}</p>` : ''}
          ${filters.bank_id ? `<p style="margin: 2px 0;">• ${isBanglaMode ? "ব্যাংক" : "Bank"}: ${filters.bank_id}</p>` : ''}
        </div>
        ` : ''}

        <!-- Table -->
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px; table-layout: fixed;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 8%;">${isBanglaMode ? "ক্রমিক" : "SL"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 15%;">${isBanglaMode ? "ঋণ নম্বর" : "Loan Number"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 18%;">${isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"}</th>
              <th style="padding: 4px; text-align: right; border: 1px solid #ddd; width: 12%;">${isBanglaMode ? "ঋণের পরিমাণ" : "Loan Amount"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd; width: 12%;">${isBanglaMode ? "বরাদ্দের তারিখ" : "Allocation Date"}</th>
            </tr>
          </thead>
          <tbody>
            ${pdfData.map((loan, index) => `
              <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 8%;">${isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 15%; word-wrap: break-word;">${loan?.loan_number || (isBanglaMode ? "এন/এ" : "N/A")}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 18%; word-wrap: break-word;">${(loan?.bank_name || (isBanglaMode ? "এন/এ" : "N/A")).substring(0, 20)}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: right; width: 12%;">${isBanglaMode ? convertToBengaliNumbers(parseFloat(loan?.loan_amount || 0).toLocaleString()) : parseFloat(loan?.loan_amount || 0).toLocaleString()}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center; width: 12%;">${isBanglaMode ? convertToBengaliNumbers(formatDateForDisplay(loan?.loan_allocation_date)) : formatDateForDisplay(loan?.loan_allocation_date)}</td>
              </tr>`).join("")}
          </tbody>
          <tfoot>
            <tr style="background-color: #e9e9e9; font-weight: bold;">
              <td colspan="3" style="text-align: center; padding: 6px; border: 1px solid #ddd;">${isBanglaMode ? "মোট ঋণের পরিমাণ" : "TOTAL LOAN AMOUNT"}</td>
              <td style="padding: 6px; text-align: right; border: 1px solid #ddd; color: #155724;">${isBanglaMode ? convertToBengaliNumbers(totalLoanAmount.toLocaleString()) : totalLoanAmount.toLocaleString()}</td>
              <td style="text-align: center; padding: 6px; border: 1px solid #ddd;">${isBanglaMode ? "মোট ঋণ" : "TOTAL LOANS"}: ${isBanglaMode ? convertToBengaliNumbers(pdfData.length) : pdfData.length}</td>
            </tr>
          </tfoot>
        </table>

        <!-- Footer Info -->
        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div>
            <p style="margin: 0; font-weight: bold;">
              ${isBanglaMode ? "মোট ঋণ:" : "Total Loans:"} ${isBanglaMode ? convertToBengaliNumbers(pdfData.length) : pdfData.length}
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
        title: isBanglaMode ? "ঋণ বরাদ্দ রিপোর্ট" : "Loan Allocation Report",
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
        filename: `loan-allocation-report-${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}.pdf`,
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
  const fetchLoanNumbersByBank = async (token, bankId) => {
    if (!bankId) { setLoanNumberOptions([]); return; }
    try {
      const response = await axios.get("/api/auth/account/loan/get_all_loan", {
        params: { bank_id: bankId, status: "active", page: 1, limit: 1000 },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.data)) {
        const options = response.data.data.map(loan => ({ value: loan.id, label: loan.loan_number }));
        setLoanNumberOptions(options);
      }
    } catch (error) {
      console.error("Error fetching loan numbers:", error);
    }
  };

  const fetchStatusOptions = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/account/loan/allocation?type=status",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        const options = response.data.data.map((status) => ({
          value: status,
          label: status.charAt(0).toUpperCase() + status.slice(1),
        }));
        setStatusOptions(options);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      setError(error);
      console.error(
        "Error fetching status options:",
        error.response || error.message
      );
    }
  };

  const fetchLoanAllocations = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/account/loan/loan_allocation", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && response.data.success && Array.isArray(response.data.data)) {
        setAllLoanAllocationList(response.data.data);
        setTotalPages(Math.ceil((response.data.data[0]?.total || 0) / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
        setAllLoanAllocationList([]);
      }
    } catch (error) {
      console.error(
        "Error fetching loan allocations:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch loan allocations");
    } finally {
      setLoading(false);
    }
  };
  const fetchBankAccounts = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/account/other_income?type=bank_account",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        setBankAccounts(response.data.data);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching bank accounts:",
        error.response || error.message
      );
    }
  };
  // getting Offices List
  useEffect(() => {
    console.log("useEffect triggered, token:", token);
    if (!token) return;
    console.log("Fetching data now...");
  }, [token]);
  // Fetch the operator data
  const getTodayDate = () => {
    if (!isClient) return "";
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const handleAddLoanAllocation = () => {
    setNewLoanAllocation({
      loan_id: "",
      loan_number: "",
      loan_allocation_date: getTodayDate(),
      loan_amount: "",
      updated_by: userId,
      created_by: userId,
    });
    setSelectedBankId(null);
    setIsAdding(true);
    setIsModalOpen(true);
    setShowForm(true);
    setRequiredFildMessage("");
  };

  const handleChange = (e, name) => {
    if (e?.target) {
      // For regular inputs (text, date, etc.)
      const { name, value } = e.target;
      setNewLoanAllocation((prevState) => ({
        ...prevState,
        [name]: value,
      }));
      // if (true) {
      //   calculateTotalPayableAmount();
      // }
    } else {
      // For React-Select
      setNewLoanAllocation((prevState) => ({
        ...prevState,
        [name]: e ? e.value : "", // Handle clearing selection
      }));
    }
  };
  const handleSelectChange = (selectedOption, actionMeta) => {
    const { name } = actionMeta;
    setNewLoanAllocation((prevState) => ({
      ...prevState,
      [name]: selectedOption ? selectedOption.value : "",
    }));
  };

  const handleSaveOrUpdateLoanAllocation = async () => {
    // Validate required fields
    const requiredFields = [
      'loan_id', 'loan_number', 'loan_amount', 'loan_allocation_date'
    ];
    const invalids = requiredFields.filter(field => !newLoanAllocation[field]);
    setInvalidFields(invalids);
    if (invalids.length > 0) {
      return;
    }

    setLoading(true);

    try {
      const requestData = {
        loan_id: newLoanAllocation.loan_id,
        loan_number: newLoanAllocation.loan_number,
        loan_amount: newLoanAllocation.loan_amount,
        loan_allocation_date: newLoanAllocation.loan_allocation_date,
        updated_by: newLoanAllocation.updated_by,
        created_by: newLoanAllocation.created_by,
      };

      if (isAdding) {
        requestData.created_by = userId;
        requestData.updated_by = userId;
      } else {
        requestData.updated_by = userId;
      }

      const url = isAdding
        ? "/api/auth/account/loan/loan_allocation"
        : `/api/auth/account/loan/loan_allocation?id=${editLoanAllocationId}`;
      const method = isAdding ? "post" : "patch";

      // Make the request using axios with JSON content
      const resResult = await axios({
        method, // HTTP method (GET, POST, PUT, DELETE, etc.)
        url, // The URL you're making the request to
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json", // Set content type to JSON
        },
        data: JSON.stringify(requestData), // Send data as a JSON string
      });

      // Handle the response based on the result
      if (resResult.status === 200 && resResult.data.success === true) {
        // Refetch loan allocations and reset state
        await fetchLoanAllocations(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isBanglaMode
            ? isAdding
              ? "ঋণ বরাদ্দ সফলভাবে সংরক্ষণ করা হয়েছে!"
              : "ঋণ বরাদ্দ সফলভাবে আপডেট করা হয়েছে!"
            : isAdding
            ? "Loan Allocation added successfully!"
            : "Loan Allocation updated successfully!"
        );
        setIsModalOpen(false);
        setShowForm(false);
        setEditLoanAllocationId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving Loan Allocation:", error);
      setFeedbackMessage(
        `Failed to save Loan Allocation: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFactory = async (id) => {
    if (!window.confirm("Are you sure you want to delete this Factory?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/account/loan/loan_allocation?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchLoanAllocations(token, currentPage);
      setFeedbackMessage("Factory deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Factory: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditLoanAllocation = (data) => {
    const toPlainNumber = (v) => {
      if (v === "" || v === null || v === undefined) return "";
      const n = parseFloat(v);
      return isNaN(n) ? "" : n.toString();
    };
    setNewLoanAllocation({
      loan_id: data.loan_id || "",
      loan_number: data.loan_number || "",
      loan_allocation_date: data.loan_allocation_date ? data.loan_allocation_date.split("T")[0] : "",
      loan_amount: toPlainNumber(data.loan_amount),
      updated_by: userId,
      created_by: userId,
    });
    setSelectedBankId(data.bank_id || null);
    setEditLoanAllocationId(data.id);
    setInvalidFields([]);
    setFeedbackMessage("");
    setIsAdding(false);
    setIsModalOpen(true);
    setShowForm(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredLoanAllocation = allLoanAllocationList.filter(
    (loanAllocation) => {
      const { loan_number, bank_id } = filters;
      console.log("filter list ", filters);
      // Convert `office_id` and `operator_id` to numbers before comparison
      // const filterBankId = bank_id ? Number(bank_id) : null;
      return (
        // Filter by name (case-insensitive)
        (!loan_number ||
          loanAllocation.loan_number
            .toLowerCase()
            .includes(loan_number.toLowerCase())) &&
        // Filter by operator_id (make sure both values are numbers for comparison)
        (!bank_id ||
          loanAllocation.bank_name
            .toLowerCase()
            .includes(bank_id.toLowerCase()))
      );
    }
  );

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_loan_allocation_page", page);
    setCurrentPage(page);
    fetchLoanAllocations(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };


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
          {isBanglaMode
            ? "ঋণ বরাদ্দ ব্যবস্থাপনা"
            : "Loan Allocation Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="text"
              name="loan_number"
              placeholder={
                isBanglaMode ? "ঋণ নম্বর দিয়ে খুঁজুন" : "Filter by Loan Number"
              }
              value={filters.loan_number}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

            <select
              name="bank_id"
              value={filters.bank_id}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode ? "ব্যাংক দিয়ে খুঁজুন" : "Filter by Bank"}
              </option>
              {bankAccounts.map((bank) => (
                <option key={bank.id} value={bank.account_name}>
                  {bank.account_name}
                </option>
              ))}
            </select>

            <button
              onClick={handleDownloadPDF}
              className="bg-blue-500 text-white px-4 py-2 rounded h-10 hover:bg-blue-600 transition-colors whitespace-nowrap"
            >
              {isBanglaMode ? "প্রিন্ট PDF" : "Print PDF"}
            </button>
          {canAdd && <button
            onClick={handleAddLoanAllocation}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "ঋণ বরাদ্দ যুক্ত করুন" : "Add Loan Allocation"}
          </button>}
        </div>

        <div className="w-11/12 max-w-7xl mb-4">
          {showForm && (
            <div className="rounded-xl bg-white p-5 shadow-sm border border-gray-200">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">
                    {isBanglaMode ? "নতুন ঋণ বরাদ্দ" : "New Loan Allocation"}
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    {isBanglaMode
                      ? "এই বোতামটি ক্লিক করলে নতুন ঋণ বরাদ্দের ফর্ম খুলবে।"
                      : "Click the button to open the new loan allocation form."}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowForm(false);
                    setIsModalOpen(false);
                  }}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  {isBanglaMode ? "ফর্ম লুকান" : "Hide Form"}
                </button>
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-left">
                    {isBanglaMode ? "বরাদ্দের তারিখ" : "Allocation Date"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-left">
                    {isBanglaMode ? "ঋণ নম্বর" : "Loan Number"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-center">
                    {isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-center">
                    {isBanglaMode ? "ঋণের পরিমাণ" : "Loan Amount"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-center">
                    {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredLoanAllocation.map((loan_allocation, index) => (
                  <tr
                    key={index}
                    className={`border-t hover:bg-gray-50 ${
                      index % 2 === 0 ? "bg-gray-100" : "bg-white"
                    }`}
                  >
                    <td className="py-2 px-6 text-left">
                      {loan_allocation?.loan_allocation_date ? formatDateForDisplay(loan_allocation.loan_allocation_date) : (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-6 text-left">
                      {loan_allocation?.loan_number || (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-6 text-center">
                      {loan_allocation?.bank_name || (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-6 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(Number(loan_allocation?.loan_amount || 0).toLocaleString())
                        : Number(loan_allocation?.loan_amount || 0).toLocaleString()
                      }
                    </td>
                    <td className="py-2 px-6 text-center">
                      {loan_allocation?.created_by_name || (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-6 text-right">
                      <div className="flex justify-center space-x-1">
                        {canEdit && <button
                          onClick={() =>
                            loan_allocation.loan_status !== "close" && handleEditLoanAllocation(loan_allocation)
                          }
                          disabled={loan_allocation.loan_status === "close"}
                          title={loan_allocation.loan_status === "close" ? (isBanglaMode ? "লোন বন্ধ" : "Loan Closed") : "Update"}
                          className={`p-1 rounded ${loan_allocation.loan_status === "close" ? "text-gray-400 cursor-not-allowed" : "text-yellow-600 hover:bg-yellow-100"}`}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                          </svg>
                        </button>}
                        {canDelete && <button
                          onClick={() =>
                            loan_allocation.loan_status !== "close" && handleDeleteFactory(loan_allocation.id)
                          }
                          disabled={loan_allocation.loan_status === "close"}
                          title={loan_allocation.loan_status === "close" ? (isBanglaMode ? "লোন বন্ধ" : "Loan Closed") : "Delete"}
                          className={`p-1 rounded ${loan_allocation.loan_status === "close" ? "text-gray-400 cursor-not-allowed" : "text-red-600 hover:bg-red-100"}`}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>}
                        <button
                          onClick={() => {
                            const params = new URLSearchParams({
                              loan_allocation_date: loan_allocation?.loan_allocation_date || "",
                              loan_number: loan_allocation?.loan_number || "",
                              bank_name: loan_allocation?.bank_name || "",
                              loan_amount: loan_allocation?.loan_amount ?? "",
                            });
                            window.open(`/module/account/loan/allocation/view?${params.toString()}`, "_blank");
                          }}
                          title={isBanglaMode ? "বিস্তারিত দেখুন" : "View Details"}
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl relative flex flex-col max-h-[90vh] animate-fadeIn">

            {/* Modal Header */}
            <div className="flex items-center justify-center relative px-6 py-4 bg-white border-b border-gray-200 rounded-t-2xl flex-shrink-0">
              <h2 className="text-lg font-bold text-gray-800 tracking-wide text-center">
                {isBanglaMode
                  ? isAdding ? "ঋণ বরাদ্দ যোগ করুন" : "ঋণ বরাদ্দ সম্পাদনা করুন"
                  : isAdding ? "Add Loan Allocation" : "Edit Loan Allocation"}
              </h2>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setShowForm(false);
                }}
                className="absolute right-4 text-gray-400 hover:text-red-500 text-2xl font-bold transition-colors duration-200 focus:outline-none leading-none"
                aria-label="Close modal"
              >
                ✖
              </button>
            </div>

            {/* Form Body */}
            <div className="overflow-y-auto px-6 py-5 flex-1">
              <form autoComplete="off" className="flex flex-col gap-4">

                {/* Allocation Date */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {isBanglaMode ? "বরাদ্দের তারিখ" : "Allocation Date"} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="loan_allocation_date"
                    value={newLoanAllocation.loan_allocation_date || ""}
                    onChange={handleChange}
                    className={`border h-9 w-full text-sm px-3 rounded-lg bg-white focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all ${invalidFields.includes('loan_allocation_date') ? 'border-red-500' : 'border-gray-300'}`}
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
                    isSearchable isClearable
                    className="w-full text-sm"
                    classNamePrefix="select"
                    placeholder={isBanglaMode ? "ব্যাংক নির্বাচন করুন" : "Select Bank"}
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
                    maxMenuHeight={200}
                  />
                </div>

                {/* Loan Number - dropdown */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {isBanglaMode ? "ঋণ নম্বর" : "Loan Number"} <span className="text-red-500">*</span>
                  </label>
                  <Select
                    value={
                      newLoanAllocation.loan_number
                        ? { value: newLoanAllocation.loan_id, label: newLoanAllocation.loan_number }
                        : null
                    }
                    onChange={(option) => {
                      setNewLoanAllocation(prev => ({
                        ...prev,
                        loan_id: option ? option.value : "",
                        loan_number: option ? option.label : "",
                      }));
                    }}
                    options={loanNumberOptions}
                    isSearchable isClearable
                    className="w-full text-sm"
                    classNamePrefix="select"
                    placeholder={isBanglaMode ? "ঋণ নম্বর নির্বাচন করুন" : "Select Loan Number"}
                    noOptionsMessage={() => isBanglaMode ? "কোনো ঋণ নম্বর পাওয়া যায়নি" : "No loan numbers available"}
                    styles={{
                      control: (base, state) => ({
                        ...base,
                        minHeight: '2.25rem', height: '2.25rem', borderRadius: '0.5rem',
                        borderColor: invalidFields.includes('loan_id') ? '#ef4444' : state.isFocused ? '#60a5fa' : '#d1d5db',
                        boxShadow: state.isFocused ? '0 0 0 2px #bfdbfe' : 'none',
                      }),
                      menu: base => ({ ...base, zIndex: 9999 }),
                      menuPortal: base => ({ ...base, zIndex: 9999 }),
                    }}
                    menuPortalTarget={typeof window !== 'undefined' ? document.body : null}
                    menuPosition="fixed"
                    maxMenuHeight={200}
                  />
                </div>

                {/* Loan Amount */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {isBanglaMode ? "ঋণের পরিমাণ" : "Loan Amount"} <span className="text-red-500">*</span>
                  </label>
                  <MultiLangNumberInput
                    name="loan_amount"
                    placeholder={isBanglaMode ? "ঋণের পরিমাণ" : "Loan Amount"}
                    value={newLoanAllocation.loan_amount}
                    onChange={handleChange}
                    className={`border h-9 w-full text-sm px-3 rounded-lg bg-white focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all ${invalidFields.includes('loan_amount') ? 'border-red-500' : 'border-gray-300'}`}
                    allowDecimals allowNegative={false}
                    enabledLanguages={['bn', 'en']}
                    preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                  />
                </div>

                {/* Validation error */}
                {invalidFields.length > 0 && (
                  <div className="text-red-600 text-xs bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {isBanglaMode ? "অনুগ্রহ করে সকল প্রয়োজনীয় ফিল্ড পূরণ করুন।" : "Please fill in all required fields."}
                  </div>
                )}

              </form>
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl flex-shrink-0">
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setShowForm(false);
                }}
                className="bg-white border border-gray-300 text-gray-700 px-5 py-2 rounded-lg hover:bg-gray-100 focus:outline-none transition-all duration-200 text-sm font-medium"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleSaveOrUpdateLoanAllocation}
                className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-400 transition-all duration-200 text-sm font-medium shadow"
              >
                {isBanglaMode ? isAdding ? "সংরক্ষণ করুন" : "আপডেট" : isAdding ? "Save" : "Update"}
              </button>
            </div>

          </div>
        </div>
      )}
      {/* Add animation for modal fade-in */}
      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(40px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s cubic-bezier(0.4,0,0.2,1) both;
        }
        .Select__menu, .select__menu, .css-26l3qy-menu, .css-1nmdiq5-menu {
          max-height: 200px !important;
          overflow-y: auto !important;
          z-index: 99999 !important;
        }
      `}</style>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default LoanAllocation;
