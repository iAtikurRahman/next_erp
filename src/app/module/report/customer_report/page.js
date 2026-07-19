"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { useRouter } from "next/navigation";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
// Import the reusable company header utility from hatchery report
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../_components/PermissionsContext";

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

const CustomerReport = () => {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState([]);
  const [allSuppliers, setAllSuppliers] = useState([]); // Add this missing state
  const [filters, setFilters] = useState({
    supplier_organization_name: "",
    ownerName: "",
  });

  // States for sidebar collapse and dark mode
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("customer_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("customer_report_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("")
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);

  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "customer_report");
  const [areaInfo, setAreaInfo] = useState([]);
  const [isMounted, setIsMounted] = useState(false);

  // Add hydration state to prevent SSR/client mismatch
  const [isClient, setIsClient] = useState(false);

  // Add ref for PDF generation
  const componentRef = useRef(null);

  const getDueAmount = (supplier) => {
    return Number(supplier?.remaining_balance || 0);
  };

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    // Set client flag and load preferences
    setIsClient(true);

    if (typeof window !== "undefined") {
      const savedBarMode = localStorage.getItem("isBarMode") === "true";
      const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
      setIsBarMode(savedBarMode);
      setIsBanglaMode(savedBanglaMode);
    }
  }, []);

  // Fixed date formatting function to prevent hydration errors
  const formatDateConsistently = (date = new Date()) => {
    if (!isClient) {
      // Return a consistent format during SSR
      return "";
    }

    try {
      // Use a consistent date format that works across all locales
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${day}/${month}/${year}`; // DD/MM/YYYY format
    } catch (error) {
      console.error("Error formatting date:", error);
      return "";
    }
  };

  // Fixed time formatting function
  const formatTimeConsistently = (date = new Date()) => {
    if (!isClient) {
      return "";
    }

    try {
      const hours = String(date.getHours()).padStart(2, "0");
      const minutes = String(date.getMinutes()).padStart(2, "0");
      const seconds = String(date.getSeconds()).padStart(2, "0");
      return `${hours}:${minutes}:${seconds}`;
    } catch (error) {
      console.error("Error formatting time:", error);
      return "";
    }
  };

  // UPDATED PDF GENERATION FUNCTION with reusable company header utility
  // Now uses the same createPrintableCompanyHeader function as hatchery report
  const handleDownloadPDF = async () => {
    if (!isClient || !isMounted || typeof window === "undefined") return;

    try {
      setFeedbackMessage("Preparing PDF data...");

      // Use the already-filtered data shown on screen — guarantees PDF matches screen
      const pdfData = filteredSupplier;

      if (!pdfData || pdfData.length === 0) {
        setFeedbackMessage("No data available for PDF generation");
        return;
      }

      const html2pdf = (await import("html2pdf.js")).default;
      const currentDate = new Date();

      const formatDateConsistently = (date = new Date()) => {
        try {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, "0");
          const day = String(date.getDate()).padStart(2, "0");
          return `${day}/${month}/${year}`; // DD/MM/YYYY format
        } catch (error) {
          console.error("Error formatting date:", error);
          return "";
        }
      };

      const formatTimeConsistently = (date = new Date()) => {
        try {
          const hours = String(date.getHours()).padStart(2, "0");
          const minutes = String(date.getMinutes()).padStart(2, "0");
          const seconds = String(date.getSeconds()).padStart(2, "0");
          return `${hours}:${minutes}:${seconds}`;
        } catch (error) {
          console.error("Error formatting time:", error);
          return "";
        }
      };

      const formattedDate = formatDateConsistently(currentDate);
      const formattedTime = formatTimeConsistently(currentDate);

      // Generate dynamic company header using the reusable utility from hatchery report
      setFeedbackMessage("Generating header...");
      const reportTitle = isBanglaMode ? "গ্রাহক রিপোর্ট" : "Customer Report";
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      // Build table rows from pdfData
      const tableRows = pdfData
        .map(
          (supplier, idx) => {
            const receivableAmount = getDueAmount(supplier);
            const isNegative = receivableAmount < 0;
            return `
        <tr style="${
          idx % 2 === 0
            ? "background-color: #fafafa;"
            : "background-color: #ffffff;"
        }">
          <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center; width: 8%;">${
            idx + 1
          }</td>
          <td style="padding: 8px 4px; border: 1px solid #ddd; word-wrap: break-word; white-space: normal; width: 20%;">${
            supplier?.customer_organization_name || "N/A"
          }</td>
          <td style="padding: 8px 4px; border: 1px solid #ddd; word-wrap: break-word; white-space: normal; width: 22%;">${
            supplier?.owner_name || "N/A"
          }</td>
          <td style="padding: 8px 4px; border: 1px solid #ddd; width: 16%;">${
            isBanglaMode 
              ? convertToBengaliNumbers(supplier?.phone || "N/A")
              : (supplier?.phone || "N/A")
          }</td>
          <td style="padding: 8px 4px; border: 1px solid #ddd; width: 16%;">${getAreaName(
            supplier?.area_id
          )}</td>
          <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right; width: 18%; ${isNegative ? 'color: red;' : ''}">৳${
            isBanglaMode 
              ? convertToBengaliNumbers(receivableAmount.toLocaleString())
              : receivableAmount.toLocaleString()
          }</td>
        </tr>
      `;
          }
        )
        .join("");

      // Calculate totals
      const totalReceivable = pdfData.reduce(
        (sum, supplier) => sum + getDueAmount(supplier),
        0
      );

      // Create PDF content element
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "100%";
      pdfElement.style.maxWidth = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.minHeight = "100vh";
      pdfElement.style.boxSizing = "border-box";
      pdfElement.style.margin = "0 auto";

      pdfElement.innerHTML = `
        <style>
          @media print {
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            thead { display: table-header-group; }
            tfoot { display: table-footer-group; }
          }
        </style>
        
        <!-- Company Header -->
        <div style="margin-bottom: 15px;">
          ${companyHeaderHTML}
        </div>

        <!-- Data Table -->
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px; table-layout: fixed;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 8px 4px; border: 1px solid #ddd; text-align: center; font-weight: bold; width: 8%;">${
                isBanglaMode ? "ক্রমিক" : "SL"
              }</th>
              <th style="padding: 8px 4px; border: 1px solid #ddd; text-align: left; font-weight: bold; width: 20%;">${
                isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"
              }</th>
              <th style="padding: 8px 4px; border: 1px solid #ddd; text-align: left; font-weight: bold; width: 22%;">${
                isBanglaMode ? "মালিকের নাম" : "Owner Name"
              }</th>
              <th style="padding: 8px 4px; border: 1px solid #ddd; text-align: left; font-weight: bold; width: 16%;">${
                isBanglaMode ? "ফোন" : "Phone"
              }</th>
              <th style="padding: 8px 4px; border: 1px solid #ddd; text-align: left; font-weight: bold; width: 16%;">${
                isBanglaMode ? "এলাকা" : "Area"
              }</th>
              <th style="padding: 8px 4px; border: 1px solid #ddd; text-align: right; font-weight: bold; width: 18%;">${
                isBanglaMode ? "প্রাপ্য পরিমাণ" : "Receivable Amount"
              }</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
          <tfoot>
            <tr style="background-color: #d1fae5; font-weight: bold;">
              <td colspan="5" style="padding: 8px 4px; border: 1px solid #ddd; text-align: right; color: #059669;">${
                isBanglaMode ? "মোট" : "Total"
              }</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right; color: #059669;">${
                isBanglaMode 
                  ? convertToBengaliNumbers(totalReceivable.toLocaleString())
                  : totalReceivable.toLocaleString()
              }</td>
            </tr>
          </tfoot>
        </table>
        
        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div>
            <p style="margin: 0; font-weight: bold;">${
              isBanglaMode ? "মোট গ্রাহক" : "Total Customers"
            }: ${pdfData.length}</p>
          </div>
          <div>
            <p style="margin: 0;">${
              isBanglaMode ? "প্রিন্ট তারিখ" : "Print Date"
            }: ${formattedDate}</p>
          </div>
        </div>
        
        <div style="margin-top: 40px; font-size: 10px;">
          <div style="display: flex; justify-content: space-between; margin-top: 50px;">
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"
            }</p></div>
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"
            }</p></div>
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"
            }</p></div>
          </div>
        </div>
      `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.8, 0.2, 0.5, 0.2], // Increased top margin for header
        filename: `customer-report-${currentDate.getFullYear()}-${String(
          currentDate.getMonth() + 1
        ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
          2,
          "0"
        )}.pdf`,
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

      setFeedbackMessage("Generating PDF...");
      const pdfBlob = await html2pdf().set(opt).from(pdfElement).output("blob");
      document.body.removeChild(pdfElement);

      const pdfUrl = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(pdfUrl, "_blank");

      if (printWindow) {
        printWindow.onload = () => {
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

      setFeedbackMessage("PDF generated successfully!");
    } catch (error) {
      console.error("PDF generation error:", error);
      setFeedbackMessage("Failed to generate PDF. Please try again.");
    }
  };

  const handleDownloadXLSX = () => {
    try {
      if (!filteredSupplier || filteredSupplier.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      const rows = filteredSupplier.map((supplier, index) => {
        const receivableAmount = getDueAmount(supplier);

        return {
          SL: index + 1,
          "Organization Name": supplier?.customer_organization_name || "N/A",
          "Owner Name": supplier?.owner_name || "N/A",
          Phone: supplier?.phone || "N/A",
          Area: getAreaName(supplier?.area_id),
          "Receivable Amount": receivableAmount,
        };
      });

      rows.push({
        SL: "",
        "Organization Name": "",
        "Owner Name": "",
        Phone: "",
        Area: "TOTAL",
        "Receivable Amount": filteredSupplier.reduce((sum, supplier) => {
          const receivableAmount = getDueAmount(supplier);
          return sum + receivableAmount;
        }, 0),
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Customer Report");

      const currentDate = new Date();
      const filename = `customer-report-${currentDate.getFullYear()}-${String(
        currentDate.getMonth() + 1
      ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
        2,
        "0"
      )}.xlsx`;

      XLSX.writeFile(workbook, filename);
      setFeedbackMessage(
        isBanglaMode ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে" : "XLSX exported successfully"
      );
    } catch (error) {
      console.error("XLSX export error:", error);
      setFeedbackMessage(
        isBanglaMode ? "XLSX এক্সপোর্ট ব্যর্থ হয়েছে" : "Failed to export XLSX"
      );
    }
  };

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

  // UPDATED useEffect to ensure data loading
  useEffect(() => {
    if (token) {
      // Fetch paginated data for screen display
      fetchSuppliers(token, currentPage, false);
      // Fetch all data for PDF generation
      fetchSuppliers(token, null, true);
      fetchAllAreaInfo(token);
    }
  }, [token, currentPage, filters]);

  const fetchAllAreaInfo = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/customer/area_info", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setAreaInfo(response.data.data);
        console.log("Area info loaded:", response.data.data);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error("Error fetching Area:", error.response || error.message);
      setFeedbackMessage("Failed to fetch area");
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async (token, page, fetchAll = false) => {
    setLoading(true);
    try {
      const params = {
        org_name: filters.supplier_organization_name,
        name: filters.ownerName,
      };

      // Only add page parameter if not fetching all data
      if (!fetchAll && page) {
        params.page = page;
      }

      const response = await axios.get("/api/auth/report/customer_report", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && Array.isArray(response.data.report)) {
        if (fetchAll) {
          setAllSuppliers(response.data.report);
          console.log("All suppliers loaded:", response.data.report.length);
        } else {
          setSuppliers(response.data.report);
          setTotalPages(Math.ceil(response.data.report[0]?.total / 10) || 0);
        }
      } else {
        console.warn("Unexpected suppliers response:", response.data);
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

  const handleRowClick = (supplier) => {
    sessionStorage.setItem("customer_report_page", currentPage);
    // Navigate to the view page in the current tab
    router.push(`/module/report/customer_report/view/${supplier.id}`);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setCurrentPage(1);
    setFilters((prevFilters) => ({
      ...prevFilters,
      [name]: value,
    }));
  };

  const hasActiveFilters =
    filters.ownerName.trim() !== "" ||
    filters.supplier_organization_name.trim() !== "";

  const supplierSource = hasActiveFilters ? allSuppliers : suppliers;

  // Filter by owner and organization name only
  const filteredSupplier = supplierSource.filter((supplier) => {
    console.log("Filtering supplier:", supplierSource);
    const { ownerName, supplier_organization_name } = filters;

    return (
      (!ownerName ||
        supplier.owner_name?.toLowerCase().includes(ownerName.toLowerCase())) &&
      (!supplier_organization_name ||
        supplier.customer_organization_name
          ?.toLowerCase()
          .includes(supplier_organization_name.toLowerCase()))
    );
  });

  const handlePageChange = (page) => {
    setCurrentPage(page);
    fetchSuppliers(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    if (typeof window !== "undefined") {
      localStorage.setItem("isBarMode", newBarMode);
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    if (typeof window !== "undefined") {
      localStorage.setItem("isBanglaMode", newLanguageMode);
    }
  };

  // Fixed getAreaName function with proper debugging
  const getAreaName = (areaId) => {
    console.log("Looking for area_id:", areaId, "Type:", typeof areaId);
    console.log("Available areas:", areaInfo);

    if (!areaId || !areaInfo.length) {
      return "N/A";
    }

    // Convert both to numbers for comparison
    const area = areaInfo.find(
      (area) => Number(area.area_id) === Number(areaId)
    );
    console.log("Found area:", area);

    return area ? area.name : "N/A";
  };

  // Fixed format date for display - prevents hydration errors
  // const formatDateForDisplay = (dateString) => {
  //   if (!dateString || !isClient) return "N/A";
  //   try {
  //     const date = new Date(dateString);
  //     return formatDateConsistently(date);
  //   } catch (error) {
  //     console.error("Error formatting date:", error);
  //     return "Invalid Date";
  //   }
  // };

  // Clear filters function
  // const clearFilters = () => {
  //   setFilters({
  //     supplier_organization_name: "",
  //     ownerName: "",
  //     startDate: "",
  //     endDate: "",
  //   });
  // };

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
          {isBanglaMode ? "গ্রাহক তালিকা" : "Customer Report"}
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
            name="supplier_organization_name"
            placeholder={isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
            value={filters.supplier_organization_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow min-w-[140px]"
          />
          <input
            type="text"
            name="ownerName"
            placeholder={isBanglaMode ? "মালিকের নাম" : "Owner Name"}
            value={filters.ownerName}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow min-w-[140px]"
          />
          <button
            onClick={handleDownloadPDF}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors"
          >
            PDF
          </button>
          <button
            onClick={handleDownloadXLSX}
            className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition-colors"
          >
            XLSX
          </button>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "মালিকের নাম" : "Owner Name"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "ফোন" : "Phone"}</th>
                  <th className="py-2 px-3 text-left">{isBanglaMode ? "এলাকা" : "Area"}</th>
                  <th className="py-2 px-3 text-right">{isBanglaMode ? "প্রাপ্য পরিমাণ" : "Receivable Amount"}</th>
                  <th className="py-2 px-3 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSupplier.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-gray-400">
                      {isBanglaMode ? "কোনো ডেটা পাওয়া যায়নি" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  filteredSupplier.map((supplier, index) => (
                    <tr key={supplier._id || index} className="border-t hover:bg-gray-100 transition-colors">
                      <td className="py-2 px-3">{isBanglaMode ? String(index + 1).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]) : index + 1}</td>
                      <td className="py-2 px-3">{supplier?.customer_organization_name || "N/A"}</td>
                      <td className="py-2 px-3">{supplier?.owner_name || "N/A"}</td>
                      <td className="py-2 px-3">{supplier?.phone || "N/A"}</td>
                      <td className="py-2 px-3">{getAreaName(supplier?.area_id)}</td>
                      <td className="py-2 px-3 text-right">{getDueAmount(supplier).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                      <td className="py-2 px-3 text-center">
                        <button
                          onClick={() => handleRowClick(supplier)}
                          title="View"
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Pagination */}
            {!hasActiveFilters && (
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

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default CustomerReport;
