"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";
import { getLocalStorage, setLocalStorage } from "../../../_utils/localStorage";

const Bank = () => {
  const [banks, setBanks] = useState([]);
  const [filters, setFilters] = useState({
    account_name: "",
    account_number: "",
    branch_name: "",
    account_type: "",
  });

  // States for sidebar collapse and dark mode
  const [editBankId, setEditBankId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_bank_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_bank_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "bank");
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    // Run only in the client
    const savedBarMode = getLocalStorage("isBarMode") === "true";
    const savedBanglaMode = getLocalStorage("isBanglaMode") === "true";
    const savedUserId = getLocalStorage("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
  }, []);

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    setLocalStorage("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    setLocalStorage("isBanglaMode", newLanguageMode);
  };

  const [newBank, setNewBank] = useState({
    account_name: "",
    account_number: "",
    branch_name: "",
    account_type: "",
    routing_number: "",
    initial_balance: 0,
    description: "",
    updated_by: "",
    created_by: "",
  });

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
      fetchTransports(token, currentPage);
    }
  }, [token, currentPage, filters]); // Add filters as a dependency

  const fetchTransports = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/account/bank", {
        params: {
          page: currentPage,
          account_name: filters.account_name,
          account_number: filters.account_number,
          branch_name: filters.branch_name,
          account_type: filters.account_type,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.banks)) {
        setBanks(response.data.banks);
        setTotalPages(Math.ceil(response.data.banks[0]?.total / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching customers:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch customers");
    } finally {
      setLoading(false);
    }
  };

  const handleAddTransport = () => {
    setNewBank({
      account_name: "",
      account_number: "",
      branch_name: "",
      account_type: "",
      routing_number: "",
      description: "",
      initial_balance: 0,
      updated_by: "",
      created_by: "",
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setNewBank((prevState) => ({
      ...prevState,
      [name]: files ? files[0] : value, // Use the file object if `files` exists
    }));
  };

  const handleSaveBank = async () => {
    if (!newBank.account_name || !newBank.account_type) {
      setFeedbackMessage("Account Name and Account Number are required.");
      return;
    }

    setLoading(true);

    try {
      const url = isAdding
        ? "/api/auth/account/bank"
        : `/api/auth/account/bank?id=${editBankId}`;
      const method = isAdding ? "post" : "put";

      // Assign user ID
      newBank.updated_by = userId;
      if (isAdding) {
        newBank.created_by = userId;
      }

      // Prepare form data
      const formData = new FormData();
      Object.entries(newBank).forEach(([key, value]) => {
        if (value) formData.append(key, value);
      });

      // API request
      const { status, data } = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
        data: formData,
      });

      if (status === 200 && data.success) {
        await fetchTransports(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Bank account added successfully!"
            : "Bank account updated successfully!"
        );
        setIsModalOpen(false);
        setEditBankId(null);
        setIsAdding(false);
      } else {
        setFeedbackMessage(data.message || "Data not inserted successfully.");
      }
    } catch (error) {
      console.error("Error saving bank account:", error);
      setFeedbackMessage(
        `Failed to save bank account: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCustomer = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/account/bank?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchTransports(token, currentPage);
      setFeedbackMessage("Account deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Transport: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditCustomer = (customer) => {
    setNewBank(customer);
    setEditBankId(customer.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setCurrentPage(1);
    setFilters((prevFilters) => ({ ...prevFilters, [name]: value }));
  };

  const filteredCustomers = banks.filter((customer) => {
    const { account_name, account_number, branch_name, account_type } = filters;

    const accountNameValue = (customer.account_name || "").toString().toLowerCase();
    const accountNumberValue = (customer.account_number || "").toString().toLowerCase();
    const branchNameValue = (customer.branch_name || "").toString().toLowerCase();

    return (
      (!account_name || accountNameValue.includes(account_name.toLowerCase())) &&
      (!account_number ||
        accountNumberValue.includes(account_number.toLowerCase())) &&
      (!branch_name || branchNameValue.includes(branch_name.toLowerCase())) &&
      (!account_type ||
        customer.account_type?.toString().includes(account_type))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_bank_page", page);
    setCurrentPage(page);
    fetchTransports(token, page); // Changed from fetchProducts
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
          {isBanglaMode ? "ব্যাংক ব্যবস্থাপনা" : "Bank Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="text"
              name="account_name"
              placeholder={
                isBanglaMode
                  ? "অ্যাকাউন্ট নাম অনুসারে ফিল্টার করুন"
                  : "Filter by Account Name"
              }
              value={filters.account_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="account_number"
              placeholder={
                isBanglaMode
                  ? "অ্যাকাউন্ট নম্বর অনুসারে ফিল্টার করুন"
                  : "Filter by Account Number"
              }
              value={filters.account_number}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="branch_name"
              placeholder={
                isBanglaMode ? "শাখা অনুসারে ফিল্টার করুন" : "Filter by Branch"
              }
              value={filters.branch_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <select
              name="account_type"
              value={filters.account_type}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "অ্যাকাউন্টের ধরন অনুসারে ফিল্টার করুন"
                  : "Filter by Account Type"}
              </option>
              <option value="savings">
                {isBanglaMode ? "সেভিংস" : "Savings"}
              </option>
              <option value="current">
                {isBanglaMode ? "কারেন্ট" : "Current"}
              </option>
              <option value="office">{isBanglaMode ? "অফিস" : "Office"}</option>
              <option value="other">
                {isBanglaMode ? "অন্যান্য" : "Other"}
              </option>
              <option value="fixed">{isBanglaMode ? "ফিক্সড" : "Fixed"}</option>
            </select>
          {canAdd && <button
            onClick={handleAddTransport}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "ব্যাংক যোগ করুন" : "Add Bank"}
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
                    {isBanglaMode ? "অ্যাকাউন্ট নাম" : "Account Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "অ্যাকাউন্ট নম্বর" : "Account Number"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "শাখা নাম" : "Branch Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "অ্যাকাউন্টের ধরন" : "Account Type"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "রাউটিং নম্বর" : "Routing Number"}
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
                {filteredCustomers.map((bank, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {bank?.account_name || (isBanglaMode ? "N/A" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {bank?.account_number || (isBanglaMode ? "N/A" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {bank?.branch_name || (isBanglaMode ? "N/A" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">{bank?.account_type}</td>
                    <td className="py-2 px-4 text-center">{bank?.routing_number}</td>
                    <td className="py-2 px-4 text-center">{bank?.created_by_name || (isBanglaMode ? "এন/এ" : "N/A")}</td>

                    <td className="py-2 px-4 space-x-1 text-right">
                      <div className="justify-center space-x-4">
                        {/* Edit Button - Commented out */}
                        {/* <button
                          onClick={() => handleEditCustomer(bank)}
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
                        </button> */}
                        {canDelete && <button
                          onClick={() => handleDeleteCustomer(bank.id)}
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
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isAdding
                ? isBanglaMode
                  ? "ব্যাংক তথ্য যোগ করুন"
                  : "Add Bank Details"
                : isBanglaMode
                ? "ব্যাংক তথ্য সম্পাদনা করুন"
                : "Edit Bank Details"}
            </h2>
            <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Account Name */}
              <label
                htmlFor="account_name"
                className="block text-sm font-medium text-gray-700"
              >
                {isBanglaMode ? "অ্যাকাউন্ট নাম" : "Account Name"}
              </label>
              <input
                type="text"
                id="account_name"
                name="account_name"
                placeholder={isBanglaMode ? "অ্যাকাউন্ট নাম" : "Account Name"}
                value={newBank.account_name}
                onChange={handleChange}
                className="border border-gray-300 rounded p-2"
              />

              {/* Initial Balance */}
              <label
                htmlFor="initial_balance"
                className="block text-sm font-medium text-gray-700"
              >
                {isBanglaMode ? "প্রাথমিক ব্যালেন্স" : "Initial Balance"}
              </label>
              <input
                type="number"
                id="initial_balance"
                name="initial_balance"
                placeholder={
                  isBanglaMode ? "প্রাথমিক ব্যালেন্স" : "Initial Balance"
                }
                value={newBank.initial_balance}
                onChange={handleChange}
                className="border border-gray-300 rounded p-2"
              />

              {/* Account Number */}
              <label
                htmlFor="account_number"
                className="block text-sm font-medium text-gray-700"
              >
                {isBanglaMode ? "অ্যাকাউন্ট নম্বর" : "Account Number"}
              </label>
              <input
                type="text"
                id="account_number"
                name="account_number"
                placeholder={
                  isBanglaMode ? "অ্যাকাউন্ট নম্বর" : "Account Number"
                }
                value={newBank.account_number}
                onChange={handleChange}
                className="border border-gray-300 rounded p-2"
              />

              {/* Branch Name */}
              <label
                htmlFor="branch_name"
                className="block text-sm font-medium text-gray-700"
              >
                {isBanglaMode ? "শাখার নাম" : "Branch Name"}
              </label>
              <input
                type="text"
                id="branch_name"
                name="branch_name"
                placeholder={isBanglaMode ? "শাখার নাম" : "Branch Name"}
                value={newBank.branch_name}
                onChange={handleChange}
                className="border border-gray-300 rounded p-2"
              />

              {/* Account Type */}
              <label
                htmlFor="account_type"
                className="block text-sm font-medium text-gray-700"
              >
                {isBanglaMode ? "অ্যাকাউন্টের ধরন" : "Account Type"}
              </label>
              <select
                id="account_type"
                name="account_type"
                value={newBank.account_type}
                onChange={handleChange}
                className="border border-gray-300 rounded p-2"
              >
                <option value="" disabled>
                  {isBanglaMode
                    ? "অ্যাকাউন্টের ধরন নির্বাচন করুন"
                    : "Select Account Type"}
                </option>
                <option value="savings">
                  {isBanglaMode ? "সেভিংস" : "Savings"}
                </option>
                <option value="current">
                  {isBanglaMode ? "কারেন্ট" : "Current"}
                </option>
                <option value="office">
                  {isBanglaMode ? "অফিস" : "Office"}
                </option>
                <option value="other">
                  {isBanglaMode ? "অন্যান্য" : "Other"}
                </option>
                <option value="fixed">
                  {isBanglaMode ? "ফিক্সড" : "Fixed"}
                </option>
              </select>

              {/* Routing Number */}
              <label
                htmlFor="routing_number"
                className="block text-sm font-medium text-gray-700"
              >
                {isBanglaMode ? "রাউটিং নম্বর" : "Routing Number"}
              </label>
              <input
                type="text"
                id="routing_number"
                name="routing_number"
                placeholder={isBanglaMode ? "রাউটিং নম্বর" : "Routing Number"}
                value={newBank.routing_number}
                onChange={handleChange}
                className="border border-gray-300 rounded p-2"
              />

              {/* Description */}
              <label
                htmlFor="description"
                className="block text-sm font-medium text-gray-700"
              >
                {isBanglaMode ? "বর্ণনা" : "Description"}
              </label>
              <textarea
                id="description"
                name="description"
                placeholder={isBanglaMode ? "বর্ণনা" : "Description"}
                value={newBank.description}
                onChange={handleChange}
                className="border border-gray-300 rounded p-2"
              />
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveBank}
                className="bg-green-500 text-white px-4 py-2 rounded"
              >
                {isAdding
                  ? isBanglaMode
                    ? "সংরক্ষণ করুন"
                    : "Save"
                  : isBanglaMode
                  ? "আপডেট করুন"
                  : "Update"}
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

export default Bank;
