"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";
import MultiLangNumberInput from "../../../_components/MultiLangNumberInput";

const Withdraw = () => {
  // Function to convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (number) => {
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return number.toString().replace(/\d/g, digit => bengaliDigits[digit]);
  };

  const [withdrawals, setWithdrawals] = useState([]);
  const [filters, setFilters] = useState({
    name: "",
    amount: "",
    reason: "",
    date: "",
  });
  const getCurrentDate = () => new Date().toISOString().split("T")[0];

  const [newWithdrawals, setNewWithdrawals] = useState({
    name: "",
    payment_type: "",
    bank_id: "",
    withdrawal_date: getCurrentDate(),
    amount: "",
    reason: "",
    comment: "",
    updated_by: "",
    created_by: "",
  });
  // States for sidebar collapse and dark mode
  const [editWithdrawalsId, setEditWithdrawalsId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_withdraw_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_withdraw_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "withdraw");
  const [userId, setUserId] = useState(null);
  const [cardTotal, setCardTotal] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [filteredBanks, setFilteredBanks] = useState([]);
  const [selectedBankName, setSelectedBankName] = useState("");
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);

  useEffect(() => {
    // Run only in the client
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
        ...(filters.name && { name: filters.name }),
        ...(filters.amount && { amount: filters.amount }),
        ...(filters.reason && { reason: filters.reason }),
        ...(filters.date && { date: filters.date }),
      };
      const response = await axios.get("/api/auth/account/withdrawal", {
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
      // Fixed API call parameters
      const params = {
        page: currentPage,
        ...(filters.name && { name: filters.name }),
        ...(filters.amount && { amount: filters.amount }),
        ...(filters.reason && { reason: filters.reason }),
        ...(filters.date && { date: filters.date }),
      };

      const response = await axios.get("/api/auth/account/withdrawal", {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.withdrawals)) {
        setWithdrawals(response.data.withdrawals);
        setTotalPages(Math.ceil(response.data.withdrawals[0]?.total / 10));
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
    // Clear any previous feedback message when opening modal
    setFeedbackMessage("");
    setNewWithdrawals({
      name: "",
      payment_type: "",
      bank_id: "",
      withdrawal_date: getCurrentDate(),
      amount: "",
      reason: "",
      comment: "",
      updated_by: "",
      created_by: "",
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleSaveWithdrawal = async () => {
    // Clear previous feedback message
    setFeedbackMessage("");

    if (!newWithdrawals.name || !newWithdrawals.amount) {
      setFeedbackMessage("Withdraw Name and withdrawal amount are required.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("name", newWithdrawals.name);
      // Ensure payment_type has a value
      const effectivePaymentType = newWithdrawals.payment_type || "cash";
      formData.append("payment_type", effectivePaymentType);
      formData.append("bank_id", newWithdrawals.bank_id);
      formData.append("withdrawal_date", newWithdrawals.withdrawal_date || getCurrentDate());
      formData.append("amount", newWithdrawals.amount);
      formData.append("reason", newWithdrawals.reason);
      formData.append("comment", newWithdrawals.comment);

      const url = isAdding
        ? "/api/auth/account/withdrawal"
        : `/api/auth/account/withdrawal?id=${editWithdrawalsId}`;
      const method = isAdding ? "post" : "put";

      if (method === "post") {
        formData.append("created_by", userId);
      } else {
        formData.append("updated_by", userId);
      }

      const resResult = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
        data: formData,
      });

      if (resResult.status === 200 && resResult.data.success === true) {
        // Refetch withdrawals and reset state
        await fetchSuppliers(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          resResult.data.message ||
            (isAdding
              ? "Withdrawal added successfully!"
              : "Withdrawal updated successfully!")
        );

        // Delay closing the modal to allow user to see the success message
        setTimeout(() => {
          setIsModalOpen(false);
          setEditWithdrawalsId(null);
          setIsAdding(false);
          setFeedbackMessage(""); // Clear message after closing
        }, 150);
      } else {
        setFeedbackMessage(resResult.data.message);
      }
    } catch (error) {
      setFeedbackMessage(
        `Failed to save withdrawal: ${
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
    // No need to call applyFilters here since the useEffect will handle it
  };

  const handleDeleteSupplier = async (id) => {
    if (!window.confirm("Are you sure you want to delete this withdrawal?"))
      return;

    setLoading(true);
    try {
      const response = await axios.delete(
        `/api/auth/account/withdrawal?id=${id}&updated_by=${userId}`,
        {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
      );

      // Refetch products to ensure latest data
      await fetchSuppliers(token, currentPage);
      setFeedbackMessage(
        response?.data?.message || "Withdrawal deleted successfully."
      );
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete withdrawal: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditSupplier = (withdrawal) => {
    // Clear previous feedback message
    setFeedbackMessage("");

    // Prepare the withdrawal data with additional bank details
    const updatedWithdrawal = {
      ...withdrawal,
      amount: withdrawal.amount,
      payment_type: withdrawal.payment_type || "",
      bank_id: withdrawal.bank_id || "",
      account_name: withdrawal.account_name || "",
      withdrawal_date: withdrawal.withdrawal_date ? withdrawal.withdrawal_date.split("T")[0] : getCurrentDate(),
      reason: withdrawal.reason || "",
      comment: withdrawal.comment || "",
    };

    setNewWithdrawals(updatedWithdrawal);
    setEditWithdrawalsId(withdrawal.id);
    setIsAdding(false);

    // Pre-populate input fields
    setInputValue(withdrawal.account_name || "");
    setSelectedBankName(withdrawal.account_name || "");

    setIsModalOpen(true);
  };

  useEffect(() => {
    const fetchInitialBanks = async () => {
      if (
        newWithdrawals.payment_type === "bank" ||
        (editWithdrawalsId && newWithdrawals.bank_id)
      ) {
        const results = await handleSearchBank("");
        setFilteredBanks(results);

        // If editing and bank_id exists, pre-select the bank
        if (editWithdrawalsId && newWithdrawals.bank_id) {
          const selectedBank = results.find(
            (bank) => bank.id === newWithdrawals.bank_id
          );

          if (selectedBank) {
            setInputValue(selectedBank.account_name);
            setSelectedBankName(selectedBank.account_name);
          }
        }
      } else {
        // Clear bank selection when payment type is not 'bank'
        setFilteredBanks([]);
        setSelectedBankName("");
        setInputValue("");
      }
    };

    if (token && isModalOpen) {
      fetchInitialBanks();
    }
  }, [
    token,
    isModalOpen,
    newWithdrawals.payment_type,
    newWithdrawals.bank_id,
    editWithdrawalsId,
  ]);

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_withdraw_page", page);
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

  //bank drop down ------------------------------------------------------------------------------------------
  //for bank select
  const handleSearchBank = async (name) => {
    try {
      const response = await axios.get(`/api/auth/account/bank`, {
        params: { page: 1, account_name: name },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.banks)) {
        return response.data.banks;
      } else {
        return [];
      }
    } catch (error) {
      console.error("Error fetching banks:", error.response || error.message);
      return [];
    }
  };

  // Handle selection and log supplier.id
  const handleSelectChange = (id) => {
    const selectedBank = filteredBanks.find((bank) => bank.id === id);
    if (selectedBank) {
      setInputValue(selectedBank.account_name); // Update input field
      setSelectedBankName(selectedBank.account_name); // Store selected bank name

      setNewWithdrawals((prevState) => ({
        ...prevState,
        bank_id: selectedBank.id, // Store the actual bank ID
        account_name: selectedBank.account_name, // Store the bank name for reference if needed
      }));
    }
    setIsDropdownVisible(false); // Close dropdown on selection
  };

  // Handle input change
  const handleInputChange = async (e) => {
    const value = e.target.value;
    setInputValue(value);

    if (value.length > 0) {
      const results = await handleSearchBank(value);
      setFilteredBanks(results);
    } else {
      const allResults = await handleSearchBank("");
      setFilteredBanks(allResults);
    }
  };

  // Initialize with the first bank as default
  useEffect(() => {
    const fetchInitialBanks = async () => {
      if (newWithdrawals.payment_type === "bank") {
        const results = await handleSearchBank("");
        setFilteredBanks(results);
        // Don't auto-select the first bank
      } else {
        // Clear bank selection when payment type is not 'bank'
        setFilteredBanks([]);
        setSelectedBankName("");
        setInputValue("");
      }
    };

    if (token && isModalOpen) {
      fetchInitialBanks();
    }
  }, [token, isModalOpen, newWithdrawals.payment_type]);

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
          {isBanglaMode ? "নগদ উত্তোলন" : "Withdrawal"}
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
                isBanglaMode ? "নাম দিয়ে Filter করুন" : "Filter by Name"
              }
              value={filters.name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="number"
              name="amount"
              placeholder={
                isBanglaMode ? "Amount দিয়ে Filter করুন" : "Filter by Amount"
              }
              value={filters.amount}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="reason"
              placeholder={
                isBanglaMode ? "Reason দিয়ে Filter করুন" : "Filter by Reason"
              }
              value={filters.reason}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="date"
              name="date"
              placeholder={
                isBanglaMode ? "তারিখ দিয়ে Filter করুন" : "Filter by Date"
              }
              value={filters.date}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          {canAdd && <button
            onClick={handleAddSupplier}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "Withdrawal যুক্ত করুন" : "Add Withdrawal"}
          </button>}
        </div>

        {/* Total Withdraw Card */}
        <div className="mb-4 w-11/12 max-w-7xl bg-white p-4 shadow-md rounded-lg">
          <div className="flex justify-center items-center space-x-2">
            <h3 className="text-base font-semibold text-gray-700">
              {isBanglaMode ? "মোট উত্তোলন:" : "Total Withdraw:"}
            </h3>
            <p className="text-lg font-bold text-red-600">
              {isBanglaMode
                ? convertToBengaliNumbers(cardTotal.toLocaleString())
                : cardTotal.toLocaleString()}
            </p>
          </div>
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
                    {isBanglaMode ? "নাম" : "Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ" : "Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "কারণ" : "Reason"}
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
                      {new Date(withdrawal?.withdrawal_date || withdrawal?.created_at).toLocaleDateString(
                        isBanglaMode ? "bn-BD" : "en-US",
                        { day: "2-digit", month: "long", year: "numeric" }
                      )}
                    </td>
                    <td className="py-2 px-4 text-center">{withdrawal?.name || (isBanglaMode ? "এন/এ" : "N/A")}</td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(Number(withdrawal?.amount || 0).toLocaleString())
                        : Number(withdrawal?.amount || 0).toLocaleString()
                      }
                    </td>
                    <td className="py-2 px-4 text-center">{withdrawal?.reason || (isBanglaMode ? "এন/এ" : "N/A")}</td>
                    <td className="py-2 px-4 text-center">{withdrawal?.created_by_name || (isBanglaMode ? "এন/এ" : "N/A")}</td>
                    <td className="py-2 px-4 align-middle text-right">
                      {Number(withdrawal?.flag) === 1 ? (
                        <div className="flex items-center justify-center space-x-1">
                          <button title="Edit" className="p-1 text-gray-400 rounded hover:bg-gray-100" disabled>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>
                          <button title="Remove" className="p-1 text-gray-400 rounded hover:bg-gray-100" disabled>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center space-x-1">
                          {canEdit && <button
                            onClick={() => handleEditSupplier(withdrawal)}
                            title="Edit"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>}
                          {canDelete && <button
                            onClick={() => handleDeleteSupplier(withdrawal.id)}
                            title="Remove"
                            className="p-1 text-red-600 rounded hover:bg-red-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>}
                          <button
                            onClick={() => {
                              const params = new URLSearchParams({
                                date: withdrawal?.withdrawal_date || "",
                                name: withdrawal?.name || "",
                                amount: withdrawal?.amount ?? "",
                                reason: withdrawal?.reason || "",
                                comment: withdrawal?.comment || "",
                                payment_type: withdrawal?.payment_type || "",
                              });
                              window.open(`/module/account/withdraw/view?${params.toString()}`, "_blank");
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
          <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto transition-all duration-300 relative">
            {/* Close Button */}
            <button
              onClick={() => {
                setIsModalOpen(false);
                setFeedbackMessage(""); // Clear feedback message when closing
              }}
              className="absolute top-2 right-4 text-2xl text-red-600 hover:text-gray-800 focus:outline-none"
            >
              &times;
            </button>

            <h2 className="text-3xl font-semibold mb-8 text-center text-gray-800">
              {isAdding
                ? isBanglaMode
                  ? "প্রত্যাহার যুক্ত করুন"
                  : "Add Withdrawal"
                : isBanglaMode
                ? "প্রত্যাহার সম্পাদনা করুন"
                : "Edit Withdrawal"}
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
              {/* Withdrawal Person */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "উত্তোলনকারী:" : "Withdrawal Person:"}
                </label>
                <input
                  type="text"
                  name="name"
                  placeholder={
                    isBanglaMode ? "উত্তোলনকারীর নাম" : "Withdrawal Person"
                  }
                  value={newWithdrawals?.name || ""}
                  onChange={handleChange}
                  className="w-2/3 border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Payment Type */}
              <div className="flex items-center space-x-4">
                <label
                  htmlFor="payment_type"
                  className="w-1/3 text-right text-lg text-gray-700"
                >
                  {isBanglaMode ? "পেমেন্ট ধরন:" : "Payment Type:"}
                </label>
                <select
                  name="payment_type"
                  id="payment_type"
                  value={newWithdrawals?.payment_type || ""}
                  onChange={handleChange}
                  className="w-2/3 border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="" disabled>
                    {isBanglaMode
                      ? "পেমেন্ট ধরন নির্বাচন করুন"
                      : "Select Payment Type"}
                  </option>
                  <option value="bank">
                    {isBanglaMode ? "ব্যাংক" : "Bank"}
                  </option>
                  <option value="cash">{isBanglaMode ? "নগদ" : "Cash"}</option>
                </select>
              </div>

              {/* Bank Id */}
              {newWithdrawals.payment_type === "bank" && (
                <div className="flex items-center space-x-4 relative">
                  <label className="w-1/3 text-right text-lg text-gray-700">
                    {isBanglaMode ? "ব্যাংকের নাম:" : "Bank Name:"}
                  </label>
                  <div className="w-2/3 relative">
                    <button
                      type="button"
                      onClick={() => setIsDropdownVisible(!isDropdownVisible)}
                      className="w-full border border-gray-300 rounded p-3 text-left flex justify-between items-center focus:ring focus:ring-blue-300"
                    >
                      {inputValue ||
                        (isBanglaMode ? "ব্যাংক নির্বাচন করুন" : "Select Bank")}
                      <span className="text-gray-500">▼</span>
                    </button>
                    {isDropdownVisible && (
                      <div className="absolute left-0 right-0 border border-gray-300 rounded bg-white w-full mt-1 max-h-60 overflow-y-auto z-10 shadow-lg">
                        <input
                          type="text"
                          value={inputValue}
                          onChange={handleInputChange}
                          className="border-b border-gray-300 p-2 w-full focus:ring focus:ring-blue-300"
                          placeholder={
                            isBanglaMode
                              ? "ব্যাংক অনুসন্ধান করুন"
                              : "Search Bank"
                          }
                        />
                        <ul className="max-h-40 overflow-y-auto">
                          {filteredBanks.map((bank) => (
                            <li
                              key={bank.id}
                              onClick={() => handleSelectChange(bank.id)}
                              className={`p-2 cursor-pointer hover:bg-blue-100 ${
                                selectedBankName === bank.account_name
                                  ? "bg-blue-200"
                                  : ""
                              }`}
                            >
                              {bank.account_name}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Withdrawal Date */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "উত্তোলনের তারিখ:" : "Withdrawal Date:"}
                </label>
                <input
                  type="date"
                  name="withdrawal_date"
                  value={newWithdrawals?.withdrawal_date || ""}
                  onChange={handleChange}
                  className="w-2/3 border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Amount */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "পরিমাণ:" : "Amount:"}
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

              {/* Reason */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "কারণ:" : "Reason:"}
                </label>
                <input
                  type="text"
                  name="reason"
                  placeholder={isBanglaMode ? "কারণ" : "Reason"}
                  value={newWithdrawals?.reason || ""}
                  onChange={handleChange}
                  className="w-2/3 border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Comment */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "মন্তব্য:" : "Comment:"}
                </label>
                <input
                  type="text"
                  name="comment"
                  placeholder={isBanglaMode ? "মন্তব্য" : "Comment"}
                  value={newWithdrawals?.comment || ""}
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
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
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

export default Withdraw;
