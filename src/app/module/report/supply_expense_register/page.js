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
  if (text === null || text === undefined || text === "") return text;
  const bengaliNumbers = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
};

const SupplyExpenseRegister = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "supply_expense_register");
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reportData, setReportData] = useState(null);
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
      const res = await axios.get("/api/auth/report/supply_expense_register", {
        params: { from_date: fromDate, to_date: toDate },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        setReportData(res.data.data);
      }
    } catch (e) {
      console.error("Error fetching supply expense register:", e);
    } finally {
      setLoading(false);
    }
  };

  // Format number with Indian-style commas
  const fmtNum = (num) => {
    const val = Number(num) || 0;
    const formatted = val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return isBanglaMode ? convertToBengaliNumbers(formatted) : formatted;
  };

  const fmtInt = (num) => {
    const val = Number(num) || 0;
    const formatted = val.toLocaleString("en-IN");
    return isBanglaMode ? convertToBengaliNumbers(formatted) : formatted;
  };

  const getMonthName = (dateStr) => {
    if (!dateStr) return "";
    const banglaMonths = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
    const engMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const d = new Date(dateStr);
    return isBanglaMode ? banglaMonths[d.getMonth()] : engMonths[d.getMonth()];
  };

  const getYear = (dateStr) => {
    if (!dateStr) return "";
    const y = new Date(dateStr).getFullYear();
    return isBanglaMode ? convertToBengaliNumbers(y) : y;
  };

  const fmtDateLong = (dateStr) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    const formatted = `${day}/${month}/${year}`;
    return isBanglaMode ? convertToBengaliNumbers(formatted) : formatted;
  };

  const monthLabel = fromDate ? `${getMonthName(fromDate)}-${getYear(fromDate)}` : "";

  // Derived data
  const supplyPurchases = reportData?.supply_purchases || [];
  const summary = reportData?.supply_summary || {};
  const electricityTotal = reportData?.electricity_total || 0;
  const monthlyExpenseTotal = reportData?.monthly_expense_total || 0;
  const allExpenseTotal = electricityTotal + monthlyExpenseTotal;
  const supplierPayments = reportData?.supplier_payments || [];
  const supplierPaymentsTotal = reportData?.supplier_payments_total || 0;
  const machinerySupplierPayments = reportData?.machinery_supplier_payments || [];
  const machinerySupplierPaymentsTotal = reportData?.machinery_supplier_payments_total || 0;

  // Grand totals for supplier purchases
  const grandTotalKg = supplyPurchases.reduce((sum, p) => sum + Number(p.total_kg), 0);
  const grandTotalMon = grandTotalKg / 40;
  const grandTotalAmount = supplyPurchases.reduce((sum, p) => sum + Number(p.total_amount), 0);

  // Grand total of all expenses
  const grandTotalExpense = allExpenseTotal + supplierPaymentsTotal + machinerySupplierPaymentsTotal;

  // Expenditure type translation
  const translateType = (type) => {
    const translations = {
      "Maintenance": "রক্ষণাবেক্ষণ",
      "Machinery": "যন্ত্রপাতি",
      "Utility Bills": "ইউটিলিটি বিল",
      "Licenses and Permits": "লাইসেন্স এবং অনুমতি",
      "Labor": "শ্রম",
      "Packaging Materials": "প্যাকেজিং উপকরণ",
      "Repairing": "মেরামত",
      "Taxes": "কর",
      "Electricity": "বিদ্যুৎ",
      "Gas": "গ্যাস",
      "Internet": "ইন্টারনেট",
      "Truck Fare": "ট্রাক ভাড়া",
      "Fuel Cost": "জ্বালানি খরচ",
      "Disel Purchase": "ডিজেল ক্রয়",
      "Entertainment": "বিনোদন",
      "Convenience": "সুবিধা",
      "Salary Expense": "বেতন ব্যয়",
      "Festival Bonus": "উৎসব বোনাস",
      "Donation": "দান",
      "Others": "অন্যান্য",
    };
    return isBanglaMode ? (translations[type] || type) : type;
  };

  // PDF download
  const handleDownloadPDF = async () => {
    const element = componentRef.current;
    if (!element) return;
    try {
      const html2pdf = (await import("html2pdf.js")).default;

      const pdfWrapper = document.createElement("div");
      pdfWrapper.style.backgroundColor = "white";
      pdfWrapper.style.boxSizing = "border-box";
      pdfWrapper.style.width = "750px";
      pdfWrapper.style.padding = "10px";
      pdfWrapper.style.fontSize = "11px";
      pdfWrapper.innerHTML = `
        <div style="text-align:center;font-weight:bold;font-size:15px;margin-bottom:8px;">${companyName || ""}</div>
      `;
      const clonedContent = element.cloneNode(true);
      clonedContent.style.width = "100%";
      clonedContent.style.maxWidth = "100%";
      clonedContent.style.margin = "0";
      clonedContent.style.padding = "0";
      clonedContent.style.boxShadow = "none";
      clonedContent.style.fontSize = "11px";
      // Make all tables inside smaller
      clonedContent.querySelectorAll("table").forEach(t => { t.style.fontSize = "10px"; });
      clonedContent.querySelectorAll("th, td").forEach(el => { el.style.padding = "3px 5px"; });
      clonedContent.querySelectorAll("p").forEach(el => { el.style.fontSize = "11px"; });
      pdfWrapper.appendChild(clonedContent);
      document.body.appendChild(pdfWrapper);

      const contentWidth = pdfWrapper.scrollWidth;
      const contentHeight = pdfWrapper.scrollHeight;
      const widthInches = Math.max(contentWidth / 96 + 0.6, 8.27);
      const heightInches = contentHeight / 96 + 1.0;

      const opt = {
        margin: [0.2, 0.2, 0.2, 0.2],
        filename: `supply-expense-register-${fromDate}-to-${toDate}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, logging: false, scrollY: 0 },
        jsPDF: { unit: "in", format: [widthInches, heightInches], orientation: "portrait" },
        pagebreak: { mode: ["avoid-all"], avoid: ["tr", "td", "div", "table", "p"] },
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

  // XLSX download
  const handleDownloadXLSX = () => {
    if (!reportData) return;
    const rows = [];
    rows.push({ "Item": companyName || "", "Amount": "" });
    rows.push({ "Item": isBanglaMode ? "ক্রয় ও মাসিক খরচের হিসাব" : "Purchase & Monthly Expense Account", "Amount": "" });
    rows.push({ "Item": "", "Amount": "" });

    // Supply purchases
    supplyPurchases.forEach((p) => {
      const mon = Number(p.total_kg) / 40;
      const avgPerMon = mon > 0 ? Number(p.total_amount) / mon : 0;
      rows.push({
        "Item": `${p.supply_product_name}`,
        "KG": Number(p.total_kg),
        "Mon": parseFloat(mon.toFixed(2)),
        "Avg/Mon": parseFloat(avgPerMon.toFixed(2)),
        "Amount": Number(p.total_amount),
      });
    });
    rows.push({ "Item": "Total Supply", "KG": grandTotalKg, "Mon": parseFloat(grandTotalMon.toFixed(2)), "Amount": grandTotalAmount });
    rows.push({ "Item": "", "Amount": "" });
    rows.push({ "Item": "Electricity", "Amount": electricityTotal });
    rows.push({ "Item": "Monthly Expense", "Amount": monthlyExpenseTotal });
    rows.push({ "Item": "Total Expense", "Amount": allExpenseTotal });
    rows.push({ "Item": "", "Amount": "" });
    supplierPayments.forEach((sp) => rows.push({ "Item": sp.supplier_name, "Amount": Number(sp.total_paid) }));
    rows.push({ "Item": "Supplier Payments Total", "Amount": supplierPaymentsTotal });
    rows.push({ "Item": "", "Amount": "" });
    rows.push({ "Item": "Grand Total Expense", "Amount": grandTotalExpense });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Supply Expense Register");
    XLSX.writeFile(wb, `supply-expense-register-${fromDate}-to-${toDate}.xlsx`);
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
          {isBanglaMode ? "ধান ক্রয় ও খরচের রেজিস্টার" : "Supply & Expense Register"}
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
          {reportData && (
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
        {reportData && !loading && (
          <div
            ref={componentRef}
            className="w-11/12 max-w-7xl bg-white shadow-lg rounded-lg p-6 mb-8"
            style={{ fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" }}
          >
            {/* Report Title */}
            <p className="text-center text-base font-bold mb-1">
              {isBanglaMode ? "ক্রয় ও মাসিক খরচের হিসাব" : "Purchase & Monthly Expense Account"}
            </p>
            <p className="text-center text-sm font-semibold mb-4">
              {isBanglaMode
                ? `মাস : ${fmtDateLong(fromDate)} থেকে ${fmtDateLong(toDate)}`
                : `Period: ${fmtDateLong(fromDate)} to ${fmtDateLong(toDate)}`}
            </p>

            {/* ====== Section 1: Purchase Table + Running Stats (Single Table) ====== */}
            <div className="mb-4">
              <table className="w-full border-collapse border border-gray-400 text-sm">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-400 px-3 py-2 text-left">
                      {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "ওজন কেজি" : "Weight KG"}
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "একক" : "Unit"}
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "ওজন মণ" : "Weight Mon"}
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "একক" : "Unit"}
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "গড় পড়তা" : "Avg Price/Mon"}
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-right">
                      {isBanglaMode ? "মোট টাকা" : "Total Amount"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {supplyPurchases.map((item, idx) => {
                    const kg = Number(item.total_kg) || 0;
                    const mon = kg / 40;
                    const totalAmt = Number(item.total_amount) || 0;
                    const avgPerMon = mon > 0 ? totalAmt / mon : 0;
                    return (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="border border-gray-400 px-3 py-1.5 text-left">
                          {item.supply_product_name}
                        </td>
                        <td className="border border-gray-400 px-3 py-1.5 text-center">
                          {fmtNum(kg)}
                        </td>
                        <td className="border border-gray-400 px-3 py-1.5 text-center">
                          {isBanglaMode ? "কেজি" : "KG"}
                        </td>
                        <td className="border border-gray-400 px-3 py-1.5 text-center">
                          {fmtNum(mon)}
                        </td>
                        <td className="border border-gray-400 px-3 py-1.5 text-center">
                          {isBanglaMode ? "মণ" : "Mon"}
                        </td>
                        <td className="border border-gray-400 px-3 py-1.5 text-center">
                          {kg > 0
                            ? fmtNum(avgPerMon)
                            : isBanglaMode ? "#উর্ধ্ব/০!" : "#DIV/0!"}
                        </td>
                        <td className="border border-gray-400 px-3 py-1.5 text-right">
                          {fmtNum(totalAmt)}
                        </td>
                      </tr>
                    );
                  })}
                  {/* Total Row */}
                  <tr className="bg-gray-100 font-bold">
                    <td className="border border-gray-400 px-3 py-2 text-left">
                      {isBanglaMode ? "মোট" : "Total"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-center">
                      {fmtNum(grandTotalKg)}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "কেজি" : "KG"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-center">
                      {fmtNum(grandTotalMon)}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "মণ" : "Mon"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-center"></td>
                    <td className="border border-gray-400 px-3 py-2 text-right">
                      {fmtNum(grandTotalAmount)}
                    </td>
                  </tr>
                  {/* Vehicle Info Row */}
                  <tr className="bg-blue-50">
                    <td colSpan={7} className="border border-gray-400 px-3 py-2 text-left font-semibold">
                      {isBanglaMode
                        ? `ক্রমিক = ${convertToBengaliNumbers(summary.min_serial || 0)} থেকে ${convertToBengaliNumbers(summary.max_serial || 0)} | মোট = ${convertToBengaliNumbers(summary.total_vehicles || 0)} গাড়ি`
                        : `Serial = ${summary.min_serial || 0} to ${summary.max_serial || 0} | Total = ${summary.total_vehicles || 0} Vehicles`}
                    </td>
                  </tr>
                  {/* Running Stats Header */}
                  <tr className="bg-gray-100">
                    <th colSpan={2} className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "গতমাসের জের (মন)" : "Previous Balance (Mon)"}
                    </th>
                    <th colSpan={2} className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "চলতি মাসের ক্রয়" : "Current Purchase"}
                    </th>
                    <th colSpan={2} className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "চলতিমাসে ছাটাই করা(মন)" : "Current Milling (Mon)"}
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-center">
                      {isBanglaMode ? "স্থিতি (মন)" : "Balance (Mon)"}
                    </th>
                  </tr>
                  {/* Running Stats Values */}
                  <tr>
                    <td colSpan={2} className="border border-gray-400 px-3 py-2 text-center">
                      {fmtNum(summary.previous_balance_kg / 40)}
                    </td>
                    <td colSpan={2} className="border border-gray-400 px-3 py-2 text-center">
                      {fmtNum(summary.current_purchase_kg / 40)}
                    </td>
                    <td colSpan={2} className="border border-gray-400 px-3 py-2 text-center">
                      {fmtNum(summary.current_milling_kg / 40)}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-center">
                      {fmtNum(summary.balance_kg / 40)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* ====== Section 3: Electricity Bill + Monthly Expense + Total ====== */}
            <div className="mb-4">
              <table className="w-full border-collapse border border-gray-400 text-sm">
                <tbody>
                  <tr>
                    <td className="border border-gray-400 px-3 py-2 font-semibold" style={{ width: "65%" }}>
                      {isBanglaMode
                        ? `${monthLabel} মাসের বিদ্যুৎ বিল -`
                        : `${monthLabel} Electricity Bill -`}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right font-semibold">
                      {fmtNum(electricityTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-400 px-3 py-2 font-semibold" style={{ width: "65%" }}>
                      {isBanglaMode
                        ? `${monthLabel} মাসের মাসের খরচ -`
                        : `${monthLabel} Monthly Expense -`}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right font-semibold">
                      {fmtNum(monthlyExpenseTotal)}
                    </td>
                  </tr>
                  <tr className="bg-yellow-50 font-bold">
                    <td className="border border-gray-400 px-3 py-2 text-left" style={{ width: "65%" }}>
                      {isBanglaMode
                        ? `${getMonthName(fromDate)} মাসের খরচ ও বিদ্যুৎ বিল সহ মোট`
                        : `${getMonthName(fromDate)} Total Expense Including Electricity`}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right">
                      {fmtNum(allExpenseTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* ====== Section 6: Supplier (Packaging) Payments ====== */}
            <div className="mb-4">
              <p className="text-sm font-bold mb-1">
                {isBanglaMode
                  ? `সরবরাহকারী (প্যাকেজিং) প্রদান (${getMonthName(fromDate)})`
                  : `Supplier (Packaging) Payments (${getMonthName(fromDate)})`}
              </p>
              {supplierPayments.length > 0 ? (
                <table className="w-full border-collapse border border-gray-400 text-sm">
                  <tbody>
                    {supplierPayments.map((sp, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="border border-gray-400 px-3 py-1.5 text-left" style={{ width: "65%" }}>
                          {sp.supplier_name}
                        </td>
                        <td className="border border-gray-400 px-3 py-1.5 text-right">
                          {Number(sp.total_paid) > 0 ? fmtNum(sp.total_paid) : "-"}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-gray-100 font-bold">
                      <td className="border border-gray-400 px-3 py-2 text-left">
                        {isBanglaMode
                          ? `সরবরাহকারী (প্যাকেজিং) প্রদান মোট (${getMonthName(fromDate)})`
                          : `Supplier (Packaging) Payments Total (${getMonthName(fromDate)})`}
                      </td>
                      <td className="border border-gray-400 px-3 py-2 text-right">
                        {fmtNum(supplierPaymentsTotal)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <div className="border border-dashed border-gray-300 rounded-lg p-6 text-center bg-gray-50">
                  <p className="text-gray-500 text-sm">
                    {isBanglaMode
                      ? `${getMonthName(fromDate)} মাসে প্যাকেজিং সরবরাহকারীর কোনো পেমেন্ট করা হয়নি`
                      : `No packaging supplier payments were made in ${getMonthName(fromDate)}`}
                  </p>
                </div>
              )}
            </div>

            {/* ====== Section 6b: Supplier (Machinery) Payments ====== */}
            <div className="mb-4">
              <p className="text-sm font-bold mb-1">
                {isBanglaMode
                  ? `সরবরাহকারী (যন্ত্রপাতি) প্রদান (${getMonthName(fromDate)})`
                  : `Supplier (Machinery) Payments (${getMonthName(fromDate)})`}
              </p>
              {machinerySupplierPayments.length > 0 ? (
                <table className="w-full border-collapse border border-gray-400 text-sm">
                  <tbody>
                    {machinerySupplierPayments.map((sp, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="border border-gray-400 px-3 py-1.5 text-left" style={{ width: "65%" }}>
                          {sp.supplier_name}
                        </td>
                        <td className="border border-gray-400 px-3 py-1.5 text-right">
                          {Number(sp.total_paid) > 0 ? fmtNum(sp.total_paid) : "-"}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-gray-100 font-bold">
                      <td className="border border-gray-400 px-3 py-2 text-left">
                        {isBanglaMode
                          ? `সরবরাহকারী (যন্ত্রপাতি) প্রদান মোট (${getMonthName(fromDate)})`
                          : `Supplier (Machinery) Payments Total (${getMonthName(fromDate)})`}
                      </td>
                      <td className="border border-gray-400 px-3 py-2 text-right">
                        {fmtNum(machinerySupplierPaymentsTotal)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <div className="border border-dashed border-gray-300 rounded-lg p-6 text-center bg-gray-50">
                  <p className="text-gray-500 text-sm">
                    {isBanglaMode
                      ? `${getMonthName(fromDate)} মাসে যন্ত্রপাতি সরবরাহকারীর কোনো পেমেন্ট করা হয়নি`
                      : `No machinery supplier payments were made in ${getMonthName(fromDate)}`}
                  </p>
                </div>
              )}
            </div>

            {/* ====== Section 7: Grand Summary ====== */}
            <div className="mt-4">
              <table className="w-full border-collapse border border-gray-400 text-sm">
                <tbody>
                  <tr>
                    <td className="border border-gray-400 px-3 py-2 font-semibold" style={{ width: "65%" }}>
                      {isBanglaMode ? "বিদ্যুৎ বিল ও মাসিক খরচ" : "Electricity Bill & Monthly Expense"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right font-semibold">
                      {fmtNum(allExpenseTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-400 px-3 py-2 font-semibold">
                      {isBanglaMode ? "সরবরাহকারী (প্যাকেজিং) প্রদান" : "Supplier (Packaging) Payments"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right font-semibold">
                      {fmtNum(supplierPaymentsTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-400 px-3 py-2 font-semibold">
                      {isBanglaMode ? "সরবরাহকারী (যন্ত্রপাতি) প্রদান" : "Supplier (Machinery) Payments"}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right font-semibold">
                      {fmtNum(machinerySupplierPaymentsTotal)}
                    </td>
                  </tr>
                  <tr className="bg-green-50 font-bold">
                    <td className="border border-gray-400 px-3 py-2 text-left">
                      {isBanglaMode
                        ? `সর্ব মোট খরচ (${getMonthName(fromDate)})`
                        : `Grand Total Expense (${getMonthName(fromDate)})`}
                    </td>
                    <td className="border border-gray-400 px-3 py-2 text-right">
                      {fmtNum(grandTotalExpense)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && !reportData && fromDate && toDate && (
          <p className="text-gray-500 mt-4">
            {isBanglaMode ? "কোনো তথ্য পাওয়া যায়নি" : "No data found for the selected period"}
          </p>
        )}
      </div>
    </>
  );
};

export default SupplyExpenseRegister;
