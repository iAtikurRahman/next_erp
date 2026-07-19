"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";
import * as XLSX from "xlsx";

const BankBalance = () => {
  // Function to convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (number) => {
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return number.toString().replace(/\d/g, digit => bengaliDigits[digit]);
  };

  const [withdrawals, setWithdrawals] = useState([]);
  const [filters, setFilters] = useState({
    account_name: "",
    branch_name: "",
  });
  const [newWithdrawals, setNewWithdrawals] = useState({
    from_bank_id: "",
    to_bank_id: "",
    amount: "",
    remarks: "",
    updated_by: "",
    created_by: "",
  });

  // Dropdown and Bank Selection States
  const [fromBankDropdownOpen, setFromBankDropdownOpen] = useState(false);
  const [toBankDropdownOpen, setToBankDropdownOpen] = useState(false);
  const [fromBankSearch, setFromBankSearch] = useState("");
  const [toBankSearch, setToBankSearch] = useState("");
  const [fromBanks, setFromBanks] = useState([]);
  const [toBanks, setToBanks] = useState([]);

  // Other existing states
  const [editWithdrawalsId, setEditWithdrawalsId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_bank_balance_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_bank_balance_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "bank_balance");
  const [userId, setUserId] = useState(null);
  const [cardTotal, setCardTotal] = useState(0);

  // Fetch Banks with Search Functionality
  const fetchBanks = async (searchTerm = "") => {
    try {
      const response = await axios.get("/api/auth/account/bank", {
        params: {
          page: 1,
          account_name: searchTerm,
        },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && Array.isArray(response.data.banks)) {
        return response.data.banks;
      }
      return [];
    } catch (error) {
      console.error("Error fetching banks:", error);
      return [];
    }
  };

  // Handle From Bank Dropdown
  const handleFromBankDropdown = async () => {
    setFromBankDropdownOpen(!fromBankDropdownOpen);
    if (!fromBanks.length) {
      const banks = await fetchBanks();
      setFromBanks(banks);
    }
  };

  // Handle To Bank Dropdown
  const handleToBankDropdown = async () => {
    setToBankDropdownOpen(!toBankDropdownOpen);
    if (!toBanks.length) {
      const banks = await fetchBanks();
      setToBanks(banks);
    }
  };

  // Search From Banks
  const handleFromBankSearch = async (e) => {
    const searchTerm = e.target.value;
    setFromBankSearch(searchTerm);

    const filteredBanks = await fetchBanks(searchTerm);
    setFromBanks(filteredBanks);
  };

  // Search To Banks
  const handleToBankSearch = async (e) => {
    const searchTerm = e.target.value;
    setToBankSearch(searchTerm);

    const filteredBanks = await fetchBanks(searchTerm);
    setToBanks(filteredBanks);
  };

  // Select From Bank
  const selectFromBank = (bank) => {
    setNewWithdrawals((prev) => ({
      ...prev,
      from_bank_id: bank.id,
    }));
    setFromBankSearch(bank.account_name);
    setFromBankDropdownOpen(false);
  };

  // Select To Bank
  const selectToBank = (bank) => {
    setNewWithdrawals((prev) => ({
      ...prev,
      to_bank_id: bank.id,
    }));
    setToBankSearch(bank.account_name);
    setToBankDropdownOpen(false);
  };

  // Modal Bank Selection Dropdown Component
  const BankDropdown = ({
    isOpen,
    onToggle,
    banks,
    searchTerm,
    onSearchChange,
    onSelectBank,
    placeholder,
  }) => (
    <div className="relative w-full">
      <div
        onClick={onToggle}
        className="w-full border border-gray-300 rounded p-3 cursor-pointer"
      >
        {searchTerm || placeholder}
      </div>

      {isOpen && (
        <div className="absolute z-10 w-full bg-white border border-gray-300 rounded mt-1 shadow-lg">
          <input
            type="text"
            placeholder="Search banks..."
            value={searchTerm}
            onChange={onSearchChange}
            className="w-full p-2 border-b border-gray-300"
          />

          <ul className="max-h-60 overflow-y-auto">
            {banks.map((bank) => (
              <li
                key={bank.id}
                onClick={() => onSelectBank(bank)}
                className="p-2 hover:bg-gray-100 cursor-pointer"
              >
                {bank.account_name}
              </li>
            ))}
            {banks.length === 0 && (
              <li className="p-2 text-gray-500">No banks found</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );

  // useEffect for local storage and initial setup
  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
  }, []);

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
    if (!feedbackMessage) return;

    const successMessages = [
      "PDF exported successfully",
      "XLSX exported successfully",
      "PDF সফলভাবে এক্সপোর্ট হয়েছে",
      "XLSX সফলভাবে এক্সপোর্ট হয়েছে",
    ];

    const shouldAutoHide = successMessages.some((message) =>
      feedbackMessage.includes(message)
    );

    if (!shouldAutoHide) return;

    const timer = setTimeout(() => {
      setFeedbackMessage("");
    }, 1800);

    return () => clearTimeout(timer);
  }, [feedbackMessage]);

  // Effect to fetch withdrawals when token, currentPage, or filters change
  useEffect(() => {
    if (token) {
      fetchSuppliers(token, currentPage);
      fetchCardTotalAmount(token);
    }
  }, [token, currentPage, filters]);

  const fetchCardTotalAmount = async (token) => {
    try {
      const params = {
        total_only: "true",
        ...(filters.account_name && { account_name: filters.account_name }),
        ...(filters.branch_name && { branch_name: filters.branch_name }),
      };
      const response = await axios.get("/api/auth/account/bank_balance", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && response.data.success) {
        setCardTotal(Number(response.data.grand_total || 0));
      }
    } catch (error) {
      console.error("Error fetching card total:", error);
    }
  };

  const fetchSuppliers = async (token, currentPage) => {
    setLoading(true);
    try {
      const params = {
        page: currentPage,
        ...(filters.account_name && { account_name: filters.account_name }),
        ...(filters.branch_name && { branch_name: filters.branch_name }),
      };

      const response = await axios.get("/api/auth/account/bank_balance", {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        console.log("Fetched withdrawals:", response.data.data);
        setWithdrawals(response.data.data);
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching withdrawals:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch withdrawals");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveWithdrawal = async () => {
    setFeedbackMessage("");

    // Validation checks
    if (
      !newWithdrawals.from_bank_id ||
      !newWithdrawals.to_bank_id ||
      !newWithdrawals.amount
    ) {
      setFeedbackMessage(
        "Source Bank, Destination Bank, and Amount are required."
      );
      return;
    }

    setLoading(true);

    try {
      // Prepare data as JSON instead of FormData
      const withdrawalData = {
        from_bank_id: newWithdrawals.from_bank_id,
        to_bank_id: newWithdrawals.to_bank_id,
        amount: newWithdrawals.amount,
        remarks: newWithdrawals.remarks,
      };

      const url = isAdding
        ? "/api/auth/account/bank_transfer"
        : `/api/auth/account/bank_transfer?id=${editWithdrawalsId}`;
      const method = isAdding ? "post" : "put";

      // Add user-specific data (created_by or updated_by) based on method
      if (method === "post") {
        withdrawalData.created_by = userId;
      } else {
        withdrawalData.updated_by = userId;
      }

      // Make the API request with JSON body
      const resResult = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json", // Use JSON content type
        },
        data: withdrawalData, // Sending the data as JSON
      });

      if (resResult.status === 200 && resResult.data.success === true) {
        await fetchSuppliers(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Bank Transfer added successfully!"
            : "Bank Transfer updated successfully!"
        );

        setTimeout(() => {
          setIsModalOpen(false);
          setEditWithdrawalsId(null);
          setIsAdding(false);
          setFeedbackMessage("");
        }, 150);
      } else {
        setFeedbackMessage(resResult.data.message);
      }
    } catch (error) {
      setFeedbackMessage(
        `Failed to save bank transfer: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setNewWithdrawals((prevState) => ({
      ...prevState,
      [name]: files ? files[0] : value,
    }));
  };

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value,
    });
    setCurrentPage(1);
  };

  const fetchAllFilteredRows = async () => {
    if (!token) return [];

    const allRows = [];
    let page = 1;
    const pageSize = 10;

    while (true) {
      const params = {
        page,
        ...(filters.account_name && { account_name: filters.account_name }),
        ...(filters.branch_name && { branch_name: filters.branch_name }),
      };

      const response = await axios.get("/api/auth/account/bank_balance", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      const rows = Array.isArray(response?.data?.data) ? response.data.data : [];
      allRows.push(...rows);

      if (rows.length < pageSize) break;
      page += 1;
      if (page > 200) break;
    }

    return allRows;
  };

  const handleDownloadPDF = async () => {
    try {
      setFeedbackMessage(isBanglaMode ? "PDF ডেটা প্রস্তুত হচ্ছে..." : "Preparing PDF data...");
      const rows = await fetchAllFilteredRows();

      if (!rows.length) {
        setFeedbackMessage(isBanglaMode ? "PDF এক্সপোর্টের জন্য কোনো ডেটা নেই" : "No data available for PDF export");
        return;
      }

      const tableRows = rows.map((row, index) => {
        const sl = isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1;
        const balance = isBanglaMode
          ? convertToBengaliNumbers(row?.remaining_balance ?? 0)
          : (row?.remaining_balance ?? 0);
        return `
          <tr style="background:${index % 2 === 0 ? "#f9fafb" : "#ffffff"}">
            <td style="border:1px solid #ccc;padding:6px;text-align:center">${sl}</td>
            <td style="border:1px solid #ccc;padding:6px">${row?.account_name || "N/A"}</td>
            <td style="border:1px solid #ccc;padding:6px">${row?.branch_name || "N/A"}</td>
            <td style="border:1px solid #ccc;padding:6px">${row?.account_type || "N/A"}</td>
            <td style="border:1px solid #ccc;padding:6px;text-align:right">${balance}</td>
          </tr>`;
      }).join("");

      const htmlContent = `
        <html>
          <head>
            <meta charset="UTF-8"/>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; font-size: 12px; }
              h2 { margin-bottom: 12px; font-size: 16px; }
              table { width: 100%; border-collapse: collapse; }
              th { background: #3b82f6; color: #fff; border: 1px solid #ccc; padding: 7px; }
            </style>
          </head>
          <body>
            <h2>${isBanglaMode ? "ব্যাংক ব্যালেন্স রিপোর্ট" : "Bank Balance Report"}</h2>
            <table>
              <thead>
                <tr>
                  <th>${isBanglaMode ? "ক্রমিক" : "SL"}</th>
                  <th>${isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"}</th>
                  <th>${isBanglaMode ? "শাখার নাম" : "Branch Name"}</th>
                  <th>${isBanglaMode ? "অ্যাকাউন্টের ধরন" : "Account Type"}</th>
                  <th>${isBanglaMode ? "ব্যালেন্স" : "Balance"}</th>
                </tr>
              </thead>
              <tbody>${tableRows}</tbody>
            </table>
          </body>
        </html>`;

      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
      }
      setFeedbackMessage(isBanglaMode ? "PDF সফলভাবে এক্সপোর্ট হয়েছে" : "PDF exported successfully");
    } catch (error) {
      console.error("PDF export error:", error);
      setFeedbackMessage(isBanglaMode ? "PDF এক্সপোর্ট ব্যর্থ হয়েছে" : "Failed to export PDF");
    }
  };

  const handleDownloadXLSX = async () => {
    try {
      setFeedbackMessage(isBanglaMode ? "XLSX ডেটা প্রস্তুত হচ্ছে..." : "Preparing XLSX data...");
      const rows = await fetchAllFilteredRows();

      if (!rows.length) {
        setFeedbackMessage(isBanglaMode ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই" : "No data available for XLSX export");
        return;
      }

      const exportRows = rows.map((row, index) => ({
        [isBanglaMode ? "ক্রমিক" : "SL"]: index + 1,
        [isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"]: row?.account_name || "N/A",
        [isBanglaMode ? "শাখার নাম" : "Branch Name"]: row?.branch_name || "N/A",
        [isBanglaMode ? "অ্যাকাউন্টের ধরন" : "Account Type"]: row?.account_type || "N/A",
        [isBanglaMode ? "ব্যালেন্স" : "Balance"]: row?.remaining_balance ?? 0,
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        isBanglaMode ? "ব্যাংক ব্যালেন্স" : "Bank Balance"
      );

      const now = new Date();
      const filename = `bank-balance-report-${now.getFullYear()}-${String(
        now.getMonth() + 1
      ).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.xlsx`;
      XLSX.writeFile(workbook, filename);
      setFeedbackMessage(isBanglaMode ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে" : "XLSX exported successfully");
    } catch (error) {
      console.error("XLSX export error:", error);
      setFeedbackMessage(isBanglaMode ? "XLSX এক্সপোর্ট ব্যর্থ হয়েছে" : "Failed to export XLSX");
    }
  };

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_bank_balance_page", page);
    setCurrentPage(page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  const handleViewSale = async (sale) => {
    // Redirect to the PDF view page with the sale ID
    window.location.href = `/module/account/bank_balance/${sale.id}`;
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
          {isBanglaMode ? "ব্যাংক ট্রান্সফার" : "Bank Balance"}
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
            name="account_name"
            placeholder={isBanglaMode ? "ব্যাংকের নাম দিয়ে ছাঁকুন" : "Filter by Bank Name"}
            value={filters.account_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="text"
            name="branch_name"
            placeholder={isBanglaMode ? "শাখার নাম দিয়ে ছাঁকুন" : "Filter by Branch Name"}
            value={filters.branch_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <button
            onClick={handleDownloadPDF}
            className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "পিডিএফ" : "PDF"}
          </button>
          <button
            onClick={handleDownloadXLSX}
            className="bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600 transition-colors h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "এক্সেল" : "XLSX"}
          </button>
        </div>

        {/* Total Balance Card */}
        <div className="w-11/12 max-w-7xl mb-4">
          <div className="bg-white rounded-lg shadow p-4 flex items-center justify-center gap-2 text-center">
            <span className="font-semibold text-gray-700">{isBanglaMode ? "মোট ব্যালেন্স:" : "Total Balance:"}</span>
            <span className="text-xl font-bold text-blue-600">
              {isBanglaMode ? convertToBengaliNumbers(cardTotal.toLocaleString()) : cardTotal.toLocaleString()}
            </span>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="py-2 px-4 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                    <th className="py-2 px-4 text-left">{isBanglaMode ? "ব্যাংকের নাম" : "Bank Name"}</th>
                    <th className="py-2 px-4 text-left">{isBanglaMode ? "শাখার নাম" : "Branch Name"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "অ্যাকাউন্টের ধরন" : "Account Type"}</th>
                    <th className="py-2 px-4 text-right">{isBanglaMode ? "ব্যালেন্স" : "Balance"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.map((item, index) => (
                    <tr key={index} className="border-t hover:bg-gray-50">
                      <td className="py-2 px-4">{isBanglaMode ? convertToBengaliNumbers((currentPage - 1) * 10 + index + 1) : (currentPage - 1) * 10 + index + 1}</td>
                      <td className="py-2 px-4">{item?.account_name || "N/A"}</td>
                      <td className="py-2 px-4">{item?.branch_name || "N/A"}</td>
                      <td className="py-2 px-4 text-center">{item?.account_type || "N/A"}</td>
                      <td className="py-2 px-4 text-right">{isBanglaMode ? convertToBengaliNumbers(item?.remaining_balance ?? 0) : (item?.remaining_balance ?? 0)}</td>
                      <td className="py-2 px-4 text-center">
                        <button
                          onClick={() => handleViewSale(item)}
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                          title={isBanglaMode ? "বিবরণ দেখুন" : "View Details"}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => {
                setIsModalOpen(false);
                setFeedbackMessage("");
              }}
              className="absolute top-2 right-4 text-2xl text-red-600 hover:text-gray-800 focus:outline-none"
            >
              &times;
            </button>

            <h2 className="text-3xl font-semibold mb-8 text-center text-gray-800">
              {isAdding ? "Add Bank Transfer" : "Edit Bank Transfer"}
            </h2>

            {feedbackMessage && (
              <div
                className={`
                mb-4 p-4 rounded-lg text-center font-semibold 
                ${
                  feedbackMessage.includes("successfully")
                    ? "bg-green-100 text-green-800"
                    : "bg-red-100 text-red-800"
                }
              `}
              >
                {feedbackMessage}
              </div>
            )}

            <form autoComplete="off" className="space-y-6">
              {/* From Bank Dropdown */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  From Bank
                </label>
                <div className="w-2/3">
                  <BankDropdown
                    isOpen={fromBankDropdownOpen}
                    onToggle={handleFromBankDropdown}
                    banks={fromBanks}
                    searchTerm={fromBankSearch}
                    onSearchChange={handleFromBankSearch}
                    onSelectBank={selectFromBank}
                    placeholder="Select From Bank"
                  />
                </div>
              </div>

              {/* Amount Input */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  Amount:
                </label>
                <input
                  type="number"
                  name="amount"
                  placeholder="Amount"
                  value={newWithdrawals?.amount || ""}
                  onChange={handleChange}
                  className="w-2/3 border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* To Bank Dropdown */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  To Bank
                </label>
                <div className="w-2/3">
                  <BankDropdown
                    isOpen={toBankDropdownOpen}
                    onToggle={handleToBankDropdown}
                    banks={toBanks}
                    searchTerm={toBankSearch}
                    onSearchChange={handleToBankSearch}
                    onSelectBank={selectToBank}
                    placeholder="Select To Bank"
                  />
                </div>
              </div>

              {/* Remarks Input */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  Remarks:
                </label>
                <input
                  type="text"
                  name="remarks"
                  placeholder="Remarks"
                  value={newWithdrawals?.remarks || ""}
                  onChange={handleChange}
                  className="w-2/3 border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-8 space-x-6">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-gray-500"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveWithdrawal}
                className="bg-green-500 hover:bg-green-600 text-white px-6 py-3 rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default BankBalance;
