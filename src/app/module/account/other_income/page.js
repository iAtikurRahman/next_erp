"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import Select from "react-select";
import MultiLangNumberInput from "../../../_components/MultiLangNumberInput";
const OtherIncome = () => {
  // Function to convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (number) => {
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return number.toString().replace(/\d/g, digit => bengaliDigits[digit]);
  };

  const [allOtherIncome, setAllOtherIncome] = useState([]);
  const [cardTotal, setCardTotal] = useState(0);
  const [filters, setFilters] = useState({
    income_date: "",
    income_source: "",
    consumer_name: "",
  });

  const [bankAccounts, setBankAccounts] = useState([]);
  const [incomeSources, setIncomeSources] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [editOtherIncomeId, setEditOtherIncomeId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_other_income_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_other_income_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "other_income");
  const [userId, setUserId] = useState(1);
  const [accessRole, setAccessRole] = useState("");
  const [requiredFildMessage, setRequiredFildMessage] = useState("");
  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUser = localStorage.getItem("user_id");
    const savedAccessRole = localStorage.getItem("access_role") || "";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUser);
    setAccessRole(savedAccessRole);
  }, []);
  const [newOtherIncome, setNewOtherIncome] = useState({
    income_source: "",
    consumer_name: "",
    income_date: "",
    amount: "",
    payment_method: "",
    bank_id: null,
    remarks: "",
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
      fetchOtherIncome(token, currentPage);
      fetchIncomeSources(token);
      fetchPaymentMethods(token);
      fetchBankAccounts(token);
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
        ...(filters.income_date && { income_date: filters.income_date }),
        ...(filters.income_source && { income_source: filters.income_source }),
        ...(filters.consumer_name && { consumer_name: filters.consumer_name }),
      };
      const response = await axios.get("/api/auth/account/other_income/all_other_income", {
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

  const fetchOtherIncome = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get(
        "/api/auth/account/other_income/all_other_income",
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

  const fetchIncomeSources = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/account/other_income?type=income_source",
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
  const handleAddOtherIncome = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const todayDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    setNewOtherIncome({
      income_source: "",
      consumer_name: "",
      income_date: todayDate,
      amount: "",
      payment_method: "",
      bank_id: null,
      remarks: "",
      is_deleted: 0,
      updated_by: userId,
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleSaveOtherIncome = async () => {
    if (
      !newOtherIncome.income_source ||
      !newOtherIncome.consumer_name ||
      !newOtherIncome.income_date ||
      !newOtherIncome.amount ||
      !newOtherIncome.payment_method
    ) {
      setRequiredFildMessage(
        "Income Source, Consumer Name, Income Date, Amount, and Payment Method are required."
      );
      return;
    }

    setLoading(true);

    try {
      const requestData = {
        id: editOtherIncomeId,
        income_source: newOtherIncome.income_source,
        consumer_name: newOtherIncome.consumer_name,
        income_date: newOtherIncome.income_date,
        amount: newOtherIncome.amount,
        payment_method: newOtherIncome.payment_method,
        bank_id:
          newOtherIncome.payment_method === "Bank"
            ? newOtherIncome.bank_id
            : null,
        remarks: newOtherIncome.remarks,
        is_deleted: newOtherIncome.is_deleted,
        updated_by: newOtherIncome.updated_by,
        created_by: newOtherIncome.created_by,
      };
      console.log("form data ", requestData);
      if (isAdding) {
        requestData.created_by = userId;
        requestData.updated_by = userId;
      } else {
        requestData.updated_by = userId;
      }

      const url = isAdding
        ? "/api/auth/account/other_income"
        : `/api/auth/account/other_income?id=${editOtherIncomeId}`;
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
        await fetchOtherIncome(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          resResult.data.message ||
            (isAdding
              ? "Other Income added successfully!"
              : "Other Income updated successfully!")
        );
        setIsModalOpen(false);
        setEditOtherIncomeId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving other income:", error);
      setFeedbackMessage(
        `Failed to save other income: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteOtherIncome = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      const response = await axios.delete(
        `/api/auth/account/other_income?id=${id}&updated_by=${userId}`,
        {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
      );

      await fetchOtherIncome(token, currentPage);
      setFeedbackMessage(
        response?.data?.message || "Other Income deleted successfully."
      );
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Other Income: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditOtherIncome = (otherIncome) => {
    console.log("updataed map ", otherIncome);

    setNewOtherIncome(otherIncome);
    setEditOtherIncomeId(otherIncome.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredOtherIncome = allOtherIncome.filter((otherIncome) => {
    console.log("other income", otherIncome);
    console.log("other filters", filters);

    const { income_date, income_source, consumer_name } = filters;

    // Normalize income_date to 'YYYY-MM-DD' format (strip time part)
    const formattedIncomeDate = income_date
      ? new Date(income_date).toISOString().split("T")[0]
      : null;
    const formattedOtherIncomeDate = otherIncome.income_date
      ? new Date(otherIncome.income_date).toISOString().split("T")[0]
      : null;

    return (
      // Filter by income_date (compare date only, no time)
      (!income_date || formattedOtherIncomeDate === formattedIncomeDate) &&
      // Filter by income_source (if provided)
      (!income_source ||
        otherIncome.income_source
          .toLowerCase()
          .includes(income_source.toLowerCase())) &&
      // Filter by consumer_name (if provided)
      (!consumer_name ||
        otherIncome.consumer_name
          .toLowerCase()
          .includes(consumer_name.toLowerCase()))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_other_income_page", page);
    setCurrentPage(page);
    fetchOtherIncome(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleChange = (e, name) => {
    if (e?.target) {
      // For regular inputs (text, date, etc.)
      const { name, value } = e.target;
      setNewOtherIncome((prevState) => ({
        ...prevState,
        [name]: value,
      }));
    } else {
      // For React-Select
      setNewOtherIncome((prevState) => ({
        ...prevState,
        [name]: e ? e.value : "", // Handle clearing selection
      }));
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  const handleDownloadPDF = async () => {
    if (!filteredOtherIncome.length) {
      setFeedbackMessage(isBanglaMode ? "PDF এক্সপোর্টের জন্য কোনো ডেটা নেই" : "No data available for PDF export");
      return;
    }

    try {
      const html2pdf = (await import("html2pdf.js")).default;

      const currentDate = new Date();
      const formattedDate = currentDate.toLocaleDateString();
      const formattedTime = currentDate.toLocaleTimeString();

      const reportTitle = isBanglaMode ? "অন্যান্য আয় রিপোর্ট" : "Other Income Report";

      setFeedbackMessage(isBanglaMode ? "হেডার তৈরি হচ্ছে..." : "Generating header...");
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const grandTotal = filteredOtherIncome.reduce((sum, row) => sum + parseFloat(row?.amount || 0), 0).toFixed(2);

      const pdfElement = document.createElement("div");
      pdfElement.style.width = "100%";
      pdfElement.style.maxWidth = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.boxSizing = "border-box";
      pdfElement.style.margin = "0 auto";

      pdfElement.innerHTML = `

        <div style="text-align: center; margin-bottom: 15px;">
          ${companyHeaderHTML}
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "ক্রমিক নং" : "SL No"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "আয়ের তারিখ" : "Income Date"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "আয়ের উৎস" : "Income Source"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "গ্রাহক নাম" : "Consumer Name"}</th>
              <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "পরিমাণ" : "Amount"}</th>
            </tr>
          </thead>
          <tbody>
            ${filteredOtherIncome.map((row, index) => {
              const sl = isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1;
              const date = row?.income_date
                ? new Date(row.income_date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
                : "N/A";
              const amount = isBanglaMode
                ? convertToBengaliNumbers(parseFloat(row?.amount || 0).toFixed(2))
                : parseFloat(row?.amount || 0).toFixed(2);
              return `
              <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
                <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">${sl}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd;">${date}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd;">${row?.income_source || "N/A"}</td>
                <td style="padding: 6px 4px; border: 1px solid #ddd;">${row?.consumer_name || "N/A"}</td>
                <td style="padding: 6px 4px; text-align: right; border: 1px solid #ddd;">${amount}</td>
              </tr>`;
            }).join("")}
          </tbody>
          <tfoot>
            <tr style="background-color: #d1fae5; font-weight: bold;">
              <td colspan="4" style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? "মোট:" : "Total:"}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right; font-family: monospace;">${isBanglaMode ? convertToBengaliNumbers(grandTotal) : grandTotal}</td>
            </tr>
          </tfoot>
        </table>

        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div></div>
          <div><p style="margin: 0;">${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${formattedDate}</p></div>
        </div>

        <div style="display: flex; justify-content: space-between; margin-top: 40px; font-size: 10px;">
          <div style="width: 30%;">
            <p style="margin: 0;">__________________</p>
            <p style="margin: 4px 0 0 0;">${isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"}</p>
          </div>
          <div style="width: 30%; text-align: center;">
            <p style="margin: 0;">________________</p>
            <p style="margin: 4px 0 0 0;">${isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"}</p>
          </div>
          <div style="width: 30%; text-align: right;">
            <p style="margin: 0;">________________</p>
            <p style="margin: 4px 0 0 0;">${isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}</p>
          </div>
        </div>
      `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `other-income-report-${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}.pdf`,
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

      const pdfBlob = await html2pdf().set(opt).from(pdfElement).output("blob");
      document.body.removeChild(pdfElement);

      const pdfUrl = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(pdfUrl, "_blank");
      if (printWindow) {
        printWindow.onload = function () {
          printWindow.focus();
          printWindow.print();
          setTimeout(() => URL.revokeObjectURL(pdfUrl), 5000);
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

      setFeedbackMessage(isBanglaMode ? "✅ পিডিএফ সফলভাবে তৈরি হয়েছে!" : "✅ PDF generated successfully!");
      setTimeout(() => setFeedbackMessage(""), 2000);
    } catch (error) {
      console.error("❌ Error generating PDF:", error);
      setFeedbackMessage(isBanglaMode ? "❌ পিডিএফ তৈরিতে ব্যর্থ হয়েছে।" : "❌ Failed to generate PDF. Please try again.");
    }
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
          {isBanglaMode ? "অন্যান্য আয়" : "Other Income"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="date"
              name="income_date"
              placeholder={
                isBanglaMode ? "তারিখ দ্বারা ফিল্টার করুন" : "Filter by Date"
              }
              value={filters.income_date}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <select
              name="income_source"
              value={filters.income_source}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "আয়ের উৎস দ্বারা ফিল্টার করুন"
                  : "Filter by Income Source"}
              </option>
              {incomeSources.map((source, index) => (
                <option key={index} value={source}>
                  {source}
                </option>
              ))}
            </select>
            <input
              type="text"
              name="consumer_name"
              placeholder={
                isBanglaMode
                  ? "গ্রাহক দ্বারা ফিল্টার করুন"
                  : "Filter by Consumer"
              }
              value={filters.consumer_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          <button
            onClick={handleDownloadPDF}
            className="bg-green-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "পিডিএফ" : "PDF"}
          </button>
          {canAdd && <button
            onClick={handleAddOtherIncome}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "অন্যান্য আয় যোগ" : "Add Other Income"}
          </button>}
        </div>

        {/* Total Other Income Card */}
        <div className="mb-4 w-11/12 max-w-7xl bg-white p-4 shadow-md rounded-lg">
          <div className="flex justify-center items-center space-x-2">
            <h3 className="text-base font-semibold text-gray-700">
              {isBanglaMode ? "মোট অন্যান্য আয়:" : "Total Other Income:"}
            </h3>
            <p className="text-lg font-bold text-green-600">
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
                    {isBanglaMode ? "আয়ের তারিখ" : "Income Date"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "আয়ের উৎস" : "Income Source"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "গ্রাহক নাম" : "Consumer Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ" : "Amount"}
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
                {filteredOtherIncome.map((otherIncome, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {otherIncome?.income_date
                        ? isBanglaMode 
                          ? convertToBengaliNumbers(new Date(otherIncome.income_date).toLocaleDateString(
                              "en-US",
                              {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                              }
                            ))
                          : new Date(otherIncome.income_date).toLocaleDateString(
                              "en-US",
                              {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                              }
                            )
                        : (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {otherIncome?.income_source || (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {otherIncome?.consumer_name || (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(Number(otherIncome?.amount || 0).toLocaleString())
                        : Number(otherIncome?.amount || 0).toLocaleString()
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {otherIncome?.created_by_name || (isBanglaMode ? "এন/এ" : "N/A")}
                    </td>
                    <td className="py-2 px-4 align-middle text-right">
                      {Number(otherIncome?.flag) === 1 ? (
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
                            onClick={() => handleEditOtherIncome(otherIncome)}
                            title="Edit"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>}
                          {canDelete && <button
                            onClick={() => handleDeleteOtherIncome(otherIncome.id)}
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
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto transition-all duration-300 relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-3xl text-red-600 hover:text-gray-800 focus:outline-none"
            >
              &times;
            </button>
            <h2 className="text-4xl font-semibold mb-4 text-center text-gray-800">
              {isBanglaMode ? "অন্যান্য আয়" : "Other Income"}
            </h2>

            {/* Feedback Message (Centered and Dynamically Sized) */}
            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            {/* Form */}
            <form autoComplete="off" className="space-y-8">
              {/* Income Source */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "আয়ের উৎস:" : "Income Source:"}
                </label>
                <Select
                  value={
                    newOtherIncome.income_source
                      ? incomeSources
                          .map((source) => ({ value: source, label: source }))
                          .find(
                            (option) =>
                              option.value === newOtherIncome.income_source
                          )
                      : null
                  }
                  onChange={(selectedOption) =>
                    handleChange(
                      { value: selectedOption.value },
                      "income_source"
                    )
                  }
                  options={incomeSources.map((source) => ({
                    value: source,
                    label: source,
                  }))}
                  className="w-full text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 h-12"
                  styles={{
                    control: (base) => ({
                      ...base,
                      height: "48px",
                      minHeight: "48px",
                    }),
                  }}
                />
              </div>

              {/* Consumer Name */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "গ্রাহক নাম:" : "Consumer Name:"}
                </label>
                <input
                  type="text"
                  name="consumer_name"
                  value={newOtherIncome.consumer_name}
                  onChange={handleChange}
                  placeholder={isBanglaMode ? "গ্রাহক নাম" : "Consumer Name"}
                  className="w-full border border-gray-300 rounded-lg p-4 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 h-12"
                />
              </div>

              {/* Income Date */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "আয়ের তারিখ:" : "Income Date:"}
                </label>
                <input
                  type="date"
                  name="income_date"
                  value={
                    newOtherIncome.income_date
                      ? new Date(newOtherIncome.income_date)
                          .toISOString()
                          .split("T")[0]
                      : ""
                  }
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg p-4 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 h-12"
                />
              </div>

              {/* Payment Method */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "পেমেন্ট পদ্ধতি:" : "Payment Method:"}
                </label>
                <Select
                  value={
                    newOtherIncome.payment_method
                      ? paymentMethods
                          .map((method) => ({ value: method, label: method }))
                          .find(
                            (option) =>
                              option.value === newOtherIncome.payment_method
                          )
                      : null
                  }
                  onChange={(selectedOption) =>
                    handleChange(
                      { value: selectedOption ? selectedOption.value : null },
                      "payment_method"
                    )
                  }
                  options={paymentMethods.map((method) => ({
                    value: method,
                    label: method,
                  }))}
                  className="w-full text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 h-12"
                  styles={{
                    control: (base) => ({
                      ...base,
                      height: "48px",
                      minHeight: "48px",
                    }),
                  }}
                />
              </div>

              {/* Bank Selection (Conditional) */}
              {newOtherIncome.payment_method === "Bank" && (
                <div className="flex items-center space-x-4">
                  <label className="w-1/3 text-right text-lg text-gray-700">
                    {isBanglaMode ? "ব্যাংক:" : "Bank:"}
                  </label>
                  <Select
                    value={
                      newOtherIncome.bank_id
                        ? bankAccounts
                            .map((bank) => ({
                              value: bank.id,
                              label: bank.account_name,
                            }))
                            .find(
                              (option) =>
                                option.value === newOtherIncome.bank_id
                            )
                        : null
                    }
                    onChange={(selectedOption) =>
                      handleChange(selectedOption, "bank_id")
                    }
                    options={bankAccounts.map((bank) => ({
                      value: bank.id,
                      label: bank.account_name,
                    }))}
                    isSearchable={true}
                    isClearable={true}
                    className="w-full text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 h-12"
                    styles={{
                      control: (base) => ({
                        ...base,
                        height: "48px",
                        minHeight: "48px",
                      }),
                    }}
                  />
                </div>
              )}

              {/* Amount */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "পরিমাণ:" : "Amount:"}
                </label>
                <MultiLangNumberInput
                  name="amount"
                  value={newOtherIncome.amount}
                  onChange={handleChange}
                  placeholder={isBanglaMode ? "পরিমাণ" : "Amount"}
                  parentClassName="w-full"
                  className="w-full border border-gray-300 rounded-lg p-4 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 h-12"
                  allowDecimals={true}
                  allowNegative={false}
                  enabledLanguages={['bn', 'en']}
                  preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                />
              </div>

              {/* Remarks */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "মন্তব্য:" : "Remarks:"}
                </label>
                <input
                  type="text"
                  name="remarks"
                  value={newOtherIncome.remarks}
                  onChange={handleChange}
                  placeholder={isBanglaMode ? "মন্তব্য" : "Remarks"}
                  className="w-full border border-gray-300 rounded-lg p-4 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 h-12"
                />
              </div>
            </form>

            <div className="flex justify-end mt-8 space-x-6">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-gray-500"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveOtherIncome}
                className="bg-green-500 hover:bg-green-600 text-white px-6 py-3 rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                {isAdding
                  ? isBanglaMode
                    ? "সংরক্ষণ"
                    : "Save"
                  : isBanglaMode
                  ? "আপডেট"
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

export default OtherIncome;
