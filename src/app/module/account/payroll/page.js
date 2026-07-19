"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";
import { getLocalStorage, setLocalStorage } from "../../../_utils/localStorage";

const Payroll = () => {
  const router = useRouter();
  const [payrolls, setPayrolls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "payroll");
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_payroll_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_payroll_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({ office: "", year: "", month: "" });
  const [offices, setOffices] = useState([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("account_payroll_page", currentPage);
    }
  }, [currentPage]);

  const convertToBengaliNumbers = (text) => {
    if (!text) return text;
    const bengaliNumbers = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
  };

  useEffect(() => {
    const savedBarMode = getLocalStorage("isBarMode") === "true";
    const savedBanglaMode = getLocalStorage("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data && response.data.token) {
          setToken(response.data.token);
        }
      } catch (error) {
        setFeedbackMessage("Failed to retrieve authentication token");
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (token) {
      fetchPayrolls(token, currentPage);
      fetchOffices();
    }
  }, [token, currentPage]);

  const fetchOffices = async () => {
    try {
      const response = await axios.get("/api/auth/administration/warehouse", {
        params: { action: "offices" },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.data)) {
        setOffices(response.data.data);
      }
    } catch (error) {
      console.error("Failed to fetch offices", error);
    }
  };

  const fetchPayrolls = async (token, page) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/account/payroll", {
        params: { page },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && response.data.success) {
        setPayrolls(response.data.data || []);
        setTotalPages(response.data.totalPages || 1);
      }
    } catch (error) {
      setFeedbackMessage("Failed to fetch payroll data");
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };



  const handleDelete = async (id) => {
    if (!confirm(isBanglaMode ? "আপনি কি মুছে ফেলতে চান?" : "Are you sure you want to delete?")) return;
    try {
      await axios.delete(`/api/auth/account/payroll?id=${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchPayrolls(token, currentPage);
    } catch (error) {
      setFeedbackMessage("Failed to delete payroll");
    }
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    setLocalStorage("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    setLocalStorage("isBanglaMode", newLanguageMode);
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
        <h1 className="text-2xl font-bold mb-6 mt-4">
          {isBanglaMode ? "বেতন ব্যবস্থাপনা" : "Payroll Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filter Row */}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <select
            name="office"
            value={filters.office}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">{isBanglaMode ? "সব অফিস" : "Filter By Office Name"}</option>
            {offices.map((office) => (
              <option key={office.id} value={office.name}>{office.name}</option>
            ))}
          </select>

          <select
            name="year"
            value={filters.year}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">{isBanglaMode ? "সব বছর" : "Filter By Year"}</option>
            {Array.from({ length: new Date().getFullYear() - 2019 }, (_, i) => 2020 + i).reverse().map((y) => (
              <option key={y} value={String(y)}>{isBanglaMode ? convertToBengaliNumbers(String(y)) : y}</option>
            ))}
          </select>

          <select
            name="month"
            value={filters.month}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">{isBanglaMode ? "সব মাস" : "Filter By Month"}</option>
            {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => (
              <option key={m} value={m}>{isBanglaMode ? ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"][i] : m}</option>
            ))}
          </select>

          <button
            onClick={() => router.push("/module/account/payroll/add_payment")}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "বেতন যোগ করুন" : "Add Payroll"}
          </button>
        </div>

        <div className="w-11/12 max-w-7xl overflow-x-auto">
          {loading ? (
            <p className="text-center text-gray-500">Loading...</p>
          ) : (
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200 text-center">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "অফিস" : "Office"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বছর" : "Year"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মাস" : "Month"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বেতন" : "Salary"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বোনাস" : "Bonus"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ফোন বিল" : "Phone Bill"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ঋণ" : "Loan"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "আয়কর" : "Income Tax"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মোট বিতরণ" : "Total Disbursement"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "স্ট্যাটাস" : "Status"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "ক্রিয়া" : "Action"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {payrolls.length === 0 ? (
                  <tr>
                    <td colSpan="12" className="py-8 text-center text-gray-500">
                      {isBanglaMode ? "কোনো তথ্য পাওয়া যায়নি" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  payrolls
                    .filter((p) => {
                      if (filters.office && p.office_name !== filters.office) return false;
                      if (filters.year && p.payroll_year !== filters.year) return false;
                      if (filters.month && p.payroll_month !== filters.month) return false;
                      return true;
                    })
                    .map((payroll, index) => (
                    <tr key={payroll.id || index} className="border-t hover:bg-gray-100">
                      <td className="py-2 px-4 text-left">
                        {payroll.office_name || "N/A"}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode
                          ? convertToBengaliNumbers(payroll.payroll_year || "")
                          : payroll.payroll_year || "N/A"}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {payroll.payroll_month || "N/A"}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode
                          ? convertToBengaliNumbers(Number(payroll.salary_amount || 0).toLocaleString())
                          : Number(payroll.salary_amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode
                          ? convertToBengaliNumbers(Number(payroll.bonus_amount || 0).toLocaleString())
                          : Number(payroll.bonus_amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode
                          ? convertToBengaliNumbers(Number(payroll.phone_bill_amount || 0).toLocaleString())
                          : Number(payroll.phone_bill_amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode
                          ? convertToBengaliNumbers(Number(payroll.loan_deduction || 0).toLocaleString())
                          : Number(payroll.loan_deduction || 0).toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode
                          ? convertToBengaliNumbers(Number(payroll.tax_amount || 0).toLocaleString())
                          : Number(payroll.tax_amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2 px-4 font-semibold text-center">
                        {isBanglaMode
                          ? convertToBengaliNumbers(Number(payroll.total_salary_disbursement_amount || 0).toLocaleString())
                          : Number(payroll.total_salary_disbursement_amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          payroll.is_paid === 1
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}>
                          {payroll.is_paid === 1
                            ? (isBanglaMode ? "পরিশোধিত" : "Paid")
                            : (isBanglaMode ? "অপরিশোধিত" : "Unpaid")}
                        </span>
                      </td>
                      <td className="py-2 px-4 text-center">
                        {payroll.created_by_name || (isBanglaMode ? "এন/এ" : "N/A")}
                      </td>
                      <td className="py-2 px-4 text-right">
                        <div className="flex justify-center space-x-1">
                          <button
                            onClick={() => window.open(`/module/account/payroll/view/${payroll.id}`, "_blank")}
                            title="View"
                            className="p-1 text-blue-600 rounded hover:bg-blue-100"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-5 w-5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                              <path
                                fillRule="evenodd"
                                d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                          {canDelete && <button
                            onClick={() => handleDelete(payroll.id)}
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
                  ))
                )}
              </tbody>
            </table>
          )}

          {/* Pagination */}
          <div className="mt-4 mb-2 flex justify-between items-center">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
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
                      onClick={() => setCurrentPage(item)}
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
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
            >
              {isBanglaMode ? "পরবর্তী" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export const dynamic = "force-dynamic";

export default Payroll;

