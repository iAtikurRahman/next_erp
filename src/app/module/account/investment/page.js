"use client";
import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";
import MultiLangNumberInput from "../../../_components/MultiLangNumberInput";

const InvestmentPage = () => {
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [investments, setInvestments] = useState([]);
  const [cardTotal, setCardTotal] = useState(0);
  const [totalReturn, setTotalReturn] = useState(0);
  const [filters, setFilters] = useState({ start_date: "", end_date: "", investment_type: "", status: "", matured_amount: "", remarks: "" });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);
  const [originalStatus, setOriginalStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "investment");

  const [banks, setBanks] = useState([]);

  const [invBankSearchInput, setInvBankSearchInput] = useState("");
  const [invFilteredBanks, setInvFilteredBanks] = useState([]);
  const [invBankDropdownVisible, setInvBankDropdownVisible] = useState(false);

  const [payBankSearchInput, setPayBankSearchInput] = useState("");
  const [payFilteredBanks, setPayFilteredBanks] = useState([]);
  const [payBankDropdownVisible, setPayBankDropdownVisible] = useState(false);

  const [viewItem, setViewItem] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  const [form, setForm] = useState({
    investment_date: "",
    amount: "",
    investment_type: "Fixed Deposit (FD)",
    payment_type: "Cash",
    investment_bank_id: "",
    bank_id: "",
    interest_rate: "",
    duration_months: "",
    maturity_date: "",
    reference_number: "",
    status: "Active",
    matured_amount: "",
    closing_date: "",
    remarks: "",
    updated_by: "",
    created_by: "",
  });

  const getCurrentDate = () => new Date().toISOString().split("T")[0];

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsBarMode(localStorage.getItem("isBarMode") === "true");
      setIsBanglaMode(localStorage.getItem("isBanglaMode") === "true");
      setUserId(localStorage.getItem("user_id"));
    }
  }, []);

  useEffect(() => {
    if (userId) {
      setForm(prev => ({ ...prev, created_by: userId, updated_by: userId }));
    }
  }, [userId]);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        if (res.data?.token) setToken(res.data.token);
      } catch (e) {
        setFeedbackMessage("Failed to load authentication token.");
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (!token) return;
    fetchInvestments();
    fetchCardTotal();
  }, [token, currentPage, filters]);

  useEffect(() => {
    if (token) fetchCardTotal();
  }, [filters]);

  useEffect(() => {
    if (banks.length > 0) {
      const search = invBankSearchInput.toLowerCase();
      setInvFilteredBanks(
        banks.filter(b => b.account_name?.toLowerCase().includes(search))
      );
    } else {
      setInvFilteredBanks([]);
    }
  }, [invBankSearchInput, banks]);

  useEffect(() => {
    if (banks.length > 0) {
      const search = payBankSearchInput.toLowerCase();
      setPayFilteredBanks(
        banks.filter(b => b.account_name?.toLowerCase().includes(search))
      );
    } else {
      setPayFilteredBanks([]);
    }
  }, [payBankSearchInput, banks]);

  const fetchInvestments = async () => {
    setLoading(true);
    try {
      const params = { page: currentPage, ...filters };
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k]; });
      const res = await axios.get("/api/auth/account/investment/all_investment", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        const data = res.data.data || [];
        setInvestments(data);
        setTotalPages(Math.ceil(Number(res.data.total || 0) / 10));
      }
    } catch (e) {
      setFeedbackMessage("Unable to load investments.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCardTotal = async () => {
    try {
      const params = { total_only: "true", ...filters };
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k]; });
      const res = await axios.get("/api/auth/account/investment/all_investment", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        setCardTotal(Number(res.data.grand_total || 0));
        setTotalReturn(Number(res.data.total_return || 0));
      }
    } catch (e) {
      console.error("Error fetching total:", e);
    }
  };

  const fetchBanks = useCallback(async (search = "") => {
    try {
      const res = await axios.get("/api/auth/account/bank", {
        params: { page: 1, account_name: search },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success && Array.isArray(res.data.banks)) {
        setBanks(res.data.banks);
      }
    } catch (e) {
      console.error("Error fetching banks:", e);
    }
  }, [token]);

  useEffect(() => {
    if (token && showForm) {
      fetchBanks();
    }
  }, [token, showForm, fetchBanks]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));

    if (name === "status" && value === "Closed" && !form.closing_date) {
      setForm(prev => ({ ...prev, closing_date: getCurrentDate() }));
    }

    if (name === "duration_months" || name === "investment_date") {
      const months = name === "duration_months" ? parseInt(value) : parseInt(form.duration_months);
      const invDate = name === "investment_date" ? value : form.investment_date;
      if (months && invDate) {
        const d = new Date(invDate);
        d.setMonth(d.getMonth() + months);
        setForm(prev => ({ ...prev, maturity_date: d.toISOString().split("T")[0] }));
      }
    }
  };

  const handleInvBankSelect = (id, name) => {
    setForm(prev => ({ ...prev, investment_bank_id: id }));
    setInvBankSearchInput(name);
    setInvBankDropdownVisible(false);
  };

  const handlePayBankSelect = (id, name) => {
    setForm(prev => ({ ...prev, bank_id: id }));
    setPayBankSearchInput(name);
    setPayBankDropdownVisible(false);
  };

  const handleAddNew = () => {
    const today = getCurrentDate();
    setForm({
      investment_date: today,
      amount: "",
      investment_type: "Fixed Deposit (FD)",
      payment_type: "Cash",
      investment_bank_id: "",
      bank_id: "",
      interest_rate: "",
      duration_months: "",
      maturity_date: "",
      reference_number: "",
      status: "Active",
      matured_amount: "",
      closing_date: "",
      remarks: "",
      updated_by: userId,
      created_by: userId,
    });
    setInvBankSearchInput("");
    setPayBankSearchInput("");
    setEditId(null);
    setIsEditing(false);
    setOriginalStatus(null);
    setShowForm(true);
    setFeedbackMessage("");
  };

  const stripDecimalZeros = (val) => {
    if (!val && val !== 0) return "";
    const num = parseFloat(val);
    if (isNaN(num)) return val;
    return Number.isInteger(num) ? String(num) : val;
  };

  const handleEdit = (item) => {
    setForm({
      investment_date: item.investment_date ? item.investment_date.split("T")[0] : "",
      amount: stripDecimalZeros(item.amount),
      investment_type: item.investment_type || "Fixed Deposit (FD)",
      payment_type: item.payment_type || "Cash",
      investment_bank_id: item.investment_bank_id || "",
      bank_id: item.bank_id || "",
      interest_rate: stripDecimalZeros(item.interest_rate),
      duration_months: item.duration_months || "",
      maturity_date: item.maturity_date ? item.maturity_date.split("T")[0] : "",
      reference_number: item.reference_number || "",
      status: item.status || "Active",
      matured_amount: stripDecimalZeros(item.matured_amount),
      closing_date: item.closing_date ? item.closing_date.split("T")[0] : "",
      remarks: item.remarks || "",
      updated_by: userId,
      created_by: item.created_by || userId,
    });
    setInvBankSearchInput(item.investment_bank_name || "");
    setPayBankSearchInput(item.payment_bank_name || "");
    setOriginalStatus(item.status);
    setEditId(item.id);
    setIsEditing(true);
    setShowForm(true);
    setFeedbackMessage("");
  };

  const handleSave = async () => {
    if (!form.investment_date || !form.amount) {
      setFeedbackMessage(
        isBanglaMode ? "তারিখ এবং পরিমাণ আবশ্যক।" : "Date and amount are required."
      );
      return;
    }

    setSaving(true);
    try {
      const requestData = {
        investment_date: form.investment_date,
        amount: form.amount,
        investment_type: form.investment_type,
        investment_bank_id: form.investment_type === "Fixed Deposit (FD)" ? (form.investment_bank_id || null) : null,
        interest_rate: form.interest_rate || null,
        duration_months: form.duration_months || null,
        maturity_date: form.maturity_date || null,
        reference_number: form.reference_number || null,
        payment_type: form.payment_type,
        bank_id: form.payment_type === "Bank" ? (form.bank_id || null) : null,
        status: form.status,
        matured_amount: form.matured_amount || null,
        closing_date: form.closing_date || null,
        remarks: form.remarks || null,
        updated_by: userId,
      };

      let response;
      if (isEditing && editId) {
        response = await axios.put(
          `/api/auth/account/investment?id=${editId}`,
          requestData,
          { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
        );
      } else {
        requestData.created_by = userId;
        response = await axios.post(
          "/api/auth/account/investment",
          requestData,
          { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
        );
      }

      if (response.data?.success) {
        setFeedbackMessage(
          isBanglaMode ? "বিনিয়োগ সফলভাবে সংরক্ষিত হয়েছে।" : "Investment saved successfully."
        );
        setShowForm(false);
        setEditId(null);
        setIsEditing(false);
        setCurrentPage(1);
        fetchInvestments();
        fetchCardTotal();
      } else {
        setFeedbackMessage(response.data?.message || "Failed to save.");
      }
    } catch (error) {
      setFeedbackMessage(error.response?.data?.message || "Unable to save investment.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(
      isBanglaMode ? "আপনি কি এই বিনিয়োগ মুছে ফেলতে চান?" : "Are you sure you want to delete this investment?"
    )) return;

    setLoading(true);
    try {
      const response = await axios.delete(
        `/api/auth/account/investment?id=${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data?.success) {
        setFeedbackMessage(
          isBanglaMode ? "বিনিয়োগ মুছে ফেলা হয়েছে।" : "Investment deleted successfully."
        );
        if (investments.length === 1 && currentPage > 1) {
          setCurrentPage(currentPage - 1);
        } else {
          fetchInvestments();
        }
        fetchCardTotal();
      }
    } catch (error) {
      setFeedbackMessage(error.response?.data?.message || "Unable to delete.");
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setCurrentPage(1);
  };

  const handleView = (item) => {
    const params = new URLSearchParams({
      id: item.id || "",
      date: item.investment_date || "",
      investment_type: item.investment_type || "",
      amount: item.amount ?? "",
      payment_type: item.payment_type || "",
      status: item.status || "",
      reference_number: item.reference_number || "",
      interest_rate: item.interest_rate ?? "",
      duration_months: item.duration_months ?? "",
      maturity_date: item.maturity_date || "",
      matured_amount: item.matured_amount ?? "",
      investment_bank_name: item.investment_bank_name || "",
      payment_bank_name: item.payment_bank_name || "",
      closing_date: item.closing_date || "",
      remarks: item.remarks || "",
    });
    window.open(`/module/account/investment/view?${params.toString()}`, "_blank");
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const formatNumber = (val) => {
    const num = parseFloat(val) || 0;
    const hasFraction = num % 1 !== 0;
    const formatted = hasFraction
      ? num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : num.toLocaleString("en-US");
    return isBanglaMode ? convertToBengaliNumbers(formatted) : formatted;
  };

  const convertToBengaliNumbers = (text) => {
    if (text === null || text === undefined) return "";
    const bengaliNumbers = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return text.toString().replace(/\d/g, (digit) => bengaliNumbers[Number(digit)]);
  };

  const formatLocalizedNumber = (value) => {
    if (value === null || value === undefined || value === "") return "N/A";
    const num = Number(value);
    if (Number.isNaN(num)) return isBanglaMode ? convertToBengaliNumbers(value) : value;
    const englishStyleNumber = new Intl.NumberFormat("en-GB", {
      maximumFractionDigits: 2,
    }).format(num);
    return isBanglaMode ? convertToBengaliNumbers(englishStyleNumber) : englishStyleNumber;
  };

  const bengaliMonths = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return "N/A";
    try {
      const d = new Date(dateStr.split("T")[0]);
      const day = d.getDate();
      const month = d.getMonth();
      const year = d.getFullYear();
      if (isBanglaMode) {
        return `${convertToBengaliNumbers(String(day))} ${bengaliMonths[month]} ${convertToBengaliNumbers(String(year))}`;
      }
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    } catch {
      return "N/A";
    }
  };

  const investmentTypes = [
    { value: "Fixed Deposit (FD)", label: { en: "Fixed Deposit (FD)", bn: "ফিক্সড ডিপোজিট (FD)" } },
    { value: "Others", label: { en: "Others", bn: "অন্যান্য" } },
  ];

  const durationOptions = Array.from({ length: 60 }, (_, i) => String(i + 1));

  const statusOptions = [
    { value: "Active", label: { en: "Active", bn: "সক্রিয়" } },
    { value: "Matured", label: { en: "Matured", bn: "পরিণত" } },
    { value: "Closed", label: { en: "Closed", bn: "বন্ধ" } },
  ];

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
      <ErpHeader onLanguageChange={(v) => { setIsBanglaMode(v); localStorage.setItem("isBanglaMode", v); }} />
      <ErpSidebar onBarModeChange={(v) => { setIsBarMode(v); localStorage.setItem("isBarMode", v); }} />
      <div className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center py-6 min-h-screen ${isBarMode ? "md:left-[50px]" : "md:left-[200px]"}`}>
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "বিনিয়োগ ব্যবস্থাপনা" : "Investment Management"}
        </h1>

        {feedbackMessage && (
          <div className={`mb-4 p-2 rounded ${feedbackMessage.includes("successfully") || feedbackMessage.includes("সফল") ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}`}>
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="date"
            name="start_date"
            value={filters.start_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 h-10 min-w-[120px] flex-1"
          />
          <input
            type="date"
            name="end_date"
            value={filters.end_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 h-10 min-w-[120px] flex-1"
          />
          <select
            name="investment_type"
            value={filters.investment_type}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 h-10 min-w-[120px] flex-1"
          >
            <option value="">{isBanglaMode ? "সব ধরন" : "All Types"}</option>
            {investmentTypes.map(t => (
              <option key={t.value} value={t.value}>{isBanglaMode ? t.label.bn : t.label.en}</option>
            ))}
          </select>
          <select
            name="status"
            value={filters.status}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 h-10 min-w-[120px] flex-1"
          >
            <option value="">{isBanglaMode ? "সব অবস্থা" : "All Status"}</option>
            {statusOptions.map(s => (
              <option key={s.value} value={s.value}>{isBanglaMode ? s.label.bn : s.label.en}</option>
            ))}
          </select>
          <input
            type="text"
            name="matured_amount"
            value={filters.matured_amount}
            onChange={handleFilterChange}
            placeholder={isBanglaMode ? "পরিপক্ক পরিমাণ" : "Matured Amount"}
            className="border border-gray-300 rounded p-2 h-10 min-w-[100px] flex-1"
          />
          <input
            type="text"
            name="remarks"
            value={filters.remarks}
            onChange={handleFilterChange}
            placeholder={isBanglaMode ? "মন্তব্য" : "Remarks"}
            className="border border-gray-300 rounded p-2 h-10 min-w-[100px] flex-1"
          />
          {canAdd && (
            <button
              onClick={handleAddNew}
              className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
            >
              {isBanglaMode ? "নতুন বিনিয়োগ" : "New Investment"}
            </button>
          )}
        </div>

        {cardTotal > 0 && (
          <div className="w-11/12 max-w-7xl mb-4 flex flex-wrap gap-4">
            <div className="bg-white shadow rounded-lg p-4 flex-1 min-w-[180px] text-center">
              <span className="font-semibold">
                {isBanglaMode ? "মোট বিনিয়োগ:" : "Total Investment:"}{" "}
                <span className="text-green-600">{formatNumber(cardTotal)}</span>
              </span>
            </div>
            <div className="bg-white shadow rounded-lg p-4 flex-1 min-w-[180px] text-center">
              <span className="font-semibold">
                {isBanglaMode ? "মোট রিটার্ন:" : "Total Return:"}{" "}
                <span className="text-green-600">{formatNumber(totalReturn)}</span>
              </span>
            </div>
            <div className="bg-white shadow rounded-lg p-4 flex-1 min-w-[180px] text-center">
              <span className="font-semibold">
                {(totalReturn - cardTotal) >= 0
                  ? (isBanglaMode ? "লাভ:" : "Profit:")
                  : (isBanglaMode ? "ক্ষতি:" : "Loss:")}{" "}
                <span className={totalReturn - cardTotal >= 0 ? "text-green-600" : "text-red-600"}>
                  {formatNumber(totalReturn - cardTotal)}
                </span>
              </span>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200 text-center">
                <tr>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "তারিখ" : "Date"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "ধরন" : "Type"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিমাণ" : "Amount"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "মেয়াদ" : "Term"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিপক্কতার তারিখ" : "Maturity"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "স্ট্যাটাস" : "Status"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিপক্ক পরিমাণ" : "Matured Amount"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "মন্তব্য" : "Remarks"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {investments.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="py-4 px-4 text-center text-gray-500">
                      {isBanglaMode ? "কোন বিনিয়োগ পাওয়া যায়নি।" : "No investments found."}
                    </td>
                  </tr>
                ) : (
                  investments.map((item) => (
                    <tr key={item.id} className="border-t hover:bg-gray-100">
                      <td className="py-2 px-4 text-center">{formatDateDisplay(item.investment_date)}</td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode
                          ? (item.investment_type === "Fixed Deposit (FD)" ? "ফিক্সড ডিপোজিট (FD)" : item.investment_type === "Others" ? "অন্যান্য" : item.investment_type)
                          : item.investment_type || "-"}
                      </td>
                      <td className="py-2 px-4 text-center">{formatNumber(item.amount)}</td>
                      <td className="py-2 px-4 text-center">{item.duration_months ? `${isBanglaMode ? convertToBengaliNumbers(item.duration_months) : item.duration_months} ${isBanglaMode ? "মাস" : "month"}` : "-"}</td>
                      <td className="py-2 px-4 text-center">{formatDateDisplay(item.maturity_date)}</td>
                      <td className="py-2 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          item.status === "Active" ? "bg-green-100 text-green-700" :
                          item.status === "Matured" ? "bg-blue-100 text-blue-700" :
                          item.status === "Closed" ? "bg-red-100 text-red-700" : ""
                        }`}>
                          {isBanglaMode
                            ? (item.status === "Active" ? "সক্রিয়" : item.status === "Matured" ? "পরিণত" : item.status === "Closed" ? "বন্ধ" : item.status)
                            : item.status || "-"}
                        </span>
                      </td>
                      <td className="py-2 px-4 text-center">{item.matured_amount ? formatNumber(item.matured_amount) : "-"}</td>
                      <td className="py-2 px-4 text-center">{item.remarks || "-"}</td>
                      <td className="py-2 px-2 text-center">
                        <div className="flex justify-center space-x-1">
                          <button
                            onClick={() => handleView(item)}
                            className="p-1 text-blue-600 hover:bg-blue-100 rounded"
                            title={isBanglaMode ? "দেখুন" : "View"}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                              <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                            </svg>
                          </button>
                          {canEdit && (
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-1 text-yellow-600 hover:bg-yellow-100 rounded"
                              title={isBanglaMode ? "সম্পাদনা" : "Edit"}
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                              </svg>
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-1 text-red-600 hover:bg-red-100 rounded"
                              title={isBanglaMode ? "মুছুন" : "Delete"}
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                              </svg>
                            </button>
                          )}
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
                        <span key={`e-${i}`} className="px-2 text-gray-400">...</span>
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
                            {isBanglaMode ? convertToBengaliNumbers(String(item)) : item}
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
      </div>

      {showForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold">
                {isEditing
                  ? (isBanglaMode ? "বিনিয়োগ সম্পাদনা" : "Edit Investment")
                  : (isBanglaMode ? "নতুন বিনিয়োগ" : "New Investment")}
              </h2>
              <button
                onClick={() => { setShowForm(false); setEditId(null); setIsEditing(false); setOriginalStatus(null); }}
                className="bg-red-500 text-white px-3 py-1 rounded text-sm"
              >
                X
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "তারিখ" : "Date"} <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="investment_date"
                  value={form.investment_date}
                  onChange={handleInputChange}
                  className="border border-gray-300 rounded p-2 w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "বিনিয়োগের ধরন" : "Investment Type"} <span className="text-red-500">*</span>
                </label>
                <select
                  name="investment_type"
                  value={form.investment_type}
                  onChange={handleInputChange}
                  className="border border-gray-300 rounded p-2 w-full text-sm"
                >
                  {investmentTypes.map(t => (
                    <option key={t.value} value={t.value}>
                      {isBanglaMode ? t.label.bn : t.label.en}
                    </option>
                  ))}
                </select>
              </div>
              {form.investment_type === "Fixed Deposit (FD)" && (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "বিনিয়োগ ব্যাংক" : "Investment Bank"} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={invBankSearchInput}
                      onChange={(e) => {
                        setInvBankSearchInput(e.target.value);
                        setInvBankDropdownVisible(true);
                        fetchBanks(e.target.value);
                      }}
                      onFocus={() => setInvBankDropdownVisible(true)}
                      placeholder={isBanglaMode ? "ব্যাংক নির্বাচন করুন" : "Select Bank"}
                      className="border border-gray-300 rounded p-2 w-full text-sm"
                    />
                    {invBankDropdownVisible && invFilteredBanks.length > 0 && (
                      <div className="absolute z-10 w-full bg-white border border-gray-300 rounded mt-1 max-h-40 overflow-y-auto shadow">
                        {invFilteredBanks.map(b => (
                          <div
                            key={b.id}
                            onClick={() => handleInvBankSelect(b.id, b.account_name)}
                            className={`p-2 text-sm cursor-pointer hover:bg-blue-100 ${form.investment_bank_id === b.id ? "bg-blue-200" : ""}`}
                          >
                            {b.account_name}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "সুদের হার (%)" : "Interest Rate (%)"}
                </label>
                <MultiLangNumberInput
                  name="interest_rate"
                  value={form.interest_rate}
                  onChange={handleInputChange}
                  className="border border-gray-300 rounded p-2 w-full text-sm"
                  parentClassName="w-full"
                  placeholder={isBanglaMode ? "সুদের হার লিখুন" : "Enter interest rate"}
                  allowDecimals={true}
                  preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                  enabledLanguages={['en', 'bn']}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "মেয়াদ (মাস)" : "Duration (Months)"}
                </label>
                <select
                  name="duration_months"
                  value={form.duration_months}
                  onChange={handleInputChange}
                  className="border border-gray-300 rounded p-2 w-full text-sm"
                >
                  <option value="">{isBanglaMode ? "নির্বাচন করুন" : "Select"}</option>
                  {durationOptions.map(m => (
                    <option key={m} value={m}>{isBanglaMode ? convertToBengaliNumbers(m) : m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "পরিপক্কতার তারিখ" : "Maturity Date"}
                </label>
                <input
                  type="date"
                  name="maturity_date"
                  value={form.maturity_date}
                  onChange={handleInputChange}
                  className="border border-gray-300 rounded p-2 w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "পরিমাণ" : "Amount"} <span className="text-red-500">*</span>
                </label>
                <MultiLangNumberInput
                  name="amount"
                  value={form.amount}
                  onChange={handleInputChange}
                  className="border border-gray-300 rounded p-2 w-full text-sm"
                  parentClassName="w-full"
                  placeholder={isBanglaMode ? "পরিমাণ লিখুন" : "Enter amount"}
                  allowDecimals={true}
                  required={true}
                  preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                  enabledLanguages={['en', 'bn']}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "রেফারেন্স নম্বর" : "Reference No."}
                </label>
                <input
                  type="text"
                  name="reference_number"
                  value={form.reference_number}
                  onChange={handleInputChange}
                  className="border border-gray-300 rounded p-2 w-full text-sm"
                  placeholder={isBanglaMode ? "রেফারেন্স নম্বর লিখুন" : "FD receipt/certificate no."}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "পেমেন্ট ধরন" : "Payment Type"} <span className="text-red-500">*</span>
                </label>
                <select
                  name="payment_type"
                  value={form.payment_type}
                  onChange={handleInputChange}
                  className="border border-gray-300 rounded p-2 w-full text-sm"
                >
                  <option value="Cash">{isBanglaMode ? "নগদ" : "Cash"}</option>
                  <option value="Bank">{isBanglaMode ? "ব্যাংক" : "Bank"}</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "স্ট্যাটাস" : "Status"}
                </label>
                <select
                  name="status"
                  value={form.status}
                  onChange={handleInputChange}
                  disabled={originalStatus === "Closed"}
                  className={`border border-gray-300 rounded p-2 w-full text-sm ${originalStatus === "Closed" ? "bg-gray-100 cursor-not-allowed" : ""}`}
                >
                  {statusOptions.map(s => (
                    <option key={s.value} value={s.value}>
                      {isBanglaMode ? s.label.bn : s.label.en}
                    </option>
                  ))}
                </select>
              </div>
              {form.payment_type === "Bank" && (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "পেমেন্ট ব্যাংক" : "Payment Bank"} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={payBankSearchInput}
                      onChange={(e) => {
                        setPayBankSearchInput(e.target.value);
                        setPayBankDropdownVisible(true);
                        fetchBanks(e.target.value);
                      }}
                      onFocus={() => setPayBankDropdownVisible(true)}
                      placeholder={isBanglaMode ? "ব্যাংক নির্বাচন করুন" : "Select Bank"}
                      className="border border-gray-300 rounded p-2 w-full text-sm"
                    />
                    {payBankDropdownVisible && payFilteredBanks.length > 0 && (
                      <div className="absolute z-10 w-full bg-white border border-gray-300 rounded mt-1 max-h-40 overflow-y-auto shadow">
                        {payFilteredBanks.map(b => (
                          <div
                            key={b.id}
                            onClick={() => handlePayBankSelect(b.id, b.account_name)}
                            className={`p-2 text-sm cursor-pointer hover:bg-blue-100 ${form.bank_id === b.id ? "bg-blue-200" : ""}`}
                          >
                            {b.account_name}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
              {(form.status === "Matured" || form.status === "Closed") && (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "পরিপক্ক পরিমাণ" : "Matured Amount"} <span className="text-red-500">*</span>
                  </label>
                  <MultiLangNumberInput
                    name="matured_amount"
                    value={form.matured_amount}
                    onChange={handleInputChange}
                    className="border border-gray-300 rounded p-2 w-full text-sm"
                    parentClassName="w-full"
                    placeholder={isBanglaMode ? "পরিপক্ক পরিমাণ লিখুন" : "Enter matured amount"}
                    allowDecimals={true}
                    preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                    enabledLanguages={['en', 'bn']}
                  />
                </div>
              )}
              {form.status === "Closed" && (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "ক্লোজিং তারিখ" : "Closing Date"} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="closing_date"
                    value={form.closing_date}
                    onChange={handleInputChange}
                    className="border border-gray-300 rounded p-2 w-full text-sm"
                  />
                </div>
              )}

              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-1">
                  {isBanglaMode ? "মন্তব্য" : "Remarks"}
                </label>
                <textarea
                  name="remarks"
                  value={form.remarks}
                  onChange={handleInputChange}
                  rows="2"
                  className="border border-gray-300 rounded p-2 w-full text-sm resize-none"
                  placeholder={isBanglaMode ? "মন্তব্য লিখুন" : "Enter remarks"}
                />
              </div>
            </div>

            {form.status === "Closed" && (
              <div className="mt-4">
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded text-sm">
                  <p className="font-medium">
                    {isBanglaMode
                      ? "বিনিয়োগের পরিপক্ক পরিমাণটি যে ব্যাংক থেকে বিনিয়োগ করা হয়েছিল সেই ব্যাংকে নিষ্পত্তি হবে।"
                      : "The matured amount will be settled to the bank from which the investment was made."}
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-center space-x-4 mt-6">
              <button
                onClick={() => { setShowForm(false); setEditId(null); setIsEditing(false); setOriginalStatus(null); }}
                className="bg-gray-500 text-white px-6 py-2 rounded text-sm"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-green-500 text-white px-6 py-2 rounded text-sm disabled:opacity-60"
              >
                {saving
                  ? (isBanglaMode ? "সংরক্ষণ..." : "Saving...")
                  : (isEditing
                    ? (isBanglaMode ? "আপডেট" : "Update")
                    : (isBanglaMode ? "সংরক্ষণ" : "Save"))}
              </button>
            </div>
          </div>
        </div>
      )}

      {isViewModalOpen && viewItem && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-2xl mx-4 max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsViewModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "বিনিয়োগের বিবরণ" : "Investment Details"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "তারিখ" : "Date"}</label>
                  <span className="w-1/2 text-gray-600">{formatDateDisplay(viewItem.investment_date)}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "ধরন" : "Type"}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.investment_type || "N/A"}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "পরিমাণ" : "Amount"}</label>
                  <span className="w-1/2 text-gray-600">{formatNumber(viewItem.amount)}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "পেমেন্ট টাইপ" : "Payment Type"}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.payment_type || "N/A"}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "স্ট্যাটাস" : "Status"}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.status || "N/A"}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "রেফারেন্স নং" : "Reference No."}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.reference_number || "N/A"}</span>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "সুদের হার" : "Interest Rate"}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.interest_rate ? `${viewItem.interest_rate}%` : "N/A"}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "মেয়াদ" : "Duration"}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.duration_months ? `${viewItem.duration_months} ${isBanglaMode ? "মাস" : "months"}` : "N/A"}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "পরিপক্কতার তারিখ" : "Maturity Date"}</label>
                  <span className="w-1/2 text-gray-600">{formatDateDisplay(viewItem.maturity_date)}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "পরিপক্ক পরিমাণ" : "Matured Amount"}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.matured_amount ? formatNumber(viewItem.matured_amount) : "N/A"}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "বিনিয়োগ ব্যাংক" : "Investment Bank"}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.investment_bank_name || "N/A"}</span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">{isBanglaMode ? "পেমেন্ট ব্যাংক" : "Payment Bank"}</label>
                  <span className="w-1/2 text-gray-600">{viewItem.payment_bank_name || "N/A"}</span>
                </div>
              </div>
            </div>
            {viewItem.remarks && (
              <div className="mt-6">
                <label className="font-semibold text-gray-700">{isBanglaMode ? "মন্তব্য" : "Remarks"}</label>
                <p className="text-gray-600 mt-1">{viewItem.remarks}</p>
              </div>
            )}
            <div className="flex justify-center mt-6">
              <button
                onClick={() => setIsViewModalOpen(false)}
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

export const dynamic = "force-dynamic";
export default InvestmentPage;
