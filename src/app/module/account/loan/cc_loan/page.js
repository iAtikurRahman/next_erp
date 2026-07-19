"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../../_components/ErpHeader";
import ErpSidebar from "../../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../../_components/PermissionsContext";

const initialLoanState = {
  loan_number: "",
  bank_id: "",
  loan_limit: "",
  interest_rate: "",
  yearly_day_count: "",
  outstanding_interest: "",
  outstanding_loan_amount: "",
  start_date: "",
  end_date: "",
  purpose: "",
  status: "active",
  updated_by: "",
  created_by: "",
};

const CcLoanPage = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [ccLoans, setCcLoans] = useState([]);
  const [filters, setFilters] = useState({ loan_number: "", bank_name: "" });
  const [bankAccounts, setBankAccounts] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);
  const [newLoan, setNewLoan] = useState(initialLoanState);
  const [saving, setSaving] = useState(false);
  const [invalidFields, setInvalidFields] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [editLoanId, setEditLoanId] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "loan");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsBarMode(localStorage.getItem("isBarMode") === "true");
      setIsBanglaMode(localStorage.getItem("isBanglaMode") === "true");
      setUserId(localStorage.getItem("user_id"));
    }
  }, []);

  useEffect(() => {
    if (userId) {
      setNewLoan((prev) => ({
        ...prev,
        created_by: userId,
        updated_by: userId,
      }));
    }
  }, [userId]);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        if (res.data?.token) {
          setToken(res.data.token);
        } else {
          setFeedbackMessage("Token not available");
        }
      } catch (error) {
        setFeedbackMessage("Failed to load authentication token.");
      }
    };

    fetchToken();
  }, []);

  useEffect(() => {
    if (!token) return;
    fetchCcLoans();
    fetchBankAccounts();
    fetchStatusOptions();
  }, [token, currentPage]);

  const fetchCcLoans = async () => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/account/loan/cc_loan", {
        params: { page: currentPage, limit: 10 },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data?.success) {
        const data = response.data.data || [];
        setCcLoans(data);
        if (data.length > 0 && data[0].total) {
          setTotalPages(Math.ceil(Number(data[0].total) / 10));
        }
      } else {
        setFeedbackMessage(response.data?.message || "No loan data found.");
      }
    } catch (error) {
      setFeedbackMessage("Unable to load CC loan data.");
    } finally {
      setLoading(false);
    }
  };

  const fetchBankAccounts = async () => {
    try {
      const response = await axios.get(
        "/api/auth/account/other_income?type=bank_account",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data?.success) {
        setBankAccounts(response.data.data || []);
      }
    } catch (error) {
      console.error("Error fetching bank accounts:", error);
    }
  };

  const fetchStatusOptions = async () => {
    try {
      const response = await axios.get(
        "/api/auth/account/loan/cc_loan?type=status",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data?.success) {
        setStatusOptions(response.data.data || []);
      }
    } catch (error) {
      console.error("Error fetching status options:", error);
    }
  };

  const fetchLatestLoanId = async () => {
    try {
      const response = await axios.get(
        "/api/auth/account/loan/cc_loan?type=loan_id",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data?.loanId) {
        setNewLoan((prev) => ({
          ...prev,
          loan_number: response.data.loanId,
          created_by: userId || prev.created_by,
          updated_by: userId || prev.updated_by,
        }));
      }
    } catch (error) {
      console.error("Error fetching latest loan ID:", error);
    }
  };

  const formatNumber = (val) => {
    const num = parseFloat(val) || 0;
    const str = num.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 10,
    });
    return str;
  };

  const formatDateForDisplay = (dateString) => {
    if (!dateString) return "N/A";
    try {
      const datePart = String(dateString).split("T")[0].split(" ")[0];
      const [year, month, day] = datePart.split("-");
      if (!year || !month || !day) return datePart;
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return `${parseInt(day)} ${months[parseInt(month) - 1]} ${year}`;
    } catch {
      return "N/A";
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewLoan((prev) => ({ ...prev, [name]: value }));
  };

  const handleNewLoanClick = async () => {
    setEditLoanId(null);
    setIsEditing(false);
    setShowForm(true);
    setNewLoan((prev) => ({
      ...initialLoanState,
      created_by: userId,
      updated_by: userId,
    }));
    setInvalidFields([]);
    setFeedbackMessage("");
    await fetchLatestLoanId();
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    if (typeof window !== "undefined") {
      localStorage.setItem("isBanglaMode", newLanguageMode);
    }
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    if (typeof window !== "undefined") {
      localStorage.setItem("isBarMode", newBarMode);
    }
  };



  const handleSaveCcLoan = async () => {
    const requiredFields = [
      "loan_number",
      "bank_id",
      "loan_limit",
      "start_date",
      "end_date",
      "status",
    ];
    const invalid = requiredFields.filter((field) => !newLoan[field]);
    setInvalidFields(invalid);

    if (invalid.length > 0) {
      setFeedbackMessage(
        isBanglaMode
          ? "দয়া করে সব প্রয়োজনীয় ক্ষেত্র পূরণ করুন।"
          : "Please fill all required fields."
      );
      return;
    }

    setSaving(true);
    setFeedbackMessage("");

    try {
      const requestData = {
        loan_number: newLoan.loan_number,
        bank_id: newLoan.bank_id,
        loan_limit: newLoan.loan_limit,
        interest_rate: newLoan.interest_rate || 0,
        yearly_day_count: newLoan.yearly_day_count || 0,
        outstanding_interest: newLoan.outstanding_interest || 0,
        outstanding_loan_amount: newLoan.outstanding_loan_amount || 0,
        start_date: newLoan.start_date,
        end_date: newLoan.end_date,
        purpose: newLoan.purpose,
        status: newLoan.status,
        created_by: userId,
        updated_by: userId,
      };

      let response;
      if (isEditing && editLoanId) {
        response = await axios.patch(
          `/api/auth/account/loan/cc_loan?id=${editLoanId}`,
          requestData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );
      } else {
        response = await axios.post(
          "/api/auth/account/loan/cc_loan",
          requestData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );
      }

      if (response.data?.success) {
        setFeedbackMessage(
          isBanglaMode
            ? "CC লোন সফলভাবে সংরক্ষিত হয়েছে।"
            : "CC loan saved successfully."
        );
        setNewLoan((prev) => ({
          ...initialLoanState,
          created_by: userId,
          updated_by: userId,
        }));
        setShowForm(false);
        setEditLoanId(null);
        setIsEditing(false);
        setCurrentPage(1);
        fetchCcLoans();
        setInvalidFields([]);
      } else {
        setFeedbackMessage(response.data?.message || "Failed to save loan.");
      }
    } catch (error) {
      console.error("Error saving CC loan:", error);
      setFeedbackMessage(
        error.response?.data?.message ||
          (isBanglaMode
            ? "সেভ করতে ব্যর্থ হয়েছে।"
            : "Unable to save loan. Please try again.")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEditLoan = async (loan) => {
    setEditLoanId(loan.id);
    setIsEditing(true);
    const toPlainNumber = (v) => {
      if (v === "" || v === null || v === undefined) return "";
      const n = parseFloat(v);
      return isNaN(n) ? "" : n.toString();
    };
    setNewLoan({
      loan_number: loan.loan_number || "",
      bank_id: loan.bank_id || "",
      loan_limit: toPlainNumber(loan.loan_limit),
      interest_rate: toPlainNumber(loan.interest_rate),
      yearly_day_count: toPlainNumber(loan.yearly_day_count),
      outstanding_interest: toPlainNumber(loan.outstanding_interest),
      outstanding_loan_amount: toPlainNumber(loan.outstanding_loan_amount),
      start_date: loan.start_date ? loan.start_date.split("T")[0] : "",
      end_date: loan.end_date ? loan.end_date.split("T")[0] : "",
      purpose: loan.purpose || "",
      status: loan.status || "",
      updated_by: userId,
      created_by: userId,
    });
    setInvalidFields([]);
    setFeedbackMessage("");
    setShowForm(true);
  };

  const handleDeleteLoan = async (id) => {
    if (!window.confirm(
      isBanglaMode ? "আপনি কি এই লোনটি মুছে ফেলতে চান?" : "Are you sure you want to delete this loan?"
    )) return;

    setLoading(true);
    try {
      const response = await axios.delete(
        `/api/auth/account/loan/cc_loan?id=${id}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data?.success) {
        setFeedbackMessage(
          isBanglaMode ? "লোন সফলভাবে মুছে ফেলা হয়েছে।" : "Loan deleted successfully."
        );
        if (ccLoans.length === 1 && currentPage > 1) {
          setCurrentPage(currentPage - 1);
        } else {
          fetchCcLoans();
        }
      } else {
        setFeedbackMessage(response.data?.message || "Failed to delete loan.");
      }
    } catch (error) {
      setFeedbackMessage(
        error.response?.data?.message || "Unable to delete loan."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    setCurrentPage(1);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const filteredLoans = ccLoans.filter((loan) => {
    const numberMatch = filters.loan_number
      ? loan.loan_number?.toLowerCase().includes(filters.loan_number.toLowerCase())
      : true;
    const bankMatch = filters.bank_name
      ? loan.bank_name?.toLowerCase().includes(filters.bank_name.toLowerCase())
      : true;
    return numberMatch && bankMatch;
  });

  const totalAmount = filteredLoans.reduce(
    (acc, loan) => acc + Number(loan.loan_amount || 0),
    0
  );

  const isFieldInvalid = (field) => invalidFields.includes(field);

  if (loaded && !canSee) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500 text-2xl font-semibold">
          {isBanglaMode ? "অ্যাক্সেস অনুমোদিত নয়" : "Access Denied"}
        </p>
      </div>
    );
  }

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] bottom-0 left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center py-6 ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "লোন ব্যবস্থাপনা" : "Loan Management"}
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
            autoComplete="off"
            placeholder={isBanglaMode ? "ঋণ নম্বর অনুসন্ধান" : "Filter by Loan Number"}
            value={filters.loan_number}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="text"
            name="bank_name"
            autoComplete="off"
            placeholder={isBanglaMode ? "ব্যাংকের নাম অনুসন্ধান" : "Filter by Bank Name"}
            value={filters.bank_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          {canAdd && <button
            onClick={handleNewLoanClick}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "নতুন লোন" : "New Loan"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">
            {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
          </p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200 text-center">
                <tr>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "ঋণ নং" : "Loan No"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "ব্যাংক" : "Bank"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "ঋণ সীমা" : "Loan Limit"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "সুদের হার" : "Interest Rate"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "শুরুর তারিখ" : "Start Date"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "শেষ তারিখ" : "End Date"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "বকেয়া লোন" : "OS Loan"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "বকেয়া সুদ" : "OS Interest"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "তৈরি করেছেন" : "Created By"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "স্ট্যাটাস" : "Status"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredLoans.length === 0 ? (
                  <tr>
                    <td colSpan="11" className="py-4 px-4 text-center text-gray-500">
                      {isBanglaMode ? "কোন লোন পাওয়া যায়নি।" : "No loans found."}
                    </td>
                  </tr>
                ) : (
                  filteredLoans.map((loan) => (
                    <tr key={loan.id} className="border-t hover:bg-gray-100">
                      <td className="py-2 px-4 text-center">{loan.loan_number || "N/A"}</td>
                      <td className="py-2 px-4 text-center">{loan.bank_name || "N/A"}</td>
                      <td className="py-2 px-4 text-center">{formatNumber(loan.loan_limit)}</td>
                      <td className="py-2 px-4 text-center">{formatNumber(loan.interest_rate)}</td>
                      <td className="py-2 px-4 text-center">{loan.start_date ? formatDateForDisplay(loan.start_date) : "N/A"}</td>
                      <td className="py-2 px-4 text-center">{loan.end_date ? formatDateForDisplay(loan.end_date) : "N/A"}</td>
                      <td className="py-2 px-4 text-center">{formatNumber(loan.outstanding_loan_amount)}</td>
                      <td className="py-2 px-4 text-center">{formatNumber(loan.outstanding_interest)}</td>
                      <td className="py-2 px-4 text-center">{loan.created_by_name || "N/A"}</td>
                      <td className="py-2 px-4 text-center">
                        {loan.status === "close" ? (
                          <span className="text-red-600 font-semibold">{isBanglaMode ? "বন্ধ" : "Close"}</span>
                        ) : (
                          <span className="text-green-600 font-semibold">{isBanglaMode ? "সক্রিয়" : "Active"}</span>
                        )}
                      </td>
                      <td className="py-2 px-4 text-center">
                        <div className="flex justify-center space-x-1">
                          {canEdit && <button
                            onClick={() => loan.status !== "close" && handleEditLoan(loan)}
                            disabled={loan.status === "close"}
                            title={isBanglaMode ? "সম্পাদনা" : "Edit"}
                            className={`p-1 rounded ${loan.status === "close" ? "text-gray-400 cursor-not-allowed" : "text-yellow-600 hover:bg-yellow-100"}`}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>}
                          {canDelete && <button
                            onClick={() => loan.status !== "close" && handleDeleteLoan(loan.id)}
                            disabled={loan.status === "close"}
                            title={isBanglaMode ? "মুছুন" : "Delete"}
                            className={`p-1 rounded ${loan.status === "close" ? "text-gray-400 cursor-not-allowed" : "text-red-600 hover:bg-red-100"}`}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>}
                          <button
                            onClick={() => {
                              const params = new URLSearchParams({
                                loan_number: loan?.loan_number || "",
                                bank_name: loan?.bank_name || "",
                                loan_limit: loan?.loan_limit ?? "",
                                interest_rate: loan?.interest_rate ?? "",
                                yearly_day_count: loan?.yearly_day_count ?? "",
                                outstanding_interest: loan?.outstanding_interest ?? "",
                                outstanding_loan_amount: loan?.outstanding_loan_amount ?? "",
                                start_date: loan?.start_date || "",
                                end_date: loan?.end_date || "",
                                purpose: loan?.purpose || "",
                                status: loan?.status || "",
                                created_by_name: loan?.created_by_name || "",
                              });
                              window.open(`/module/account/loan/cc_loan/view?${params.toString()}`, "_blank");
                            }}
                            title={isBanglaMode ? "বিস্তারিত" : "View Details"}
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
                  ))
                )}
              </tbody>
            </table>
            {totalPages > 1 && (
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
                          {item}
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
            )}
          </div>
        )}

        {showForm && (
          <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
            <div className="bg-white p-2 rounded-lg shadow-lg w-full h-full max-h-screen overflow-y-auto flex flex-col relative">
              <button
                type="button"
                onClick={() => { setShowForm(false); setEditLoanId(null); setIsEditing(false); }}
                className="absolute top-2 right-2 bg-red-500 text-white px-3 py-1 rounded"
              >
                x
              </button>
              <h2 className="text-md font-bold mb-2 text-center">
                {isEditing
                  ? (isBanglaMode ? "লোন সম্পাদনা ফর্ম" : "Edit Loan Form")
                  : (isBanglaMode ? "লোন ফর্ম" : "Add Loan Form")}
              </h2>

              {feedbackMessage && (
                <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
                  {feedbackMessage}
                </div>
              )}

              <form autoComplete="off" className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-grow">
                <div className="flex flex-col gap-3 bg-gray-50 p-3 rounded-lg h-full">
                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "ঋণ নম্বর" : "Loan Number"}</label>
                    <input
                      name="loan_number"
                      value={newLoan.loan_number}
                      readOnly
                      className="border p-1.5 w-full rounded text-sm h-8 bg-gray-100"
                    />
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "ব্যাংক নির্বাচন" : "Bank"} <span className="text-red-500">*</span></label>
                    <select
                      name="bank_id"
                      value={newLoan.bank_id}
                      onChange={handleInputChange}
                      className={`border p-1.5 w-full rounded text-sm h-8 ${isFieldInvalid("bank_id") ? "border-red-500" : "border-gray-300"}`}
                    >
                      <option value="">{isBanglaMode ? "ব্যাংক নির্বাচন করুন" : "Select bank"}</option>
                      {bankAccounts.map((bank) => (
                        <option key={bank.id} value={bank.id}>
                          {bank.account_name || bank.bank_name || bank.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "ঋণ সীমা" : "Loan Limit"} <span className="text-red-500">*</span></label>
                    <input
                      type="number"
                      name="loan_limit"
                      value={newLoan.loan_limit}
                      onChange={handleInputChange}
                      className={`border p-1.5 w-full rounded text-sm h-8 ${isFieldInvalid("loan_limit") ? "border-red-500" : "border-gray-300"}`}
                      placeholder={isBanglaMode ? "ঋণের সীমা লিখুন" : "Enter loan limit"}
                    />
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "সুদের হার (%)" : "Interest Rate (%)"}</label>
                    <input
                      type="number"
                      name="interest_rate"
                      value={newLoan.interest_rate}
                      onChange={handleInputChange}
                      className="border p-1.5 w-full rounded text-sm h-8"
                      placeholder={isBanglaMode ? "সুদের হার লিখুন" : "Enter interest rate"}
                      step="0.01"
                    />
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "উদ্দেশ্য" : "Purpose"}</label>
                    <textarea
                      name="purpose"
                      value={newLoan.purpose}
                      onChange={handleInputChange}
                      rows="2"
                      className="border p-1.5 w-full rounded text-sm resize-none h-24"
                      placeholder={isBanglaMode ? "লোনের উদ্দেশ্য লিখুন" : "Enter loan purpose"}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 bg-gray-50 p-3 rounded-lg h-full">
                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "শুরু তারিখ" : "Start Date"} <span className="text-red-500">*</span></label>
                    <input
                      type="date"
                      name="start_date"
                      value={newLoan.start_date}
                      onChange={handleInputChange}
                      className={`border p-1.5 w-full rounded text-sm h-8 ${isFieldInvalid("start_date") ? "border-red-500" : "border-gray-300"}`}
                    />
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "শেষ তারিখ" : "End Date"} <span className="text-red-500">*</span></label>
                    <input
                      type="date"
                      name="end_date"
                      value={newLoan.end_date}
                      onChange={handleInputChange}
                      className={`border p-1.5 w-full rounded text-sm h-8 ${isFieldInvalid("end_date") ? "border-red-500" : "border-gray-300"}`}
                    />
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "বার্ষিক দিন গণনা" : "Yearly Day Count"}</label>
                    <input
                      type="number"
                      name="yearly_day_count"
                      value={newLoan.yearly_day_count}
                      onChange={handleInputChange}
                      className="border p-1.5 w-full rounded text-sm h-8"
                      placeholder={isBanglaMode ? "৩৬৫ অথবা ৩৬০" : "e.g. 365 or 360"}
                    />
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "বকেয়া লোনের পরিমাণ" : "Outstanding Loan Amount"}</label>
                    <input
                      type="number"
                      name="outstanding_loan_amount"
                      value={newLoan.outstanding_loan_amount}
                      onChange={handleInputChange}
                      className="border p-1.5 w-full rounded text-sm h-8"
                      placeholder={isBanglaMode ? "বকেয়া লোনের পরিমাণ লিখুন" : "Enter outstanding loan amount"}
                    />
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "বকেয়া সুদ" : "Outstanding Interest"}</label>
                    <input
                      type="number"
                      name="outstanding_interest"
                      value={newLoan.outstanding_interest}
                      onChange={handleInputChange}
                      className="border p-1.5 w-full rounded text-sm h-8"
                      placeholder={isBanglaMode ? "বকেয়া সুদ লিখুন" : "Enter outstanding interest"}
                    />
                  </div>

                  <div>
                    <label className="font-medium text-sm block mb-1">{isBanglaMode ? "স্ট্যাটাস" : "Status"} <span className="text-red-500">*</span></label>
                    <select
                      name="status"
                      value={newLoan.status}
                      onChange={handleInputChange}
                      className={`border p-1.5 w-full rounded text-sm h-8 ${isFieldInvalid("status") ? "border-red-500" : "border-gray-300"}`}
                    >
                      <option value="">{isBanglaMode ? "স্ট্যাটাস নির্বাচন করুন" : "Select status"}</option>
                      {statusOptions.map((status) => (
                        <option key={status} value={status}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </option>
                      ))}
                    </select>
                    {newLoan.status === "close" && newLoan.bank_id && (
                      <div className="mt-2 p-2 bg-red-50 border border-red-300 rounded text-red-700 text-xs">
                        {(() => {
                          const selectedBank = bankAccounts.find(b => String(b.id) === String(newLoan.bank_id));
                          const bankName = selectedBank?.account_name || selectedBank?.bank_name || selectedBank?.name || "";
                          return isBanglaMode
                            ? `সতর্কতা: লোন বন্ধ করা হলে মোট সুদের পরিমাণ "${bankName}" ব্যাংকের ব্যালেন্সের সাথে সমন্বয় করা হবে।`
                            : `Warning: Closing this loan will reconcile the total interest amount with "${bankName}" bank balance.`;
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              </form>

              <div className="flex justify-center p-3 space-x-6 border-t bg-gray-50">
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setEditLoanId(null); setIsEditing(false); }}
                  className="bg-gray-500 text-white px-4 py-2 rounded"
                >
                  {isBanglaMode ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveCcLoan}
                  disabled={saving}
                  className="bg-green-500 text-white px-4 py-2 rounded disabled:opacity-60"
                >
                  {saving
                    ? (isBanglaMode ? "সংরক্ষণ করা হচ্ছে..." : "Saving...")
                    : isEditing
                    ? (isBanglaMode ? "আপডেট" : "Update")
                    : (isBanglaMode ? "সংরক্ষণ" : "Save")}
                </button>
              </div>
            </div>
          </div>
        )}
        </div>
    </>
  );
};

export const dynamic = "force-dynamic";
export default CcLoanPage;
