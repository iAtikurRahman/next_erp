"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { useRouter } from "next/navigation";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const SupplierReport = () => {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState([]);
  const [allSuppliers, setAllSuppliers] = useState([]);
  const [filters, setFilters] = useState({
    supplier_organization_name: "",
    ownerName: "",
  });
  // States for sidebar collapse and dark mode
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("supplier_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("supplier_report_page");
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

  // Restore page from sessionStorage on mount
  useEffect(() => {
    const savedPage = parseInt(sessionStorage.getItem("supplier_report_page") || "1", 10);
    if (savedPage > 1) {
      setCurrentPage(savedPage);
      sessionStorage.removeItem("supplier_report_page");
    }
  }, []);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "supplier_report");
  const [areaInfo, setAreaInfo] = useState([]);

  // Add ref for PDF generation
  const componentRef = useRef(null);

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  // PDF Download Handler - Fixed
  const handleDownloadPDF = async () => {
    if (!filteredSupplier || filteredSupplier.length === 0) {
      setFeedbackMessage(isBanglaMode ? "পিডিএফের জন্য কোনো ডেটা নেই" : "No data available for PDF");
      return;
    }
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const currentDate = new Date();
      const formattedDate = currentDate.toLocaleDateString();
      const formattedTime = currentDate.toLocaleTimeString();
      const reportTitle = isBanglaMode ? "সরবরাহকারী রিপোর্ট" : "Supplier Report";
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const totalPayable = filteredSupplier.reduce((sum, s) => sum + Number(getPayableAmount(s) || 0), 0);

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
            <tr style="background-color: #e5e7eb;">
              <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd;">${isBanglaMode ? "ক্রমিক" : "SL"}</th>
              <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd;">${isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}</th>
              <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd;">${isBanglaMode ? "মালিকের নাম" : "Owner Name"}</th>
              <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd;">${isBanglaMode ? "ফোন" : "Phone"}</th>
              <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd;">${isBanglaMode ? "এলাকা" : "Area"}</th>
              <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd;">${isBanglaMode ? "বকেয়া পরিমাণ" : "Payable Amount"}</th>
            </tr>
          </thead>
          <tbody>
            ${filteredSupplier.map((supplier, index) => `
            <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
              <td style="padding: 6px 4px; border: 1px solid #ddd;">${index + 1}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd;">${supplier?.supplier_organization_name || "N/A"}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd;">${supplier?.owner_name || "N/A"}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd;">${supplier?.phone || "N/A"}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd;">${getAreaName(supplier?.area_id)}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">${formatAmount(getPayableAmount(supplier))}</td>
            </tr>`).join("")}
          </tbody>
          <tfoot>
            <tr style="background-color: #d1fae5; font-weight: bold;">
              <td colspan="5" style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? "মোট:" : "Total:"}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right; font-family: monospace;">${formatAmount(totalPayable)}</td>
            </tr>
          </tfoot>
        </table>
        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 10px;">
          <div><p style="margin: 0;">${isBanglaMode ? "মোট সরবরাহকারী:" : "Total Suppliers:"} ${filteredSupplier.length}</p></div>
          <div><p style="margin: 0;">${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${formattedDate}</p></div>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 40px; font-size: 10px;">
          <div style="width: 30%;"><p style="margin: 0;">__________________</p><p style="margin: 4px 0 0 0;">${isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"}</p></div>
          <div style="width: 30%; text-align: center;"><p style="margin: 0;">________________</p><p style="margin: 4px 0 0 0;">${isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"}</p></div>
          <div style="width: 30%; text-align: right;"><p style="margin: 0;">________________</p><p style="margin: 4px 0 0 0;">${isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}</p></div>
        </div>
      `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `supplier-report-${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, letterRendering: true, logging: false },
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
    } catch (error) {
      console.error("PDF generation failed:", error);
      setFeedbackMessage(isBanglaMode ? "পিডিএফ তৈরি ব্যর্থ হয়েছে" : "Failed to generate PDF");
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

      const rows = filteredSupplier.map((supplier, index) => ({
        SL: index + 1,
        "Organization Name": supplier?.supplier_organization_name || "N/A",
        "Owner Name": supplier?.owner_name || "N/A",
        Phone: supplier?.phone || "N/A",
        Area: getAreaName(supplier?.area_id),
        "Payable Amount": Number(getPayableAmount(supplier) || 0),
      }));

      rows.push({
        SL: "",
        "Organization Name": "",
        "Owner Name": "",
        Phone: "",
        Area: "TOTAL",
        "Payable Amount": rows.reduce(
          (sum, row) => sum + Number(row["Payable Amount"] || 0),
          0
        ),
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Supplier Report");

      const currentDate = new Date();
      const filename = `supplier-report-${currentDate.getFullYear()}-${String(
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

  useEffect(() => {
    if (token && currentPage) {
      fetchSuppliers(token, currentPage, false);
      fetchSuppliers(token, null, true);
      fetchAllAreaInfo(token);
    }
  }, [token, currentPage, filters.supplier_organization_name, filters.ownerName]);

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

  const fetchSuppliers = async (token, currentPage, fetchAll = false) => {
    setLoading(true);
    try {
      const params = {
        org_name: filters.supplier_organization_name,
        name: filters.ownerName,
      };

      if (!fetchAll && currentPage) {
        params.page = currentPage;
      }

      const response = await axios.get("/api/auth/report/supplier_report", {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.report)) {
        if (fetchAll) {
          setAllSuppliers(response.data.report);
        } else {
          setSuppliers(response.data.report);
          setTotalPages(Math.ceil(response.data.report[0]?.total / 10) || 0);
        }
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

  // const handleRowClick = (supplier) => {
  //   setSelectedSupplier(supplier);
  //   setIsModalOpen(true);
  // };

  const handleRowClick = (supplier) => {
    sessionStorage.setItem("supplier_report_page", currentPage);
    // Navigate to the view page in the current tab
    router.push(`/module/report/supplier_report/view/${supplier.id}`);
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

  const filteredSupplier = supplierSource.filter((supplier) => {
    const { ownerName, supplier_organization_name } = filters;
    return (
      (!ownerName ||
        supplier.owner_name?.toLowerCase().includes(ownerName.toLowerCase())) &&
      (!supplier_organization_name ||
        supplier.supplier_organization_name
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
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  const getAreaName = (areaId) => {
    if (!areaId || !areaInfo.length) return "N/A";
    const area = areaInfo.find((area) => Number(area.area_id) === Number(areaId));
    return area ? area.name : "N/A";
  };

  const getPayableAmount = (supplier) => {
    return Number(supplier?.remaining_balance || 0);
  };

  const toBanglaDigits = (text) => {
    const digitMap = {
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

    return String(text).replace(/[0-9]/g, (digit) => digitMap[digit] || digit);
  };

  const formatAmount = (value) => {
    const num = Number(value);
    if (Number.isNaN(num)) return value || "0";

    const hasFraction = Math.abs(num % 1) > 0.000001;
    const formatted = num.toLocaleString("en-US", {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    });

    return isBanglaMode ? toBanglaDigits(formatted) : formatted;
  };

  const formatPhone = (phone) => {
    if (!phone) return "N/A";
    return isBanglaMode ? toBanglaDigits(String(phone)) : String(phone);
  };

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] bottom-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center overflow-y-auto ${
          isBarMode ? "left-[50px] right-0" : "left-0 sm:left-[200px] right-0"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6 mt-4 px-2">
          {isBanglaMode ? "সরবরাহকারী তালিকা" : "Supplier Report"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-col gap-4 mb-6 w-full px-2 sm:px-4">
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 w-full">
            <input
              type="text"
              autoComplete="off"
              name="supplier_organization_name"
              placeholder={
                isBanglaMode
                  ? "প্রতিষ্ঠানের নাম দ্বারা ফিল্টার করুন"
                  : "Filter by Organization Name"
              }
              value={filters.supplier_organization_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow"
            />
            <input
              type="text"
              autoComplete="off"
              name="ownerName"
              placeholder={
                isBanglaMode
                  ? "মালিকের নাম দ্বারা ফিল্টার করুন"
                  : "Filter by Owner Name"
              }
              value={filters.ownerName}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow"
            />
            <div className="flex items-center gap-2 whitespace-nowrap">
              <button
                onClick={handleDownloadPDF}
                className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap hover:bg-blue-600 transition-colors"
              >
                PDF
              </button>
              <button
                onClick={handleDownloadXLSX}
                className="bg-green-600 text-white px-4 py-2 rounded h-10 whitespace-nowrap hover:bg-green-700 transition-colors"
              >
                XLSX
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-full px-2 sm:px-4 overflow-x-auto">
            {/* PDF Content - Hidden from screen but visible to PDF generator */}
            <div
              ref={componentRef}
              className="bg-white p-4 shadow-md print-container hidden-screen"
              style={{ display: "none" }}
            >
              {/* Date and time on the top left side */}
              <div className="flex justify-between items-center mb-4">
                {/* Date will left side */}
                <div>
                  <p className="text-xs">
                    {new Date().toLocaleDateString()},{" "}
                    {new Date().toLocaleTimeString()}
                  </p>
                </div>
                {/* Report number will right side */}
                <div>
                  <p className="text-xs">
                    {isBanglaMode ? "রিপোর্ট নম্বর" : "Report No"}: SUP-
                    {new Date().getFullYear()}-
                    {String(new Date().getMonth() + 1).padStart(2, "0")}-
                    {String(new Date().getDate()).padStart(2, "0")}
                  </p>
                </div>
              </div>

              {/* Logo and title will be center */}
              <div className="text-center mb-4">
                <img
                  src="/asset/logo.jpg"
                  alt="logo"
                  className="w-16 mx-auto"
                />
                <h1 className="text-2xl font-bold">
                  {isBanglaMode ? "কোম্পানির নাম" : "Company Name"}
                </h1>
                <p className="text-xs text-gray-600">
                  {isBanglaMode ? "ঠিকানা বিস্তারিত" : "Address Details"}
                </p>
                <div className="border-t border-dotted border-gray-400 my-2"></div>
                <p className="text-sm font-medium">
                  {isBanglaMode ? "সরবরাহকারী রিপোর্ট" : "Supplier Report"}
                </p>
                <div className="border-t border-dotted border-gray-400 my-2"></div>
              </div>

              {/* Supplier Details Table */}
              <table className="w-full border mb-3 text-xs">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="py-2 px-2 border text-left">
                      {isBanglaMode ? "ক্রমিক" : "SL"}
                    </th>
                    <th className="py-2 px-2 border text-center">
                      {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                    </th>
                    <th className="py-2 px-2 border text-center">
                      {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                    </th>
                    <th className="py-2 px-2 border text-center">
                      {isBanglaMode ? "ফোন" : "Phone"}
                    </th>
                    <th className="py-2 px-2 border text-center">
                      {isBanglaMode ? "এলাকা" : "Area"}
                    </th>
                    {/* <th className="py-2 px-2 border text-center">
                      {isBanglaMode ? "প্রদত্ত পরিমাণ" : "Paid Amount"}
                    </th> */}
                    <th className="py-2 px-2 border text-right">
                      {isBanglaMode ? "বকেয়া পরিমাণ" : "Payable Amount"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSupplier.map((supplier, index) => (
                    <tr key={index} className="border">
                      <td className="py-2 px-2 border text-left">{index + 1}</td>
                      <td className="py-2 px-2 border text-center">
                        {supplier?.supplier_organization_name || "N/A"}
                      </td>
                      <td className="py-2 px-2 border text-center">
                        {supplier?.owner_name || "N/A"}
                      </td>
                      <td className="py-2 px-2 border text-center">
                        {formatPhone(supplier?.phone)}
                      </td>
                      <td className="py-2 px-2 border text-center">
                        {getAreaName(supplier?.area_id)}
                      </td>
                      {/* <td className="py-2 px-2 border text-center">
                        {supplier?.total_payment_amount || "0"}
                      </td> */}
                      <td className="py-2 px-2 border text-right">
                        {formatAmount(getPayableAmount(supplier))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Footer */}
              <div className="mt-6 text-xs">
                <div className="flex justify-between">
                  <div>
                    <p>
                      {isBanglaMode ? "মোট সরবরাহকারী:" : "Total Suppliers:"}{" "}
                      {isBanglaMode
                        ? toBanglaDigits(String(filteredSupplier.length))
                        : filteredSupplier.length}
                    </p>
                  </div>
                  <div>
                    <p>
                      {isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"}{" "}
                      {new Date().toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Screen Display Table */}
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-2 sm:px-4 text-left">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                  </th>
                  <th className="py-2 px-2 sm:px-4 text-center">
                    {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                  </th>
                  <th className="py-2 px-2 sm:px-4 text-center">
                    {isBanglaMode ? "ফোন" : "Phone"}
                  </th>
                  <th className="py-2 px-2 sm:px-4 text-center">
                    {isBanglaMode ? "এলাকা" : "Area"}
                  </th>
                  {/* <th className="py-2 px-2 sm:px-4 text-center">
                    {isBanglaMode ? "প্রদত্ত পরিমাণ" : "Paid Amount"}
                  </th> */}
                  <th className="py-2 px-2 sm:px-4 text-center">
                    {isBanglaMode ? "বকেয়া পরিমাণ" : "Payable Amount"}
                  </th>
                  <th className="py-2 px-2 sm:px-4 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSupplier.map((supplier, index) => (
                  <tr
                    key={index}
                    className="border-t hover:bg-gray-100 transition-colors duration-200"
                  >
                    <td className="py-2 px-2 sm:px-4">
                      {supplier?.supplier_organization_name || "N/A"}
                    </td>
                    <td className="py-2 px-2 sm:px-4">
                      {supplier?.owner_name || "N/A"}
                    </td>
                    <td className="py-2 px-2 sm:px-4">{formatPhone(supplier?.phone)}</td>
                    <td className="py-2 px-2 sm:px-4">
                      {getAreaName(supplier?.area_id)}
                    </td>
                    {/* <td className="py-2 px-2 sm:px-4 text-right">
                      {supplier?.total_payment_amount || "0"}
                    </td> */}
                    <td className="py-2 px-2 sm:px-4 text-right">
                      {formatAmount(getPayableAmount(supplier))}
                    </td>
                    <td className="py-2 px-2 sm:px-4 text-center">
                      {/* <button
                        onClick={() => handleRowClick(supplier)}
                        className="bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600 transition-colors duration-200"
                      >
                        {isBanglaMode ? "দেখুন" : "View"}
                      </button> */}

                      <button
                         onClick={() => handleRowClick(supplier)}
                        title="View"
                        className="p-1 text-blue-600 rounded hover:bg-blue-100"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 sm:h-5 sm:w-5"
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            {!hasActiveFilters && (
            <div className="mt-4 mb-2 flex flex-col gap-2 md:flex-row md:justify-between md:items-center">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পেছনে" : "Previous"}
              </button>
              <div className="flex flex-wrap gap-2 justify-center overflow-x-auto py-1">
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

      {/* View Modal */}
      {isModalOpen && selectedSupplier && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "সরবরাহকারীর বিস্তারিত" : "Supplier Details"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম:" : "Organization Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedSupplier.supplier_organization_name || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মালিকের নাম:" : "Owner Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedSupplier.owner_name || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ফোন:" : "Phone:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {formatPhone(selectedSupplier.phone)}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "বিকল্প ফোন:" : "Alternative Phone:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {formatPhone(selectedSupplier.alternative_phone)}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "প্রাথমিক ব্যালেন্স:" : "Initial Balance:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {formatAmount(selectedSupplier.initial_balance || 0)}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "বাকি ব্যালেন্স:" : "Remaining Balance:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {formatAmount(selectedSupplier.remaining_balance || 0)}
                  </span>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ঠিকানা:" : "Address:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedSupplier.address || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "এলাকা:" : "Area:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {getAreaName(selectedSupplier.area_id)}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "এনআইডি নম্বর:" : "NID Number:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode
                      ? toBanglaDigits(String(selectedSupplier.nid_number || "N/A"))
                      : selectedSupplier.nid_number || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "বিশেষ মন্তব্য:" : "Special Note:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedSupplier.special_note || "N/A"}
                  </span>
                </div>

                {/* Images */}
                {selectedSupplier.supplier_image && (
                  <div>
                    <label className="font-semibold text-gray-700 block mb-2">
                      {isBanglaMode ? "সরবরাহকারীর ছবি:" : "Supplier Image:"}
                    </label>
                    <img
                      src={selectedSupplier.supplier_image}
                      alt="Supplier"
                      className="max-w-32 max-h-32 object-cover border rounded"
                    />
                  </div>
                )}

                {selectedSupplier.nid_picture && (
                  <div>
                    <label className="font-semibold text-gray-700 block mb-2">
                      {isBanglaMode ? "এনআইডি ছবি:" : "NID Picture:"}
                    </label>
                    <img
                      src={selectedSupplier.nid_picture}
                      alt="NID"
                      className="max-w-32 max-h-32 object-cover border rounded"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Close Button */}
            <div className="flex justify-center mt-6">
              <button
                onClick={() => setIsModalOpen(false)}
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

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default SupplierReport;
