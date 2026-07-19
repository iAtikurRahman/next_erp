"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const convertToBengaliNumbers = (text) => {
  const map = { 0: "০", 1: "১", 2: "২", 3: "৩", 4: "৪", 5: "৫", 6: "৬", 7: "৭", 8: "৮", 9: "৯" };
  return String(text).replace(/[0-9]/g, (d) => map[d] || d);
};

const SaleReturnReport = () => {
  const [returns, setReturns] = useState([]);
  const [allReturns, setAllReturns] = useState([]);
  const [filters, setFilters] = useState({
    owner_name: "",
    invoice_number: "",
    start_date: "",
    end_date: "",
    detailsFilter: "without",
  });

  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const { canSee, loaded } = useModulePermissions("report", "sale_return_report");
  const debounceTimeout = useRef(null);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  useEffect(() => {
    setIsMounted(true);
    if (typeof window !== "undefined") {
      setIsBarMode(localStorage.getItem("isBarMode") === "true");
      setIsBanglaMode(localStorage.getItem("isBanglaMode") === "true");
    }
  }, []);

  const formatDate = (dateString) => {
    if (!dateString || !isMounted) return "N/A";
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric", month: "long", year: "numeric",
      }).format(date);
    } catch { return "N/A"; }
  };

  // Fetch token
  useEffect(() => {
    if (!isMounted) return;
    axios.get("/api/auth/token").then((res) => {
      if (res.data?.token) setToken(res.data.token);
    }).catch((err) => setFeedbackMessage(`Token error: ${err.message}`));
  }, [isMounted]);

  const fetchReturns = async (tkn, page, fetchAll = false) => {
    if (!tkn) return;
    setLoading(true);
    try {
      const params = {};
      const currentFilters = filtersRef.current;
      if (!fetchAll && page) params.page = page;
      if (fetchAll) params.fetchAll = "true";
      if (currentFilters.owner_name) params.owner_name = currentFilters.owner_name;
      if (currentFilters.invoice_number) params.invoice_number = currentFilters.invoice_number;
      if (currentFilters.start_date) params.start_date = currentFilters.start_date;
      if (currentFilters.end_date) params.end_date = currentFilters.end_date;

      const response = await axios.get("/api/auth/report/sale_return_report", {
        params,
        headers: { Authorization: `Bearer ${tkn}` },
      });

      if (response.data?.success && Array.isArray(response.data.sale_returns)) {
        const data = response.data.sale_returns.map((r) => {
          let products = [];
          try { products = JSON.parse(r.return_products_all || "[]"); } catch {}
          return { ...r, return_products: Array.isArray(products) ? products : [] };
        });

        if (fetchAll) {
          setAllReturns(data);
        } else {
          setReturns(data);
          const total = response.data.total || data[0]?.total || 0;
          setTotalPages(Math.ceil(total / 10) || 1);
        }
      } else {
        if (fetchAll) setAllReturns([]);
        else { setReturns([]); setTotalPages(0); }
      }
    } catch (error) {
      console.error("Error fetching sale return report:", error);
      setFeedbackMessage("Failed to fetch sale return report");
      if (fetchAll) setAllReturns([]);
      else { setReturns([]); setTotalPages(0); }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token && isMounted) {
      fetchReturns(token, currentPage, false);
      fetchReturns(token, null, true);
    }
  }, [token, currentPage, isMounted]);

  // Debounced filter effect
  useEffect(() => {
    if (!token || !isMounted) return;
    if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
    debounceTimeout.current = setTimeout(() => {
      setCurrentPage(1);
      fetchReturns(token, 1, false);
      fetchReturns(token, null, true);
    }, 300);
    return () => clearTimeout(debounceTimeout.current);
  }, [filters.owner_name, filters.invoice_number, filters.start_date, filters.end_date, token, isMounted]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleBarModeChange = (val) => {
    setIsBarMode(val);
    if (typeof window !== "undefined") localStorage.setItem("isBarMode", val);
  };
  const handleLanguageChange = (val) => {
    setIsBanglaMode(val);
    if (typeof window !== "undefined") localStorage.setItem("isBanglaMode", val);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    fetchReturns(token, page, false);
  };

  // PDF generation
  const handleDownloadPDF = async () => {
    if (!isMounted) return;
    try {
      const sourceData = allReturns.length > 0 ? allReturns : returns;
      if (!sourceData.length) { setFeedbackMessage("No data for PDF"); return; }

      const html2pdf = (await import("html2pdf.js")).default;
      const reportTitle = isBanglaMode ? "বিক্রয় রিটার্ন রিপোর্ট" : "Sale Return Report";
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const currentDate = new Date();
      const formattedDate = isMounted ? formatDate(currentDate) : "";

      const pdfElement = document.createElement("div");
      pdfElement.style.cssText = "width:100%;max-width:200mm;padding:5px 20px 20px;font-family:Arial,sans-serif;background:white;box-sizing:border-box;margin:0 auto;";

      const totalReturnAmount = sourceData.reduce((sum, r) => sum + parseFloat(r.total_return_amount || 0), 0);
      const totalQty = sourceData.reduce((sum, r) => sum + parseFloat(r.total_quantity || 0), 0);

      const withDetails = filters.detailsFilter === "with";

      let tableRows = "";
      if (withDetails) {
        sourceData.forEach((r, rIdx) => {
          const products = Array.isArray(r.return_products) && r.return_products.length > 0
            ? r.return_products : [null];
          products.forEach((p, idx) => {
            tableRows += `
              <tr style="${(rIdx + idx) % 2 === 0 ? "background:#fafafa;" : ""}">
                <td style="padding:5px 4px;border:1px solid #ddd;">${idx === 0 ? (r.return_date ? formatDate(new Date(r.return_date)) : "N/A") : ""}</td>
                <td style="padding:5px 4px;border:1px solid #ddd;">${idx === 0 ? (r.invoice_number || "N/A") : ""}</td>
                <td style="padding:5px 4px;border:1px solid #ddd;">${idx === 0 ? (r.customer_organization_name || "N/A") : ""}</td>
                <td style="padding:5px 4px;border:1px solid #ddd;">${p ? (p.product_package || "N/A") : "—"}</td>
                <td style="padding:5px 4px;border:1px solid #ddd;text-align:right;">${p ? parseFloat(p.product_unit_price || 0).toLocaleString() : ""}</td>
                <td style="padding:5px 4px;border:1px solid #ddd;text-align:right;">${p ? parseFloat(p.quantity || 0).toLocaleString() : ""}</td>
                <td style="padding:5px 4px;border:1px solid #ddd;text-align:right;">${p ? parseFloat(p.product_total_price || 0).toLocaleString() : ""}</td>
              </tr>`;
          });
          tableRows += `
            <tr style="background:#e9e9e9;font-weight:bold;">
              <td colspan="5" style="padding:5px 4px;border:1px solid #ddd;text-align:right;font-size:9px;">${isBanglaMode ? "মোট" : "Total"}</td>
              <td style="padding:5px 4px;border:1px solid #ddd;text-align:right;">${parseFloat(r.total_quantity || 0).toLocaleString()}</td>
              <td style="padding:5px 4px;border:1px solid #ddd;text-align:right;">${parseFloat(r.total_return_amount || 0).toLocaleString()}</td>
            </tr>`;
        });
      } else {
        tableRows = sourceData.map((r, index) => `
          <tr style="${index % 2 === 0 ? "background:#fafafa;" : ""}">
            <td style="padding:6px 4px;border:1px solid #ddd;">${r.return_date ? formatDate(new Date(r.return_date)) : "N/A"}</td>
            <td style="padding:6px 4px;border:1px solid #ddd;">${r.invoice_number || "N/A"}</td>
            <td style="padding:6px 4px;border:1px solid #ddd;">${r.customer_organization_name || "N/A"}</td>
            <td style="padding:6px 4px;border:1px solid #ddd;text-align:right;">${parseFloat(r.total_quantity || 0).toLocaleString()}</td>
            <td style="padding:6px 4px;border:1px solid #ddd;text-align:right;">${parseFloat(r.total_return_amount || 0).toLocaleString()}</td>
          </tr>`).join("");
      }
      const totalColspan = withDetails ? 5 : 3;

      pdfElement.innerHTML = `
        <div style="text-align:center;margin-bottom:15px;">${companyHeaderHTML}</div>
        <table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:20px;">
          <thead>
            <tr style="background:#f5f5f5;">
              <th style="padding:6px 4px;border:1px solid #ddd;width:14%;">${isBanglaMode ? "তারিখ" : "Date"}</th>
              <th style="padding:6px 4px;border:1px solid #ddd;width:16%;">${isBanglaMode ? "রিটার্ন ইনভয়েস" : "Return Invoice"}</th>
              <th style="padding:6px 4px;border:1px solid #ddd;width:${withDetails ? "20%" : "40%"};">${isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization"}</th>
              ${withDetails ? `
              <th style="padding:6px 4px;border:1px solid #ddd;width:20%;">${isBanglaMode ? "পণ্যের নাম" : "Product Name"}</th>
              <th style="padding:6px 4px;border:1px solid #ddd;width:10%;text-align:right;">${isBanglaMode ? "দর" : "Price"}</th>` : ""}
              <th style="padding:6px 4px;border:1px solid #ddd;width:10%;text-align:right;">${isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
              <th style="padding:6px 4px;border:1px solid #ddd;width:10%;text-align:right;">${isBanglaMode ? "মোট" : "Amount"}</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
          <tfoot>
            <tr style="background:#e9e9e9;font-weight:bold;">
              <td colspan="${totalColspan}" style="padding:8px 4px;border:1px solid #ddd;text-align:center;">${isBanglaMode ? "মোট" : "TOTAL"}</td>
              <td style="padding:8px 4px;border:1px solid #ddd;text-align:right;">${totalQty.toLocaleString()}</td>
              <td style="padding:8px 4px;border:1px solid #ddd;text-align:right;">${totalReturnAmount.toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>
        <div style="display:flex;justify-content:flex-end;font-size:10px;margin-top:20px;padding-top:10px;border-top:1px solid #ddd;">
          <p style="margin:0;">${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${formattedDate}</p>
        </div>
      `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `sale-return-report-${currentDate.toISOString().slice(0, 10)}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      };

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
        const a = document.createElement("a");
        a.href = pdfUrl;
        a.download = opt.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(pdfUrl);
      }

      setFeedbackMessage(`✅ PDF generated with ${sourceData.length} records!`);
      setTimeout(() => setFeedbackMessage(""), 3000);
    } catch (error) {
      console.error("PDF error:", error);
      setFeedbackMessage("❌ Failed to generate PDF.");
    }
  };

  // XLSX export
  const handleDownloadXLSX = () => {
    try {
      const sourceData = allReturns.length > 0 ? allReturns : returns;
      if (!sourceData.length) { setFeedbackMessage("No data for XLSX"); return; }

      const withDetails = filters.detailsFilter === "with";
      const rows = sourceData.map((r) => {
        const base = {
          Date: r.return_date ? formatDate(new Date(r.return_date)) : "N/A",
          "Return Invoice": r.invoice_number || "N/A",
          Organization: r.customer_organization_name || "N/A",
          Quantity: parseFloat(r.total_quantity || 0),
          Amount: parseFloat(r.total_return_amount || 0),
        };
        if (withDetails) {
          base.Products = Array.isArray(r.return_products) && r.return_products.length > 0
            ? r.return_products.map(p => `${p.product_package || "N/A"} x${parseFloat(p.quantity || 0)}`).join(", ")
            : "—";
        }
        return base;
      });

      rows.push({
        Date: "",
        "Return Invoice": "TOTAL",
        Organization: "",
        ...(withDetails ? { Products: "" } : {}),
        Quantity: rows.reduce((s, r) => s + (r.Quantity || 0), 0),
        Amount: rows.reduce((s, r) => s + (r.Amount || 0), 0),
      });

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Sale Return Report");
      XLSX.writeFile(wb, `sale-return-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
      setFeedbackMessage(isBanglaMode ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে" : "XLSX exported successfully");
      setTimeout(() => setFeedbackMessage(""), 3000);
    } catch (error) {
      console.error("XLSX error:", error);
      setFeedbackMessage("Failed to export XLSX");
    }
  };

  if (loaded && !canSee) return (
    <div className="flex items-center justify-center h-screen">
      <p className="text-red-500 text-2xl font-semibold">Access Denied</p>
    </div>
  );

  const totalReturnAmount = returns.reduce((sum, r) => sum + parseFloat(r.total_return_amount || 0), 0);
  const totalQty = returns.reduce((sum, r) => sum + parseFloat(r.total_quantity || 0), 0);

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} onLanguageChange={handleLanguageChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 min-h-[calc(100vh-72px)] bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6 text-center">
          {isBanglaMode ? "বিক্রয় রিটার্ন রিপোর্ট" : "Sale Return Report"}
        </h1>

        {isMounted && feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filters */}
        <div className="flex justify-between items-center mb-4 sm:mb-6 w-11/12 max-w-7xl px-2 sm:px-4">
          {isMounted && (
            <form
              onSubmit={(e) => e.preventDefault()}
              className="flex flex-col sm:flex-row gap-2.5 w-full items-center justify-start sm:flex-wrap"
            >
              <input
                type="text"
                name="owner_name"
                value={filters.owner_name}
                onChange={handleFilterChange}
                placeholder={isBanglaMode ? "প্রতিষ্ঠান" : "Organization"}
                className="border border-gray-300 rounded p-2 w-full flex-1 min-w-[140px] text-sm"
              />
              <input
                type="text"
                name="invoice_number"
                value={filters.invoice_number}
                onChange={handleFilterChange}
                placeholder={isBanglaMode ? "রিটার্ন ইনভয়েস" : "Return Invoice"}
                className="border border-gray-300 rounded p-2 w-full flex-1 min-w-[120px] text-sm"
              />
              <input
                type="date"
                name="start_date"
                value={filters.start_date}
                onChange={handleFilterChange}
                className="border border-gray-300 rounded p-2 w-full flex-1 min-w-[120px] text-sm"
              />
              <input
                type="date"
                name="end_date"
                value={filters.end_date}
                onChange={handleFilterChange}
                className="border border-gray-300 rounded p-2 w-full flex-1 min-w-[120px] text-sm"
              />
              <select
                name="detailsFilter"
                value={filters.detailsFilter}
                onChange={handleFilterChange}
                className="border border-gray-300 rounded p-2 w-full flex-none text-sm sm:w-[210px] md:w-[230px]"
              >
                <option value="without">{isBanglaMode ? "বিস্তারিত ছাড়া রিটার্ন" : "Return without details"}</option>
                <option value="with">{isBanglaMode ? "বিস্তারিত সহ রিটার্ন" : "Return with details"}</option>
              </select>
              <div className="flex w-full sm:w-auto gap-2.5 sm:ml-auto">
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  className="flex-1 sm:flex-none bg-green-500 text-white px-3 sm:px-3.5 h-10 rounded hover:bg-green-600 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadXLSX}
                  className="flex-1 sm:flex-none bg-emerald-600 text-white px-3 sm:px-3.5 h-10 rounded hover:bg-emerald-700 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  XLSX
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Table */}
        {!isMounted || loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl px-2 sm:px-4">
            {returns.length === 0 ? (
              <p className="text-center text-gray-500 py-20">
                {isBanglaMode ? "কোনো রিটার্ন রিপোর্ট পাওয়া যায়নি" : "No sale return records found."}
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
                    <thead className="bg-gray-200">
                      <tr>
                        <th className="py-2 px-2 sm:px-4 text-left">{isBanglaMode ? "তারিখ" : "Date"}</th>
                        <th className="py-2 px-2 sm:px-4 text-left">{isBanglaMode ? "রিটার্ন ইনভয়েস" : "Return Invoice"}</th>
                        <th className="py-2 px-2 sm:px-4 text-left">{isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization"}</th>
                        {filters.detailsFilter === "with" && (
                          <>
                            <th className="py-2 px-2 sm:px-4 text-left">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</th>
                            <th className="py-2 px-2 sm:px-4 text-right">{isBanglaMode ? "দর" : "Price"}</th>
                          </>
                        )}
                        <th className="py-2 px-2 sm:px-4 text-center">{isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
                        <th className="py-2 px-2 sm:px-4 text-center">{isBanglaMode ? "মোট" : "Amount"}</th>
                        {filters.detailsFilter === "without" && (
                          <th className="py-2 px-2 sm:px-4 text-left">{isBanglaMode ? "কারণ" : "Reason"}</th>
                        )}
                        <th className="py-2 px-2 sm:px-4 text-center">{isBanglaMode ? "অ্যাকশন" : "Action"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filters.detailsFilter === "with" ? (
                        returns.map((r) => {
                          const products = Array.isArray(r.return_products) && r.return_products.length > 0
                            ? r.return_products
                            : [null];
                          return (
                            <React.Fragment key={r.id}>
                              {products.map((p, idx) => (
                                <tr key={idx} className="border-t hover:bg-gray-100 transition-colors duration-200">
                                  <td className="py-2 px-2 sm:px-4">
                                    {idx === 0 ? (r.return_date ? formatDate(new Date(r.return_date)) : "N/A") : ""}
                                  </td>
                                  <td className="py-2 px-2 sm:px-4">
                                    {idx === 0 ? (r.invoice_number || "N/A") : ""}
                                  </td>
                                  <td className="py-2 px-2 sm:px-4">
                                    {idx === 0 ? (r.customer_organization_name || "N/A") : ""}
                                  </td>
                                  <td className="py-2 px-2 sm:px-4">
                                    {p ? (p.product_package || "N/A") : "—"}
                                  </td>
                                  <td className="py-2 px-2 sm:px-4 text-right">
                                    {p ? parseFloat(p.product_unit_price || 0).toLocaleString() : ""}
                                  </td>
                                  <td className="py-2 px-2 sm:px-4 text-center">
                                    {p ? parseFloat(p.quantity || 0).toLocaleString() : ""}
                                  </td>
                                  <td className="py-2 px-2 sm:px-4 text-center">
                                    {p ? parseFloat(p.product_total_price || 0).toLocaleString() : ""}
                                  </td>
                                  <td className="py-2 px-2 sm:px-4 text-center">
                                    {idx === 0 ? (
                                      <button
                                        onClick={() => window.open(`/module/sale_return/view/${r.id}`, "_blank")}
                                        title="View"
                                        className="p-1 text-blue-600 rounded hover:bg-blue-100"
                                      >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                          <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                                          <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                                        </svg>
                                      </button>
                                    ) : ""}
                                  </td>
                                </tr>
                              ))}
                              <tr className="font-semibold bg-gray-50 border-t border-gray-300">
                                <td className="py-1 px-2 sm:px-4 text-right text-xs" colSpan={5}>
                                  {isBanglaMode ? "মোট" : "Total"}
                                </td>
                                <td className="py-1 px-2 sm:px-4 text-center text-sm">
                                  {parseFloat(r.total_quantity || 0).toLocaleString()}
                                </td>
                                <td className="py-1 px-2 sm:px-4 text-center text-sm">
                                  {parseFloat(r.total_return_amount || 0).toLocaleString()}
                                </td>
                                <td></td>
                              </tr>
                            </React.Fragment>
                          );
                        })
                      ) : (
                        returns.map((r) => (
                          <tr key={r.id} className="border-t hover:bg-gray-100 transition-colors duration-200">
                            <td className="py-2 px-2 sm:px-4">{r.return_date ? formatDate(new Date(r.return_date)) : "N/A"}</td>
                            <td className="py-2 px-2 sm:px-4">{r.invoice_number || "N/A"}</td>
                            <td className="py-2 px-2 sm:px-4">{r.customer_organization_name || "N/A"}</td>
                            <td className="py-2 px-2 sm:px-4 text-center">{parseFloat(r.total_quantity || 0).toLocaleString()}</td>
                            <td className="py-2 px-2 sm:px-4 text-center font-semibold">{parseFloat(r.total_return_amount || 0).toLocaleString()}</td>
                            <td className="py-2 px-2 sm:px-4">{r.return_reason || ""}</td>
                            <td className="py-2 px-2 sm:px-4 text-center">
                              <button
                                onClick={() => window.open(`/module/sale_return/view/${r.id}`, "_blank")}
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
                </div>

                {/* Pagination */}
                {isMounted && totalPages > 1 && (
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
                              {isBanglaMode ? String(item).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[d]) : item}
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
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default SaleReturnReport;
