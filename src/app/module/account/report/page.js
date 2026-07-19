"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";

const CompanyReport = () => {
  // States for report data
  const [reportData, setReportData] = useState([]);
  const [filters, setFilters] = useState({
    reportType: "customer", // customer, supplier, sale, production
    timeRange: "daily", // daily, weekly, monthly, yearly
    startDate: "",
    endDate: "",
    searchQuery: "",
  });

  // UI states
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_report_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);

  // Dropdown states
  const [reportTypeDropdownOpen, setReportTypeDropdownOpen] = useState(false);
  const [timeRangeDropdownOpen, setTimeRangeDropdownOpen] = useState(false);

  // Report configurations
  const reportTypes = [
    { id: "customer", name: "Customer" },
    { id: "supplier", name: "Supplier" },
    { id: "sale", name: "Sale" },
    { id: "production", name: "Production" },
  ];

  const timeRanges = [
    { id: "daily", name: "Daily" },
    { id: "weekly", name: "Weekly" },
    { id: "monthly", name: "Monthly" },
    { id: "yearly", name: "Yearly" },
  ];

  // Column definitions for different report types
  const columnDefinitions = {
    customer: ["Name", "Total Orders", "Total Amount", "Last Order Date"],
    supplier: ["Name", "Total Purchases", "Total Amount", "Last Supply Date"],
    sale: ["Invoice No", "Customer", "Amount", "Date", "Status"],
    production: ["Batch No", "Product", "Quantity", "Date", "Status"],
  };

  // Set initial dates (today for start and end date)
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    setFilters(prev => ({
      ...prev,
      startDate: today,
      endDate: today
    }));
  }, []);

  // useEffect for local storage and initial setup
  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  // Fetch the token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get('/api/auth/token');
        if (response.data && response.data.token) {
          setToken(response.data.token);
        } else {
          throw new Error('Token not found in response');
        }
      } catch (error) {
        setFeedbackMessage(`Failed to retrieve authentication token: ${error.message}`);
      }
    };

    fetchToken();
  }, []);

  // Effect to fetch report data when token, currentPage, or filters change
  useEffect(() => {
    if (token) {
      fetchReportData(token, currentPage);
    }
  }, [token, currentPage, filters.reportType, filters.timeRange]);

  // Function to fetch report data
  const fetchReportData = async (token, currentPage) => {
    setLoading(true);
    setFeedbackMessage("");
    
    try {
      // Determine the API endpoint based on report type
      let endpoint;
      switch (filters.reportType) {
        case "customer":
          endpoint = "/api/auth/account/report?flag=customer";
          break;
        case "supplier":
          endpoint = "/api/auth/account/report?flag=supplier";
          break;
        case "sale":
          endpoint = "/api/auth/account/report?flag=sale";
          break;
        case "production":
          endpoint = "/api/auth/account/report?flag=production";
          break;
        default:
          endpoint = "/api/auth/account/report?flag=customer";
      }

      const params = {
        page: currentPage,
        time_range: filters.timeRange,
        start_date: filters.startDate,
        end_date: filters.endDate,
        search: filters.searchQuery
      };

      const response = await axios.get(endpoint, {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setReportData(response.data.data);
        setTotalPages(Math.ceil(response.data.total / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
        setReportData([]);
        setTotalPages(0);
      }
    } catch (error) {
      console.error(
        "Error fetching report data:",
        error.response || error.message
      );
      setFeedbackMessage(`Failed to fetch ${filters.reportType} report: ${error.response?.data?.message || "Unknown error"}`);
      setReportData([]);
    } finally {
      setLoading(false);
    }
  };

  // Handle filter changes
  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Reset to first page when filters change
    setCurrentPage(1);
  };

  // Handle search 
  const handleSearch = () => {
    fetchReportData(token, 1);
  };

  // Handle page navigation
  const handlePageChange = (page) => {
    sessionStorage.setItem("account_report_page", page);
    setCurrentPage(page);
  };

  // UI mode handlers
  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  
  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  // Export report to Excel/CSV
  const handleExportReport = async () => {
    setFeedbackMessage("");
    setLoading(true);
    
    try {
      // Determine the export endpoint based on report type
      const endpoint = `/api/auth/report/export/${filters.reportType}`;
      
      const params = {
        time_range: filters.timeRange,
        start_date: filters.startDate,
        end_date: filters.endDate,
        search: filters.searchQuery
      };

      const response = await axios.get(endpoint, {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        responseType: 'blob', // Important for file download
      });

      // Create a download link and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${filters.reportType}_report_${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      setFeedbackMessage("Report exported successfully!");
    } catch (error) {
      console.error("Error exporting report:", error);
      setFeedbackMessage(`Failed to export report: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Get currently selected report type and time range names
  const getSelectedReportTypeName = () => {
    return reportTypes.find(type => type.id === filters.reportType)?.name || "Customer";
  };
  
  const getSelectedTimeRangeName = () => {
    return timeRanges.find(range => range.id === filters.timeRange)?.name || "Daily";
  };

  // Generate table columns based on report type
  const getColumns = () => {
    return columnDefinitions[filters.reportType] || [];
  };

  // Dropdown component for filters
  const FilterDropdown = ({ 
    isOpen, 
    onToggle, 
    options, 
    selectedId,
    onSelect
  }) => (
    <div className="relative w-full">
      <div 
        onClick={onToggle}
        className="w-full border border-gray-300 rounded p-3 cursor-pointer flex justify-between items-center"
      >
        <span>
          {options.find(option => option.id === selectedId)?.name || options[0].name}
        </span>
        <span className="text-gray-500">▼</span>
      </div>
      
      {isOpen && (
        <div className="absolute z-10 w-full bg-white border border-gray-300 rounded mt-1 shadow-lg">
          <ul className="max-h-60 overflow-y-auto">
            {options.map((option) => (
              <li 
                key={option.id}
                onClick={() => {
                  onSelect(option.id);
                  onToggle();
                }}
                className={`p-3 hover:bg-gray-100 cursor-pointer ${selectedId === option.id ? 'bg-blue-100' : ''}`}
              >
                {option.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold my-6">
          {isBanglaMode ? "কোম্পানি রিপোর্ট" : "Company Report"}
        </h1>

        {feedbackMessage && (
          <div className={`mb-4 p-2 ${feedbackMessage.includes('Failed') ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'} rounded w-11/12 max-w-7xl`}>
            {feedbackMessage}
          </div>
        )}

        {/* Report Controls */}
        <div className="w-11/12 max-w-7xl bg-white p-6 rounded-lg shadow-md mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Report Type Dropdown */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {isBanglaMode ? "রিপোর্ট টাইপ" : "Report Type"}
              </label>
              <FilterDropdown 
                isOpen={reportTypeDropdownOpen}
                onToggle={() => setReportTypeDropdownOpen(!reportTypeDropdownOpen)}
                options={reportTypes}
                selectedId={filters.reportType}
                onSelect={(value) => handleFilterChange('reportType', value)}
              />
            </div>

            {/* Time Range Dropdown */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {isBanglaMode ? "সময়কাল" : "Time Range"}
              </label>
              <FilterDropdown 
                isOpen={timeRangeDropdownOpen}
                onToggle={() => setTimeRangeDropdownOpen(!timeRangeDropdownOpen)}
                options={timeRanges}
                selectedId={filters.timeRange}
                onSelect={(value) => handleFilterChange('timeRange', value)}
              />
            </div>

            {/* Start Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {isBanglaMode ? "শুরুর তারিখ" : "Start Date"}
              </label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                className="w-full border border-gray-300 rounded p-3"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {isBanglaMode ? "শেষ তারিখ" : "End Date"}
              </label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                className="w-full border border-gray-300 rounded p-3"
              />
            </div>

            {/* Search Input */}
            <div className="flex flex-col">
            <label className="block text-sm font-medium text-gray-700 mb-1">
                {isBanglaMode ? "অনুসন্ধান" : "Search"}
            </label>
            <div className="flex w-full">
                <input
                type="text"
                autoComplete="off"
                placeholder={isBanglaMode ? "অনুসন্ধান করুন..." : "Search..."}
                value={filters.searchQuery}
                onChange={(e) => handleFilterChange('searchQuery', e.target.value)}
                className="w-full border border-gray-300 rounded-l-md p-3"
                />
                <button
                onClick={handleSearch}
                className="bg-blue-500 text-white px-4 rounded-r-md whitespace-nowrap"
                >
                {isBanglaMode ? "খুঁজুন" : "Search"}
                </button>
            </div>
            </div>
          </div>
          {/* Action Buttons */}
          <div className="mt-6 flex justify-end">
            <button
              onClick={handleExportReport}
              disabled={loading}
              className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded flex items-center"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              {isBanglaMode ? "রিপোর্ট ডাউনলোড করুন" : "Export Report"}
            </button>
          </div>
        </div>

        {/* Report Title */}
        <div className="w-11/12 max-w-7xl mb-4">
          <h2 className="text-xl font-semibold">
            {isBanglaMode 
              ? `${getSelectedReportTypeName()} রিপোর্ট (${getSelectedTimeRangeName()})`
              : `${getSelectedReportTypeName()} Report (${getSelectedTimeRangeName()})`
            }
          </h2>
        </div>

        {/* Reports Table */}
        {loading ? (
          <div className="w-11/12 max-w-7xl flex justify-center items-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
              <p className="mt-4 text-gray-600">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
            </div>
          </div>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <div className="bg-white shadow-md rounded-lg overflow-hidden">
              {reportData.length > 0 ? (
                <table className="min-w-full">
                  <thead className="bg-gray-200">
                    <tr>
                      {getColumns().map((column, index) => (
                        <th key={index} className="py-3 px-4 font-semibold text-gray-700 text-left">
                          {isBanglaMode ? translateColumnToBangla(column) : column}
                        </th>
                      ))}
                      <th className="py-3 px-4 font-semibold text-gray-700 text-right">
                        {isBanglaMode ? "বিস্তারিত" : "Details"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.map((item, index) => (
                      <tr key={index} className="border-t border-gray-200 hover:bg-gray-50">
                        {/* Dynamically render cells based on report type */}
                        {filters.reportType === "customer" && (
                          <>
                            <td className="py-3 px-4 text-left">{item.name || "N/A"}</td>
                            <td className="py-3 px-4 text-center">{item.total_orders || 0}</td>
                            <td className="py-3 px-4 text-center">{item.total_amount || 0}</td>
                            <td className="py-3 px-4 text-center">{item.last_order_date || "N/A"}</td>
                          </>
                        )}
                        {filters.reportType === "supplier" && (
                          <>
                            <td className="py-3 px-4 text-center">{item.name || "N/A"}</td>
                            <td className="py-3 px-4 text-center">{item.total_purchases || 0}</td>
                            <td className="py-3 px-4 text-center">{item.total_amount || 0}</td>
                            <td className="py-3 px-4 text-center">{item.last_supply_date || "N/A"}</td>
                          </>
                        )}
                        {filters.reportType === "sale" && (
                          <>
                            <td className="py-3 px-4 text-center">{item.invoice_no || "N/A"}</td>
                            <td className="py-3 px-4 text-center">{item.customer_name || "N/A"}</td>
                            <td className="py-3 px-4 text-center">{item.amount || 0}</td>
                            <td className="py-3 px-4 text-center">{item.date || "N/A"}</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`px-2 py-1 rounded text-xs ${
                                item.status === 'paid' ? 'bg-green-100 text-green-800' : 
                                item.status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 
                                'bg-red-100 text-red-800'
                              }`}>
                                {item.status || "N/A"}
                              </span>
                            </td>
                          </>
                        )}
                        {filters.reportType === "production" && (
                          <>
                            <td className="py-3 px-4 text-center">{item.batch_no || "N/A"}</td>
                            <td className="py-3 px-4 text-center">{item.product_name || "N/A"}</td>
                            <td className="py-3 px-4 text-center">{item.quantity || 0}</td>
                            <td className="py-3 px-4 text-center">{item.date || "N/A"}</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`px-2 py-1 rounded text-xs ${
                                item.status === 'completed' ? 'bg-green-100 text-green-800' : 
                                item.status === 'in-progress' ? 'bg-blue-100 text-blue-800' : 
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                                {item.status || "N/A"}
                              </span>
                            </td>
                          </>
                        )}
                        <td className="py-3 px-4 text-right">
                          <button 
                            className="text-blue-500 hover:text-blue-700"
                            onClick={() => window.open(`/dashboard/${filters.reportType}/detail/${item.id}`, '_blank')}
                          >
                            {isBanglaMode ? "বিস্তারিত দেখুন" : "View Details"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="p-6 text-center text-gray-500">
                  {isBanglaMode ? "কোন তথ্য পাওয়া যায়নি" : "No data found"}
                </div>
              )}
            </div>

            {/* Pagination */}
            {totalPages > 0 && (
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
            )}
          </div>
        )}
      </div>
    </>
  );
};

// Helper function to translate column names to Bangla
function translateColumnToBangla(column) {
  const translations = {
    "Name": "নাম",
    "Total Orders": "মোট অর্ডার",
    "Total Amount": "মোট পরিমাণ",
    "Last Order Date": "শেষ অর্ডারের তারিখ",
    "Total Purchases": "মোট ক্রয়",
    "Last Supply Date": "শেষ সরবরাহের তারিখ",
    "Invoice No": "চালান নং",
    "Customer": "গ্রাহক",
    "Amount": "পরিমাণ",
    "Date": "তারিখ",
    "Status": "অবস্থা",
    "Batch No": "ব্যাচ নং",
    "Product": "পণ্য",
    "Quantity": "পরিমাণ"
  };
  
  return translations[column] || column;
}

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default CompanyReport;