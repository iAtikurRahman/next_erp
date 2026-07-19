"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../../_components/ErpHeader";
import ErpSidebar from "../../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../../_components/PermissionsContext";
import Select from "react-select";
import MultiLangNumberInput from "../../../../_components/MultiLangNumberInput";
const HatcheryExpenditure = () => {
  const [allOtherIncome, setAllOtherIncome] = useState([]);
  const [cardTotal, setCardTotal] = useState(0);
  const [filters, setFilters] = useState({
    expense_date: "",
    vendor_name: "",
    consumer_name: "",
  });

  const [bankAccounts, setBankAccounts] = useState([]);
  const [allSupplier, setAllSupplier] = useState([]);
  const [incomeSources, setIncomeSources] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [editOtherIncomeId, setEditOtherIncomeId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_hatchery_expenditure_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_hatchery_expenditure_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "hatchery");
  const [userId, setUserId] = useState(1);
  const [requiredFildMessage, setRequiredFildMessage] = useState("");
  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUser = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUser);
  }, []);
  const [newhatcheryExpenditure, setNewwhatcheryExpenditure] = useState({
    expense_type: "",
    expense_date: "",
    supplier_name: "",
    supplier_address: "",
    amount: "",
    description: "",
    payment_method: "",
    bank_id: null,
    is_deleted: 0,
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

  useEffect(() => {
    if (token && currentPage) {
      fetchAllHatcheryExpenditure(token, currentPage);
      fetchExpenditureType(token);
      fetchPaymentMethods(token);
      fetchBankAccounts(token);
      fetchAllSupplier(token);
      fetchCardTotalAmount(token);
    }
  }, [token, currentPage]);

  useEffect(() => {
    if (token) {
      fetchCardTotalAmount(token);
    }
  }, [filters]);

  const fetchCardTotalAmount = async (token) => {
    try {
      const params = {
        total_only: "true",
        ...(filters.expense_date && { expense_date: filters.expense_date }),
        ...(filters.vendor_name && { vendor_name: filters.vendor_name }),
      };
      const response = await axios.get("/api/auth/account/hatchery/hatchery_expenditure", {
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

  const fetchAllHatcheryExpenditure = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get(
        "/api/auth/account/hatchery/hatchery_expenditure",
        {
          params: { page: currentPage },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && Array.isArray(response.data.data)) {
        setAllOtherIncome(response.data.data);
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching suppliers:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch suppliers");
    } finally {
      setLoading(false);
    }
  };
if (bankAccounts && paymentMethods) {
}
  const fetchExpenditureType = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/account/hatchery/hatchery_expenditure/hatchery_type",

        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        console.log("income source type ", response.data.data);
        setIncomeSources(response.data.data);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching income sources:",
        error.response || error.message
      );
    }
  };

  // const fetchAllSupplier = async (token) => {
  //   try {
  //     const response = await axios.get(
  //       "/api/auth/account/hatchery/hatchery_expenditure/get_all_supplier",

  //       {
  //         headers: {
  //           Authorization: `Bearer ${token}`,
  //         },
  //       }
  //     );
  //     if (response.data && response.data.success) {
  //       console.log("income source type ", response.data.data);
  //       setIncomeSources(response.data.data);
  //     } else {
  //       console.warn("Unexpected response format:", response.data);
  //     }
  //   } catch (error) {
  //     console.error(
  //       "Error fetching income sources:",
  //       error.response || error.message
  //     );
  //   }
  // };
  const fetchAllSupplier = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/account/hatchery/hatchery_expenditure/get_all_supplier",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        setAllSupplier(response.data.data);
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
  const fetchPaymentMethods = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/account/other_income?type=payment_method",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        console.log("data", response.data.data);
        setPaymentMethods(response.data.data);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching payment methods:",
        error.response || error.message
      );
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
  const handleAddExpenditure = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const todayDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    setNewwhatcheryExpenditure({
      expense_type: "",
      supplier_name: "",
      supplier_address: "",
      expense_date: todayDate,
      amount: "",
      payment_method: "",
      bank_id: null,
      description: "",
      is_deleted: 0,
      updated_by: userId,
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleSaveExpenditure = async () => {
    if (
      !newhatcheryExpenditure.expense_type ||
      !newhatcheryExpenditure.expense_date ||
      !newhatcheryExpenditure.amount
    ) {
      setRequiredFildMessage(
        "Expense Type, Expense Date, and Amount are required."
      );
      return;
    }

    setLoading(true);

    try {
      const requestData = {
        id: editOtherIncomeId,
        expense_type: newhatcheryExpenditure.expense_type,
        supplier_name: newhatcheryExpenditure.supplier_name,
        supplier_address: newhatcheryExpenditure.supplier_address,
        expense_date: newhatcheryExpenditure.expense_date,
        amount: newhatcheryExpenditure.amount,
        // payment_method: newhatcheryExpenditure.payment_method,
        // bank_id:
        //   newhatcheryExpenditure.payment_method === "Bank"
        //     ? newhatcheryExpenditure.bank_id
        //     : null,
        description: newhatcheryExpenditure.description,
        // is_deleted: newhatcheryExpenditure.is_deleted,
        updated_by: newhatcheryExpenditure.updated_by,
        created_by: newhatcheryExpenditure.created_by,
      };
      console.log("form data ", requestData);
      if (isAdding) {
        requestData.created_by = userId;
        requestData.updated_by = userId;
      } else {
        requestData.updated_by = userId;
      }

      const url = isAdding
        ? "/api/auth/account/hatchery/hatchery_expenditure"
        : `/api/auth/account/hatchery/hatchery_expenditure?id=${editOtherIncomeId}`;
      const method = isAdding ? "post" : "put";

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
        await fetchAllHatcheryExpenditure(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          resResult.data?.message ||
            (isAdding
              ? "Expenditure added successfully!"
              : "Expenditure updated successfully!")
        );
        setIsModalOpen(false);
        setEditOtherIncomeId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving Expenditure:", error);
      setFeedbackMessage(
        `Failed to save Expenditure: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteHatcheryExpenditure = async (id) => {
    if (!window.confirm("Are you sure you want to delete this Expenditure?"))
      return;

    setLoading(true);
    try {
      const response = await axios.delete(
        `/api/auth/account/hatchery/hatchery_expenditure?id=${id}&updated_by=${userId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      await fetchAllHatcheryExpenditure(token, currentPage);
      setFeedbackMessage(
        response.data?.message || "Expenditure deleted successfully."
      );
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Expenditure: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditOtherIncome = (otherIncome) => {
    console.log("updataed map ", otherIncome);

    setNewwhatcheryExpenditure(otherIncome);
    setEditOtherIncomeId(otherIncome.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredHatcheryExpenditure = allOtherIncome.filter((expenditure) => {
    console.log("other income", expenditure);
    console.log("other filters", filters);

    const { expense_date, vendor_name} = filters;

    // Normalize income_date to 'YYYY-MM-DD' format (strip time part)
    const formattedIncomeDate = expense_date
      ? new Date(expense_date).toISOString().split("T")[0]
      : null;
    const formattedOtherIncomeDate = expenditure.expense_date
      ? new Date(expenditure.expense_date).toISOString().split("T")[0]
      : null;

    return (
      // Filter by income_date (compare date only, no time)
      (!expense_date || formattedOtherIncomeDate === formattedIncomeDate) &&
      // Filter by income_source (if provided)
      (!vendor_name ||
        (expenditure.supplier_name || "")
          .toLowerCase()
          .includes(vendor_name.toLowerCase()))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_hatchery_expenditure_page", page);
    setCurrentPage(page);
    fetchAllHatcheryExpenditure(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleChange = (e, name) => {
    if (e?.target) {
      // For regular inputs (text, date, etc.)
      const { name, value } = e.target;
      setNewwhatcheryExpenditure((prevState) => ({
        ...prevState,
        [name]: value,
      }));
    } else {
      // For React-Select
      setNewwhatcheryExpenditure((prevState) => ({
        ...prevState,
        [name]: e ? e.value : "", // Handle clearing selection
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
          {isBanglaMode ? "হ্যাচারি ব্যয় ব্যবস্থাপনা" : "Hatchery Expenditure Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="date"
              name="expense_date"
              placeholder={isBanglaMode ? "তারিখ অনুযায়ী ফিল্টার" : "Filter by Date"}
              value={filters.expense_date}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
      
            <input
              type="text"
              name="vendor_name"
              placeholder={isBanglaMode ? "বিক্রেতার নাম অনুযায়ী ফিল্টার" : "Filter by Vendor Name"}
              value={filters.vendor_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          {canAdd && <button
            onClick={handleAddExpenditure}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "ব্যয় যোগ" : "Add Expenditure"}
          </button>}
        </div>

        {/* Total Hatchery Expenditure Card */}
        <div className="mb-4 w-11/12 max-w-7xl bg-white p-4 shadow-md rounded-lg">
          <div className="flex justify-center items-center space-x-2">
            <h3 className="text-base font-semibold text-gray-700">
              {isBanglaMode ? "মোট হ্যাচারি ব্যয়:" : "Total Hatchery Expenditure:"}
            </h3>
            <p className="text-lg font-bold text-red-600">
              {isBanglaMode
                ? convertToBengaliNumbers(cardTotal.toLocaleString())
                : cardTotal.toLocaleString()}
            </p>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">
            {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
          </p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "তারিখ" : "Date"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বিক্রেতার নাম" : "Vendor Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ" : "Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মন্তব্য" : "Remarks"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "কার্যক্রম" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredHatcheryExpenditure.map((expenditure, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {expenditure?.expense_date
                        ? new Date(expenditure.expense_date).toLocaleDateString(
                            "en-US",
                            {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            }
                          )
                        : isBanglaMode ? "প্রযোজ্য নয়" : "N/A"}
                    </td>

                    <td className="py-2 px-4 text-center">
                      {expenditure?.supplier_name || (isBanglaMode ? "প্রযোজ্য নয়" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(Number(expenditure?.amount || 0).toLocaleString()) : Number(expenditure?.amount || 0).toLocaleString()}</td>
                    <td className="py-2 px-4 text-center">{expenditure?.description || (isBanglaMode ? "প্রযোজ্য নয়" : "N/A")}</td>
                    <td className="py-2 px-4 text-center">{expenditure?.created_by_name || (isBanglaMode ? "প্রযোজ্য নয়" : "N/A")}</td>
                    <td className="py-2 px-4 align-middle text-right">
                      {Number(expenditure?.flag) === 1 ? (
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
                            onClick={() => handleEditOtherIncome(expenditure)}
                            title="Edit"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>}
                          {canDelete && <button
                            onClick={() =>
                              handleDeleteHatcheryExpenditure(expenditure.id)
                            }
                            title="Remove"
                            className="p-1 text-red-600 rounded hover:bg-red-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>}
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsModalOpen(false)}
          style={{ minHeight: '100vh', height: '100vh' }}
        >
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-2 p-0 flex flex-col animate-fadeIn"
            style={{ height: '100vh', display: 'flex' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Sticky Modal Header */}
            <div className="sticky top-0 z-20 bg-white flex items-center justify-between px-6 py-4 border-b border-gray-200 rounded-t-2xl">
              <h2 className="text-xl font-bold text-gray-800">
                {isBanglaMode ? (isAdding ? "ব্যয় যোগ" : "ব্যয় সম্পাদনা করুন") : isAdding ? "Add Expenditure" : "Edit Expenditure"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-500 hover:text-red-500 text-3xl font-bold transition-colors duration-200 focus:outline-none"
                aria-label="Close modal"
                tabIndex={0}
              >
                ×
              </button>
            </div>
            {/* Feedback Message */}
            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}
            <form className="flex flex-col gap-3 px-6 pt-4 pb-6 overflow-y-auto" style={{ flex: 1 }} autoComplete="off">
              {/* Expenditure Type */}
              <div className="flex flex-row items-center gap-2">
                <label className="text-sm text-gray-700 font-medium w-32 min-w-[6rem] flex-shrink-0">{isBanglaMode ? "ব্যয়ের ধরন:" : "Expenditure Type:"}</label>
                <div className="flex-1">
                  <Select
                    value={newhatcheryExpenditure.expense_type ? incomeSources.map((source) => ({ value: source, label: source })).find((option) => option.value === newhatcheryExpenditure.expense_type) : null}
                    onChange={(selectedOption) => handleChange({ value: selectedOption.value }, "expense_type")}
                    options={incomeSources.map((source) => ({ value: source, label: source }))}
                    classNamePrefix="select"
                    styles={{ control: (base) => ({ ...base, height: "48px", minHeight: "48px" }) }}
                    placeholder={isBanglaMode ? "ব্যয়ের ধরন নির্বাচন করুন" : "Select Expenditure Type"}
                    maxMenuHeight={200}
                  />
                </div>
              </div>
              {/* Expenditure Date */}
              <div className="flex flex-row items-center gap-2">
                <label className="text-sm text-gray-700 font-medium w-32 min-w-[6rem] flex-shrink-0">{isBanglaMode ? "ব্যয়ের তারিখ:" : "Expenditure Date:"}</label>
                <div className="flex-1">
                  <input
                    type="date"
                    name="expense_date"
                    value={newhatcheryExpenditure.expense_date ? new Date(newhatcheryExpenditure.expense_date).toISOString().split("T")[0] : ""}
                    onChange={handleChange}
                    className="w-full border rounded-lg p-2 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 h-10 transition-all duration-200 border-gray-300"
                  />
                </div>
              </div>
              {/* Vendor Name */}
              <div className="flex flex-row items-center gap-2">
                <label className="text-sm text-gray-700 font-medium w-32 min-w-[6rem] flex-shrink-0">{isBanglaMode ? "বিক্রেতার নাম:" : "Vendor Name:"}</label>
                <div className="flex-1">
                  <input
                    type="text"
                    name="supplier_name"
                    value={newhatcheryExpenditure.supplier_name}
                    onChange={handleChange}
                    placeholder={isBanglaMode ? "বিক্রেতার নাম" : "Vendor Name"}
                    className="w-full border rounded-lg p-2 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 h-10 transition-all duration-200 border-gray-300"
                  />
                </div>
              </div>
              {/* Vendor Address */}
              <div className="flex flex-row items-center gap-2">
                <label className="text-sm text-gray-700 font-medium w-32 min-w-[6rem] flex-shrink-0">{isBanglaMode ? "বিক্রেতার ঠিকানা:" : "Vendor Address:"}</label>
                <div className="flex-1">
                  <input
                    type="text"
                    name="supplier_address"
                    value={newhatcheryExpenditure.supplier_address}
                    onChange={handleChange}
                    placeholder={isBanglaMode ? "বিক্রেতার ঠিকানা" : "Vendor Address"}
                    className="w-full border rounded-lg p-2 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 h-10 transition-all duration-200 border-gray-300"
                  />
                </div>
              </div>
              {/* Amount */}
              <div className="flex flex-row items-center gap-2">
                <label className="text-sm text-gray-700 font-medium w-32 min-w-[6rem] flex-shrink-0">{isBanglaMode ? "পরিমাণ:" : "Amount:"}</label>
                <div className="flex-1">
                  <MultiLangNumberInput
                    name="amount"
                    value={newhatcheryExpenditure.amount}
                    onChange={handleChange}
                    placeholder={isBanglaMode ? "পরিমাণ" : "Amount"}
                    className="w-full border rounded-lg p-2 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 h-10 transition-all duration-200 border-gray-300"
                    allowDecimals={true}
                    allowNegative={false}
                    enabledLanguages={['bn', 'en']}
                    preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                  />
                </div>
              </div>
              {/* Remarks */}
              <div className="flex flex-row items-center gap-2">
                <label className="text-sm text-gray-700 font-medium w-32 min-w-[6rem] flex-shrink-0">{isBanglaMode ? "মন্তব্য:" : "Remarks:"}</label>
                <div className="flex-1">
                  <input
                    type="text"
                    name="description"
                    value={newhatcheryExpenditure.description}
                    onChange={handleChange}
                    placeholder={isBanglaMode ? "মন্তব্য" : "Remarks"}
                    className="w-full border rounded-lg p-2 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 h-10 transition-all duration-200 border-gray-300"
                  />
                </div>
              </div>
              {/* Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 mt-4 w-full">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-gray-500 transition-all duration-200 flex items-center justify-center"
                >
                  {isBanglaMode ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveExpenditure}
                  className="flex-1 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-200 flex items-center justify-center disabled:opacity-60"
                  disabled={loading}
                >
                  {loading ? (isBanglaMode ? "লোড হচ্ছে..." : "Saving...") : isAdding ? (isBanglaMode ? "সংরক্ষণ" : "Save") : (isBanglaMode ? "আপডেট" : "Update")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default HatcheryExpenditure;
