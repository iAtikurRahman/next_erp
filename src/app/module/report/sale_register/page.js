"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import CompanyHeader from "../../../_components/CompanyHeader";
import { getLocalStorage, setLocalStorage } from "../../../_utils/localStorage";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const convertToBengaliNumbers = (text) => {
  if (!text) return text;
  const bengaliNumbers = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
};

const SaleRegister = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "sale_register");
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [productData, setProductData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [companyName, setCompanyName] = useState("");
  const componentRef = useRef(null);

  useEffect(() => {
    const savedBarMode = getLocalStorage("isBarMode") === "true";
    const savedBanglaMode = getLocalStorage("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        if (res.data?.token) {
          setToken(res.data.token);
          // Fetch company name
          try {
            const compRes = await axios.get("/api/auth/administration/company_profile", {
              params: { company_id: "latest" },
              headers: { Authorization: `Bearer ${res.data.token}` },
            });
            if (compRes.data?.success) {
              setCompanyName(compRes.data.data?.company_info?.company_name || "");
            }
          } catch (e) {}
        }
      } catch (e) {}
    };
    fetchToken();
  }, []);

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    setLocalStorage("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    setLocalStorage("isBanglaMode", newLanguageMode);
  };

  useEffect(() => {
    if (fromDate && toDate && token) {
      fetchData();
    }
  }, [fromDate, toDate, token]);

  const fetchData = async () => {
    if (!fromDate || !toDate || !token) return;
    setLoading(true);
    try {
      const res = await axios.get("/api/auth/report/sale_register", {
        params: { from_date: fromDate, to_date: toDate },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        setProductData(res.data.data || []);
        setSummary(res.data.summary || null);
      }
    } catch (e) {
      console.error("Error fetching sale register:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    const element = componentRef.current;
    if (!element) return;
    try {
      const html2pdf = (await import("html2pdf.js")).default;

      const pdfWrapper = document.createElement("div");
      pdfWrapper.style.backgroundColor = "white";
      pdfWrapper.style.boxSizing = "border-box";
      pdfWrapper.style.width = "1065px";
      pdfWrapper.style.padding = "10px";
      pdfWrapper.innerHTML = `
        <div style="text-align:center;font-weight:bold;font-size:18px;margin-bottom:8px;">${companyName || ""}</div>
      `;
      const clonedContent = element.cloneNode(true);
      clonedContent.style.width = "100%";
      clonedContent.style.maxWidth = "100%";
      clonedContent.style.margin = "0";
      clonedContent.style.padding = "0";
      clonedContent.style.boxShadow = "none";
      pdfWrapper.appendChild(clonedContent);
      document.body.appendChild(pdfWrapper);

      // Measure content and create PDF page size to fit everything in one page
      const contentWidth = pdfWrapper.scrollWidth;
      const contentHeight = pdfWrapper.scrollHeight;
      const widthInches = contentWidth / 96 + 0.6;
      const heightInches = contentHeight / 96 + 0.6;

      const opt = {
        margin: [0.3, 0.3, 0.3, 0.3],
        filename: `sale-register-${fromDate}-to-${toDate}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, logging: false },
        jsPDF: { unit: "in", format: [widthInches, heightInches], orientation: "landscape" },
        pagebreak: { mode: ["avoid-all"] },
      };

      const pdfBlob = await html2pdf().set(opt).from(pdfWrapper).output("blob");
      document.body.removeChild(pdfWrapper);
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
    }
  };

  const handlePrint = () => window.print();

  const handleDownloadXLSX = () => {
    if (!productData.length) return;
    const rows = [];
    rows.push({ "Product Name": companyName || "", "KG": "", "Bag Size": "", "Bags": "", "Ton": "", "Avg Price/Bag": "", "Total Amount": "" });
    rows.push({ "Product Name": "", "KG": "", "Bag Size": "", "Bags": "", "Ton": "", "Avg Price/Bag": "", "Total Amount": "" });
    Object.entries(grouped).forEach(([categoryName, items]) => {
      rows.push({ "Product Name": categoryName, "KG": "", "Bag Size": "", "Bags": "", "Ton": "", "Avg Price/Bag": "", "Total Amount": "" });
      items.forEach((item) => {
        const bagSize = Number(item.bag_size) || 1;
        const qty = Number(item.total_quantity) || 0;
        const kg = qty * bagSize;
        const tons = kg / 1000;
        const totalAmt = Number(item.total_amount) || 0;
        const avgPrice = qty > 0 ? totalAmt / qty : 0;
        rows.push({
          "Product Name": `${item.product_name} ${bagSize} KG`,
          "KG": kg,
          "Bag Size": bagSize,
          "Bags": qty,
          "Ton": parseFloat(tons.toFixed(2)),
          "Avg Price/Bag": parseFloat(avgPrice.toFixed(2)),
          "Total Amount": totalAmt,
        });
      });
    });
    rows.push({ "Product Name": "Grand Total", "Total Amount": grandTotalAmount });
    rows.push({ "Product Name": "Transportation Cost", "Total Amount": totalTransport });
    rows.push({ "Product Name": "Sale Return", "Total Amount": totalSaleReturn });
    rows.push({ "Product Name": "Net Sale", "Total Amount": netSale });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sale Register");
    XLSX.writeFile(wb, `sale-register-${fromDate}-to-${toDate}.xlsx`);
  };

  const fmtNum = (num) => {
    const val = Number(num) || 0;
    const formatted = val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return isBanglaMode ? convertToBengaliNumbers(formatted) : formatted;
  };

  const fmtDate = (dateStr) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const formatted = `${dd}/${mm}/${yyyy}`;
    return isBanglaMode ? convertToBengaliNumbers(formatted) : formatted;
  };

  // Group products by parent category
  const grouped = {};
  productData.forEach((item) => {
    const cat = item.parent_product_name || "অন্যান্য";
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(item);
  });

  // Calculate grand totals
  let grandTotalKg = 0;
  let grandTotalBags = 0;
  let grandTotalAmount = 0;
  productData.forEach((item) => {
    const bagSize = Number(item.bag_size) || 1;
    const qty = Number(item.total_quantity) || 0;
    const kg = qty * bagSize;
    grandTotalKg += kg;
    grandTotalBags += qty;
    grandTotalAmount += Number(item.total_amount) || 0;
  });

  const totalTransport = summary?.total_transport || 0;
  const totalDiscount = summary?.total_discount || 0;
  const totalSaleReturn = summary?.total_sale_return || 0;
  const netSale = grandTotalAmount - totalTransport - totalSaleReturn;

  const getMonthName = (dateStr) => {
    if (!dateStr) return "";
    const banglaMonths = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
    const engMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const d = new Date(dateStr);
    return isBanglaMode ? banglaMonths[d.getMonth()] : engMonths[d.getMonth()];
  };

  const fmtDateLong = (dateStr) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const day = d.getDate();
    const month = getMonthName(dateStr);
    const year = d.getFullYear();
    return isBanglaMode
      ? `${convertToBengaliNumbers(day)} ${month} ${convertToBengaliNumbers(year)}`
      : `${day} ${month} ${year}`;
  };

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center overflow-y-auto ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-4 mt-4">
          {isBanglaMode ? "বিক্রয় রেজিস্টার" : "Sale Register"}
        </h1>

        {/* Date Filters */}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl print:hidden">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          {productData.length > 0 && (
            <>
              <button
                onClick={handleDownloadPDF}
                className="bg-green-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap hover:bg-green-600"
              >
                PDF
              </button>
              <button
                onClick={handleDownloadXLSX}
                className="bg-emerald-600 text-white px-4 py-2 rounded h-10 whitespace-nowrap hover:bg-emerald-700"
              >
                XLSX
              </button>
            </>
          )}
        </div>

        {loading && <p className="text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>}

        {/* Report Content */}
        {productData.length > 0 && !loading && (
          <div
            ref={componentRef}
            className="w-11/12 max-w-7xl bg-white shadow-lg rounded-lg p-6 mb-8"
            style={{ fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" }}
          >
            {/* Report Title */}
            <p className="text-center text-base font-bold mb-2">
              {isBanglaMode ? "বিক্রয়ের পণ্য হিসাবে বিক্রয় রেকর্ড" : "Sale Records as a Sales Product"}
            </p>
            {/* Date Range Label */}
            <p className="text-center text-base font-bold mb-4">
              {isBanglaMode
                ? `সময়কাল: ${fmtDateLong(fromDate)} থেকে ${fmtDateLong(toDate)}`
                : `Time Period: ${fmtDateLong(fromDate)} to ${fmtDateLong(toDate)}`}
            </p>
            {/* Product Tables by Category */}
            {Object.entries(grouped).map(([categoryName, items]) => {
              let catTotalKg = 0;
              let catTotalBags = 0;
              let catTotalAmount = 0;
              let catTotalTons = 0;

              const rows = items.map((item) => {
                const bagSize = Number(item.bag_size) || 1;
                const qty = Number(item.total_quantity) || 0;
                const kg = qty * bagSize;
                const tons = kg / 1000;
                const totalAmt = Number(item.total_amount) || 0;
                const avgPrice = qty > 0 ? totalAmt / qty : 0;

                catTotalKg += kg;
                catTotalBags += qty;
                catTotalAmount += totalAmt;
                catTotalTons += tons;

                return {
                  product_name: item.product_name,
                  bag_size: bagSize,
                  kg,
                  bags: qty,
                  tons,
                  avgPrice,
                  totalAmt,
                };
              });

              return (
                <div key={categoryName} className="mb-6">
                  <table className="w-full border-collapse border border-gray-400 text-sm">
                    <thead>
                      <tr className="bg-green-100">
                        <th className="border border-gray-400 px-3 py-2 text-left font-bold" colSpan="7">
                          {categoryName}
                        </th>
                      </tr>
                      <tr className="bg-gray-100">
                        <th className="border border-gray-400 px-3 py-2 text-left">
                          {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                        </th>
                        <th className="border border-gray-400 px-3 py-2 text-center">
                          {isBanglaMode ? "কেজি" : "KG"}
                        </th>
                        <th className="border border-gray-400 px-3 py-2 text-center">
                          {isBanglaMode ? "বস্তা সাইজ" : "Bag Size"}
                        </th>
                        <th className="border border-gray-400 px-3 py-2 text-center">
                          {isBanglaMode ? "বস্তা" : "Bags"}
                        </th>
                        <th className="border border-gray-400 px-3 py-2 text-center">
                          {isBanglaMode ? "টন" : "Ton"}
                        </th>
                        <th className="border border-gray-400 px-3 py-2 text-center">
                          {isBanglaMode ? "গড় দাম প্রতি বস্তা" : "Avg Price/Bag"}
                        </th>
                        <th className="border border-gray-400 px-3 py-2 text-right">
                          {isBanglaMode ? "মোট টাকা" : "Total Amount"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-gray-50">
                          <td className="border border-gray-400 px-3 py-1.5 text-left">
                            {row.product_name} {isBanglaMode
                              ? convertToBengaliNumbers(row.bag_size) + " কেজি"
                              : row.bag_size + " KG"}
                          </td>
                          <td className="border border-gray-400 px-3 py-1.5 text-center">{fmtNum(row.kg)}</td>
                          <td className="border border-gray-400 px-3 py-1.5 text-center">
                            {isBanglaMode ? convertToBengaliNumbers(row.bag_size) : row.bag_size}
                          </td>
                          <td className="border border-gray-400 px-3 py-1.5 text-center">{fmtNum(row.bags)}</td>
                          <td className="border border-gray-400 px-3 py-1.5 text-center">{fmtNum(row.tons)}</td>
                          <td className="border border-gray-400 px-3 py-1.5 text-center">{fmtNum(row.avgPrice)}</td>
                          <td className="border border-gray-400 px-3 py-1.5 text-right">{fmtNum(row.totalAmt)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-gray-100 font-bold">
                        <td className="border border-gray-400 px-3 py-2 text-right">
                          {isBanglaMode ? "মোট" : "Sub Total"}
                        </td>
                        <td className="border border-gray-400 px-3 py-2 text-right">{fmtNum(catTotalKg)}</td>
                        <td className="border border-gray-400 px-3 py-2"></td>
                        <td className="border border-gray-400 px-3 py-2 text-right">{fmtNum(catTotalBags)}</td>
                        <td className="border border-gray-400 px-3 py-2 text-right">{fmtNum(catTotalTons)}</td>
                        <td className="border border-gray-400 px-3 py-2"></td>
                        <td className="border border-gray-400 px-3 py-2 text-right">{fmtNum(catTotalAmount)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              );
            })}

            {/* Grand Total Summary */}
            <div className="mt-2">
              <table className="w-full border-collapse border border-gray-400 text-sm">
                <tbody>
                  <tr className="bg-green-50 font-bold">
                    <td className="border border-gray-400 px-3 py-2 text-left" style={{ width: "75%" }}>
                      {isBanglaMode ? "মোট" : "Grand Total"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right">{fmtNum(grandTotalAmount)}</td>
                  </tr>
                  <tr>
                    <td className="border border-gray-400 px-3 py-2 text-right font-semibold">
                      {isBanglaMode ? "গাড়ি ভাড়া" : "Transportation Cost"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right">{fmtNum(totalTransport)}</td>
                  </tr>
                  <tr>
                    <td className="border border-gray-400 px-3 py-2 text-right font-semibold">
                      {isBanglaMode ? "বিক্রয় ফেরত" : "Sale Return"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right">{fmtNum(totalSaleReturn)}</td>
                  </tr>
                  <tr className="bg-yellow-50 font-bold">
                    <td className="border border-gray-400 px-3 py-2 text-left">
                      {isBanglaMode ? "নিট চাউল বিক্রয়" : "Net Sale"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right">{fmtNum(netSale)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Footer Summary */}
            <div className="mt-4 text-sm">
              <p className="font-semibold">
                {isBanglaMode
                  ? `${getMonthName(fromDate)} মাসে মোট আদায় = ${fmtNum(summary?.total_collection || 0)}`
                  : `Total Collection in ${getMonthName(fromDate)} = ${fmtNum(summary?.total_collection || 0)}`}
              </p>
              <p className="font-semibold">
                {isBanglaMode
                  ? `সিরিয়াল নং = ${convertToBengaliNumbers(summary?.min_serial || 0)} থেকে ${convertToBengaliNumbers(summary?.max_serial || 0)} = ${convertToBengaliNumbers(summary?.total_sales || 0)} গাড়ী`
                  : `Serial No = ${summary?.min_serial || 0} to ${summary?.max_serial || 0} = ${summary?.total_sales || 0} Vehicles`}
              </p>
            </div>
          </div>
        )}

        {!loading && productData.length === 0 && fromDate && toDate && (
          <p className="text-gray-500 mt-4">
            {isBanglaMode ? "কোনো তথ্য পাওয়া যায়নি" : "No data found for the selected period"}
          </p>
        )}
      </div>
    </>
  );
};

export default SaleRegister;
