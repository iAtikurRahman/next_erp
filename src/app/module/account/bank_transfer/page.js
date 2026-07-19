"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";
import MultiLangNumberInput from "../../../_components/MultiLangNumberInput";
import { formatDatePlus6 } from "../../../helper/date_formate";

const BankTransfer = () => {
  const [withdrawals, setWithdrawals] = useState([]);
  const [filters, setFilters] = useState({
    name: "",
    amount: "",
    reason: "",
    date: "",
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
  const [allBanks, setAllBanks] = useState([]); // Store all banks
  const [fromBanks, setFromBanks] = useState([]);
  const [toBanks, setToBanks] = useState([]);

  // Other existing states
  const [editWithdrawalsId, setEditWithdrawalsId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_bank_transfer_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_bank_transfer_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "bank_transfer");
  const [userId, setUserId] = useState(null);
  const [accessRole, setAccessRole] = useState("");
  const [pendingActionIds, setPendingActionIds] = useState([]);

  // Fetch All Banks (without search parameter)
  const fetchAllBanks = async () => {
    try {
      const response = await axios.get("/api/auth/account/bank", {
        params: {
          fetchAll: "true", // Request all banks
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

  // Filter banks based on search term (client-side filtering)
  const filterBanks = (banks, searchTerm) => {
    if (!searchTerm.trim()) return banks;
    
    const searchLower = searchTerm.toLowerCase().trim();
    
    return banks.filter(bank => {
      // Search in multiple fields to ensure we find the bank
      const accountName = (bank.account_name || '').toLowerCase();
      const bankName = (bank.bank_name || '').toLowerCase();
      const branchName = (bank.branch_name || '').toLowerCase();
      const holderName = (bank.account_holder_name || '').toLowerCase();
      
      // Also check if any field contains the search term
      return accountName.includes(searchLower) ||
             bankName.includes(searchLower) ||
             branchName.includes(searchLower) ||
             holderName.includes(searchLower);
    });
  };

  // Handle From Bank Dropdown
  const handleFromBankDropdown = async () => {
    setFromBankDropdownOpen(!fromBankDropdownOpen);
    if (!allBanks.length) {
      const banks = await fetchAllBanks();
      console.log("Fetched banks data:", banks); // Debug log to see bank structure
      setAllBanks(banks);
      setFromBanks(banks);
    } else {
      // Apply current search filter
      const filtered = filterBanks(allBanks, fromBankSearch);
      setFromBanks(filtered);
    }
  };

  // Handle To Bank Dropdown
  const handleToBankDropdown = async () => {
    setToBankDropdownOpen(!toBankDropdownOpen);
    if (!allBanks.length) {
      const banks = await fetchAllBanks();
      setAllBanks(banks);
      setToBanks(banks);
    } else {
      // Apply current search filter
      const filtered = filterBanks(allBanks, toBankSearch);
      setToBanks(filtered);
    }
  };

  // Search From Banks
  const handleFromBankSearch = (e) => {
    const searchTerm = e.target.value;
    setFromBankSearch(searchTerm);
    
    // Filter banks based on search term
    const filtered = filterBanks(allBanks, searchTerm);
    setFromBanks(filtered);
  };

  // Search To Banks
  const handleToBankSearch = (e) => {
    const searchTerm = e.target.value;
    setToBankSearch(searchTerm);
    
    // Filter banks based on search term
    const filtered = filterBanks(allBanks, searchTerm);
    setToBanks(filtered);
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
            onClick={(e) => e.stopPropagation()} // Prevent dropdown from closing
            onFocus={(e) => e.stopPropagation()} // Prevent dropdown from closing
            className="w-full p-2 border-b border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus // Auto focus when dropdown opens
          />

          <ul className="max-h-60 overflow-y-auto">
            {banks.map((bank) => (
              <li
                key={bank.id}
                onClick={() => onSelectBank(bank)}
                className="p-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100"
              >
                <div className="font-medium">
                  {bank.account_name || bank.bank_name || 'Unknown Bank'}
                </div>
                {bank.branch_name && (
                  <div className="text-sm text-gray-600">
                    Branch: {bank.branch_name}
                  </div>
                )}
                {bank.account_holder_name && (
                  <div className="text-sm text-gray-500">
                    Holder: {bank.account_holder_name}
                  </div>
                )}
              </li>
            ))}
            {banks.length === 0 && (
              <li className="p-2 text-gray-500">
                No banks found for "{searchTerm}"
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );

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

  // useEffect for local storage and initial setup
  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    const savedAccessRole = localStorage.getItem("access_role") || "";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
    setAccessRole(savedAccessRole);

    const savedPendingActions = localStorage.getItem(
      "bank_transfer_pending_actions"
    );
    if (savedPendingActions) {
      try {
        const parsed = JSON.parse(savedPendingActions);
        if (Array.isArray(parsed)) {
          setPendingActionIds(parsed.map((id) => Number(id)).filter(Boolean));
        }
      } catch (error) {
        localStorage.removeItem("bank_transfer_pending_actions");
      }
    }
  }, []);

  // Handle clicking outside dropdown to close it
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if click is outside any dropdown
      if (!event.target.closest('.relative')) {
        setFromBankDropdownOpen(false);
        setToBankDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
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

  // Effect to fetch withdrawals when token, currentPage, or filters change
  useEffect(() => {
    if (token) {
      fetchSuppliers(token, currentPage);
    }
  }, [token, currentPage, filters, pendingActionIds]);

  const fetchSuppliers = async (token, currentPage) => {
    setLoading(true);
    try {
      const params = {
        page: currentPage,
        ...(filters.name && { name: filters.name }),
        ...(filters.amount && { amount: filters.amount }),
        ...(filters.reason && { reason: filters.reason }),
        ...(filters.date && { date: filters.date }),
      };

      const response = await axios.get("/api/auth/account/bank_transfer", {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        console.log("Fetched withdrawals:", response.data.data);
        const rows = response.data.data;

        setWithdrawals(
          rows.map((row) => ({
            ...row,
            ui_action_locked:
              Number(row?.flag) === 1 ||
              pendingActionIds.includes(Number(row?.id)),
          }))
        );
        setTotalPages(Math.ceil(rows[0]?.total / 10));

        const pageFlagMap = new Map(
          rows.map((row) => [Number(row.id), Number(row.flag) === 1])
        );
        const refreshedPendingIds = pendingActionIds.filter((id) => {
          if (!pageFlagMap.has(Number(id))) {
            return true;
          }
          return pageFlagMap.get(Number(id));
        });

        if (refreshedPendingIds.length !== pendingActionIds.length) {
          setPendingActionIds(refreshedPendingIds);
          localStorage.setItem(
            "bank_transfer_pending_actions",
            JSON.stringify(refreshedPendingIds)
          );
        }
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

  const handleAddSupplier = () => {
    setFeedbackMessage("");
    setNewWithdrawals({
      from_bank_id: "",
      to_bank_id: "",
      amount: "",
      remarks: "",
      updated_by: "",
      created_by: "",
    });
    setFromBankSearch("");
    setToBankSearch("");
    setIsAdding(true);
    setIsModalOpen(true);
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
        if (!isAdding && resResult?.data?.approval_pending && Number(editWithdrawalsId)) {
          const updatedPending = Array.from(
            new Set([...pendingActionIds, Number(editWithdrawalsId)])
          );
          setPendingActionIds(updatedPending);
          localStorage.setItem(
            "bank_transfer_pending_actions",
            JSON.stringify(updatedPending)
          );
          setWithdrawals((prev) =>
            prev.map((row) =>
              Number(row.id) === Number(editWithdrawalsId)
                ? { ...row, ui_action_locked: true }
                : row
            )
          );
        }

        await fetchSuppliers(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          resResult?.data?.approval_pending
            ? "Bank Transfer update request sent for approval."
            : isAdding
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
  };

  const handleDeleteSupplier = async (id) => {
    if (!window.confirm("Are you sure you want to delete this bank transfer?"))
      return;

    const isPrivilegedUser =
      accessRole === "Admin" || accessRole === "Super Admin";

    let optimisticLockApplied = false;
    if (!isPrivilegedUser && Number(id)) {
      optimisticLockApplied = true;
      const updatedPending = Array.from(new Set([...pendingActionIds, Number(id)]));
      setPendingActionIds(updatedPending);
      localStorage.setItem(
        "bank_transfer_pending_actions",
        JSON.stringify(updatedPending)
      );
      setWithdrawals((prev) =>
        prev.map((row) =>
          Number(row.id) === Number(id) ? { ...row, ui_action_locked: true } : row
        )
      );
    }

    setLoading(true);
    try {
      const response = await axios.delete(
        `/api/auth/account/bank_transfer?id=${id}&updated_by=${userId}`,
        {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        }
      );

      if (!isPrivilegedUser && response?.data?.approval_pending !== true && Number(id)) {
        const rollbackPending = pendingActionIds.filter(
          (rowId) => Number(rowId) !== Number(id)
        );
        setPendingActionIds(rollbackPending);
        localStorage.setItem(
          "bank_transfer_pending_actions",
          JSON.stringify(rollbackPending)
        );
      }

      await fetchSuppliers(token, currentPage);
      setFeedbackMessage(
        response?.data?.approval_pending
          ? "Bank Transfer delete request sent for approval."
          : "Bank Transfer deleted successfully."
      );
    } catch (error) {
      if (optimisticLockApplied && Number(id)) {
        const rollbackPending = pendingActionIds.filter(
          (rowId) => Number(rowId) !== Number(id)
        );
        setPendingActionIds(rollbackPending);
        localStorage.setItem(
          "bank_transfer_pending_actions",
          JSON.stringify(rollbackPending)
        );
      }

      setFeedbackMessage(
        `Failed to delete bank transfer: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditSupplier = (withdrawal) => {
    setFeedbackMessage("");

    setNewWithdrawals({
      ...withdrawal,
      from_bank_id: withdrawal.from_bank_id,
      to_bank_id: withdrawal.to_bank_id,
    });

    setFromBankSearch(withdrawal.source_bank || "");
    setToBankSearch(withdrawal.destination_bank || "");

    setEditWithdrawalsId(withdrawal.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_bank_transfer_page", page);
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
          {isBanglaMode ? "ব্যাংক ট্রান্সফার" : "Bank Transfer"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="text"
              name="name"
              placeholder={
                isBanglaMode ? "নামের মাধ্যমে ফিল্টার করুন" : "Filter by Name"
              }
              value={filters.name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="number"
              name="amount"
              placeholder={
                isBanglaMode
                  ? "পরিমাণের মাধ্যমে ফিল্টার করুন"
                  : "Filter by Amount"
              }
              value={filters.amount}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="reason"
              placeholder={
                isBanglaMode
                  ? "কারণের মাধ্যমে ফিল্টার করুন"
                  : "Filter by Reason"
              }
              value={filters.reason}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="date"
              name="date"
              placeholder={
                isBanglaMode ? "তারিখের মাধ্যমে ফিল্টার করুন" : "Filter by Date"
              }
              value={filters.date}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          {canAdd && <button
            onClick={handleAddSupplier}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "ট্রান্সফার যোগ করুন" : "Add Transfer"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "তারিখ" : "Date"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "সোর্স ব্যাংক" : "Source Bank"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ" : "Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "গন্তব্য ব্যাংক" : "Destination Bank"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মন্তব্য" : "Remarks"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((withdrawal, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {withdrawal?.created_at
                        ? new Date(formatDatePlus6(withdrawal.created_at)).toLocaleDateString(isBanglaMode ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
                        : (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {withdrawal?.source_bank ||
                        (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(Number(withdrawal?.amount || 0).toLocaleString())
                        : Number(withdrawal?.amount || 0).toLocaleString()
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {withdrawal?.destination_bank ||
                        (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {withdrawal?.remarks || (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {withdrawal?.created_by_name || (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
{/* 
                    <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditSupplier(withdrawal)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteSupplier(withdrawal.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "মুছে ফেলুন" : "Delete"}
                      </button>
                    </td> */}


                     <td className="py-2 px-4 space-x-1 text-right">
                      {withdrawal?.ui_action_locked ? (
                        <div className="justify-center space-x-4">
                          <button
                            title="Update"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-5 w-5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>
                          <button
                            title="Delete"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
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
                          </button>
                        </div>
                      ) : (
                        <div className="justify-center space-x-4">
                          {canEdit && <button
                            onClick={() => handleEditSupplier(withdrawal)}
                            title="Update"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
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
                            onClick={() =>  handleDeleteSupplier(withdrawal.id)}
                            title="Delete"
                            className="p-1 text-red-600 rounded hover:bg-red-100"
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
                                date: withdrawal?.created_at || "",
                                source_bank: withdrawal?.source_bank || "",
                                destination_bank: withdrawal?.destination_bank || "",
                                amount: withdrawal?.amount ?? "",
                                remarks: withdrawal?.remarks || "",
                              });
                              window.open(`/module/account/bank_transfer/view?${params.toString()}`, "_blank");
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
                      )}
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
              {isAdding
                ? isBanglaMode
                  ? "ব্যাংক ট্রান্সফার যোগ করুন"
                  : "Add Bank Transfer"
                : isBanglaMode
                ? "ব্যাংক ট্রান্সফার সম্পাদনা করুন"
                : "Edit Bank Transfer"}
            </h2>

            {feedbackMessage && (
              <div
                className={`mb-4 p-4 rounded-lg text-center font-semibold ${
                  feedbackMessage.includes("successfully")
                    ? "bg-green-100 text-green-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {feedbackMessage}
              </div>
            )}

            <form autoComplete="off" className="space-y-6">
              {/* From Bank Dropdown */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "ফ্রম ব্যাংক" : "From Bank"}
                </label>
                <div className="w-2/3">
                  <BankDropdown
                    isOpen={fromBankDropdownOpen}
                    onToggle={handleFromBankDropdown}
                    banks={fromBanks}
                    searchTerm={fromBankSearch}
                    onSearchChange={handleFromBankSearch}
                    onSelectBank={selectFromBank}
                    placeholder={
                      isBanglaMode
                        ? "ফ্রম ব্যাংক নির্বাচন করুন"
                        : "Select From Bank"
                    }
                  />
                </div>
              </div>

              {/* Amount Input */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "পরিমাণ" : "Amount:"}
                </label>
                <MultiLangNumberInput
                  name="amount"
                  placeholder={isBanglaMode ? "পরিমাণ" : "Amount"}
                  value={newWithdrawals?.amount || ""}
                  onChange={handleChange}
                  className="w-2/3 border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  allowDecimals={true}
                  allowNegative={false}
                  enabledLanguages={['bn', 'en']}
                  preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                />
              </div>

              {/* To Bank Dropdown */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "টু ব্যাংক" : "To Bank"}
                </label>
                <div className="w-2/3">
                  <BankDropdown
                    isOpen={toBankDropdownOpen}
                    onToggle={handleToBankDropdown}
                    banks={toBanks}
                    searchTerm={toBankSearch}
                    onSearchChange={handleToBankSearch}
                    onSelectBank={selectToBank}
                    placeholder={
                      isBanglaMode
                        ? "টু ব্যাংক নির্বাচন করুন"
                        : "Select To Bank"
                    }
                  />
                </div>
              </div>

              {/* Remarks Input */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "মন্তব্য" : "Remarks:"}
                </label>
                <input
                  type="text"
                  name="remarks"
                  placeholder={isBanglaMode ? "মন্তব্য" : "Remarks"}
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
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveWithdrawal}
                className="bg-green-500 hover:bg-green-600 text-white px-6 py-3 rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                {isBanglaMode ? "সংরক্ষণ করুন" : "Save"}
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

export default BankTransfer;
