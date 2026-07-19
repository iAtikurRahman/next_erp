"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const LoanReport = () => {
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, loaded } = useModulePermissions("report", "loan_report");

  const [banks, setBanks] = useState([]);
  const [loans, setLoans] = useState([]);
  const [selectedBankId, setSelectedBankId] = useState("");
  const [selectedLoanId, setSelectedLoanId] = useState("");
  const [interestEntries, setInterestEntries] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loanInfo, setLoanInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  const [feedbackMessage, setFeedbackMessage] = useState("");

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        if (res.data?.token) setToken(res.data.token);
      } catch (e) {
        console.error("Token fetch failed:", e);
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (token) fetchBanks();
  }, [token]);

  const fetchBanks = async () => {
    try {
      const res = await axios.get("/api/auth/report/loan_report?type=banks", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) setBanks(res.data.data || []);
    } catch (e) {
      console.error("Error fetching banks:", e);
    }
  };

  const fetchLoans = async (bankId) => {
    setLoans([]);
    setSelectedLoanId("");
    setInterestEntries([]);
    setSummary(null);
    setLoanInfo(null);
    if (!bankId) return;
    try {
      const res = await axios.get("/api/auth/report/loan_report?type=loans&bank_id=" + bankId, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) setLoans(res.data.data || []);
    } catch (e) {
      console.error("Error fetching loans:", e);
    }
  };

  const fetchInterestData = async (loanId) => {
    setLoading(true);
    setInterestEntries([]);
    setSummary(null);
    setLoanInfo(null);
    try {
      const res = await axios.get("/api/auth/report/loan_report?type=interest&loan_id=" + loanId, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        setInterestEntries(res.data.data || []);
        setSummary(res.data.summary);
        setLoanInfo(res.data.loan);
      }
    } catch (e) {
      console.error("Error fetching interest data:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleBankChange = (e) => {
    const bankId = e.target.value;
    setSelectedBankId(bankId);
    fetchLoans(bankId);
  };

  const handleLoanChange = (e) => {
    const loanId = e.target.value;
    setSelectedLoanId(loanId);
    if (loanId) fetchInterestData(loanId);
  };

  const handleDownloadPDF = async () => {
    if (!interestEntries || interestEntries.length === 0) {
      setFeedbackMessage(isBanglaMode ? "পিডিএফের জন্য কোনো ডেটা নেই" : "No data available for PDF");
      return;
    }
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const currentDate = new Date();
      const formattedDate = currentDate.toLocaleDateString();
      const printDateStr = isBanglaMode ? formatDateStr(currentDate.toISOString().split("T")[0]) : formattedDate;
      const reportTitle = isBanglaMode ? "লোন সুদ রিপোর্ট" : "Loan Interest Report";
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const pdfElement = document.createElement("div");
      pdfElement.style.width = "100%";
      pdfElement.style.maxWidth = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.boxSizing = "border-box";
      pdfElement.style.margin = "0 auto";

      const outstandingInterest = Number(loanInfo?.outstanding_interest || 0);
      const totalAlloc = interestEntries.reduce((s, e) => s + Number(e.day_wise_total_allocation || 0), 0);
      const totalRepay = interestEntries.reduce((s, e) => s + Number(e.day_wise_total_repayment || 0), 0);
      const totalInterest = interestEntries.reduce((s, e) => s + Number(e.date_wise_interest_amount || 0), 0) + outstandingInterest;

      const lastEntry = interestEntries[interestEntries.length - 1];
      const lastRemaining = lastEntry ? Number(lastEntry.day_wise_remainig_loan_amount || 0) : 0;

      pdfElement.innerHTML = `
        <div style="text-align: center; margin-bottom: 15px;">
          ${companyHeaderHTML}
        </div>
        <div style="margin-bottom: 10px; font-size: 11px;">
          <strong>${isBanglaMode ? "লোন নং:" : "Loan No:"}</strong> ${loanInfo?.loan_number || "N/A"} &nbsp;&nbsp;
          <strong>${isBanglaMode ? "সীমা:" : "Limit:"}</strong> ${loanInfo ? formatAmount(loanInfo.loan_limit) : "0"} &nbsp;&nbsp;
          <strong>${isBanglaMode ? "সুদের হার:" : "Rate:"}</strong> ${loanInfo?.interest_rate || 0}%
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #e5e7eb;">
              <th style="padding: 4px; text-align: left; border: 1px solid #ddd;">${isBanglaMode ? "তারিখ" : "Date"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd;">${isBanglaMode ? "লোন বরাদ্দ" : "Loan Allocation"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd;">${isBanglaMode ? "লোন পরিশোধ" : "Loan Repayment"}</th>
              <th style="padding: 4px; text-align: center; border: 1px solid #ddd;">${isBanglaMode ? "অবশিষ্ট লোন ব্যালেন্স" : "Remaining Loan Balance"}</th>
              <th style="padding: 4px; text-align: right; border: 1px solid #ddd;">${isBanglaMode ? "সুদের পরিমাণ" : "Interest Amount"}</th>
            </tr>
          </thead>
          <tbody>
            ${Number(loanInfo?.outstanding_interest || 0) > 0 ? `
              <tr style="background-color: #fef9c3; font-weight: bold;">
                <td style="padding: 4px; border: 1px solid #ddd;"></td>
                <td style="padding: 4px; border: 1px solid #ddd;"></td>
                <td style="padding: 4px; border: 1px solid #ddd;"></td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: right; font-weight: bold;">${isBanglaMode ? "পূর্বের বকেয়া সুদ" : "Previous Outstanding Interest"}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">${formatAmount(loanInfo.outstanding_interest)}</td>
              </tr>
            ` : ""}
            ${interestEntries.map((entry, index) => `
              <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
                <td style="padding: 4px; border: 1px solid #ddd;">${formatDateStr(entry.interest_date)}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center;">${formatAmount(entry.day_wise_total_allocation)}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center;">${formatAmount(entry.day_wise_total_repayment)}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: center;">${formatAmount(entry.day_wise_remainig_loan_amount)}</td>
                <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">${formatAmount(entry.date_wise_interest_amount)}</td>
              </tr>
            `).join("")}
          </tbody>
          <tfoot>
            <tr style="background-color: #d1fae5; font-weight: bold;">
              <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? "মোট:" : "Total:"}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">${formatAmount(totalAlloc)}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">${formatAmount(totalRepay)}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">${formatAmount(lastRemaining)}</td>
              <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">${formatAmount(totalInterest)}</td>
            </tr>
          </tfoot>
        </table>
        <div style="display: flex; justify-content: space-between; font-size: 9px; margin-top: 10px;">
          <div><p style="margin: 0;">${isBanglaMode ? "মোট দিন:" : "Total Days:"} ${isBanglaMode ? toBanglaDigits(String(interestEntries.length)) : interestEntries.length}</p></div>
          <div><p style="margin: 0;">${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${printDateStr}</p></div>
        </div>
      `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `loan-interest-report-${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, letterRendering: true, logging: false },
        jsPDF: { unit: "in", format: "a4", orientation: "landscape" },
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

      setFeedbackMessage(isBanglaMode ? "পিডিএফ সফলভাবে তৈরি হয়েছে" : "PDF generated successfully");
    } catch (error) {
      console.error("PDF generation failed:", error);
      setFeedbackMessage(isBanglaMode ? "পিডিএফ তৈরি ব্যর্থ হয়েছে" : "Failed to generate PDF");
    }
  };

  const handleDownloadXLSX = () => {
    try {
      if (!interestEntries || interestEntries.length === 0) {
        setFeedbackMessage(isBanglaMode ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই" : "No data available for XLSX export");
        return;
      }

      const outstandingInt = Number(loanInfo?.outstanding_interest || 0);
      const rows = [];

      if (outstandingInt > 0) {
        rows.push({
          SL: "",
          Date: isBanglaMode ? "পূর্বের বকেয়া সুদ" : "Previous Outstanding Interest",
          Allocation: 0,
          Repayment: 0,
          Remaining: 0,
          Interest: outstandingInt,
        });
      }

      interestEntries.forEach((entry, index) => {
        rows.push({
          SL: index + 1,
          Date: formatDateStr(entry.interest_date),
          Allocation: Number(entry.day_wise_total_allocation || 0),
          Repayment: Number(entry.day_wise_total_repayment || 0),
          Remaining: Number(entry.day_wise_remainig_loan_amount || 0),
          Interest: Number(entry.date_wise_interest_amount || 0),
        });
      });

      const totalAlloc = rows.reduce((s, r) => s + r.Allocation, 0);
      const totalRepay = rows.reduce((s, r) => s + r.Repayment, 0);
      const totalInterest = rows.reduce((s, r) => s + r.Interest, 0);
      const lastRemaining = rows.length > 0 ? rows[rows.length - 1].Remaining : 0;

      rows.push({
        SL: "",
        Date: "TOTAL",
        Allocation: totalAlloc,
        Repayment: totalRepay,
        Remaining: lastRemaining,
        Interest: totalInterest,
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Loan Interest Report");

      const currentDate = new Date();
      const filename = `loan-interest-report-${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}.xlsx`;

      XLSX.writeFile(workbook, filename);
      setFeedbackMessage(isBanglaMode ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে" : "XLSX exported successfully");
    } catch (error) {
      console.error("XLSX export error:", error);
      setFeedbackMessage(isBanglaMode ? "XLSX এক্সপোর্ট ব্যর্থ হয়েছে" : "Failed to export XLSX");
    }
  };

  const toBanglaDigits = (str) => {
    const bangla = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return str.replace(/\d/g, (d) => bangla[parseInt(d)]);
  };

  const formatAmount = (value) => {
    const num = Number(value);
    if (Number.isNaN(num)) return isBanglaMode ? "০" : "0";
    const hasFraction = Math.abs(num % 1) > 0.000001;
    const formatted = num.toLocaleString("en-US", {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    });
    return isBanglaMode ? toBanglaDigits(formatted) : formatted;
  };

  const formatDateStr = (dateStr) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr.split("T")[0]);
    if (isBanglaMode) {
      const banglaMonths = ["জানুয়ারী", "ফেব্রুয়ারী", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
      const day = toBanglaDigits(String(d.getDate()).padStart(2, "0"));
      const month = banglaMonths[d.getMonth()];
      const year = toBanglaDigits(String(d.getFullYear()));
      return `${day} ${month} ${year}`;
    }
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  };

  const handleBarModeChange = (v) => { setIsBarMode(v); localStorage.setItem("isBarMode", v); };
  const handleLanguageChange = (v) => { setIsBanglaMode(v); localStorage.setItem("isBanglaMode", v); };

  if (!loaded) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        </div>
      </div>
    );
  }

  if (!canSee) {
    return (
      <>
        <ErpHeader onLanguageChange={handleLanguageChange} />
        <ErpSidebar onBarModeChange={handleBarModeChange} />
        <div className={`absolute top-[72px] left-0 right-0 bg-gray-100 min-h-screen flex items-center justify-center ${isBarMode ? "md:left-[50px]" : "md:left-[200px]"}`}>
          <p className="text-red-500 text-lg font-semibold">
            {isBanglaMode ? "আপনার এই পৃষ্ঠা দেখার অনুমতি নেই" : "You do not have permission to view this page"}
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}>
        <h1 className="text-2xl font-bold mb-6 mt-4 text-center">
          {isBanglaMode ? "লোন সুদ রিপোর্ট" : "Loan Interest Report"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 mb-6 w-11/12 max-w-7xl items-start">
          <select
            value={selectedBankId}
            onChange={handleBankChange}
            className="border border-gray-300 rounded p-2 w-full sm:w-auto flex-1 min-w-0 text-sm"
          >
            <option value="">{isBanglaMode ? "-- ব্যাংক নির্বাচন করুন --" : "-- Select Bank --"}</option>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>{b.bank_name}</option>
            ))}
          </select>

          <select
            value={selectedLoanId}
            onChange={handleLoanChange}
            disabled={!selectedBankId}
            className="border border-gray-300 rounded p-2 w-full sm:w-auto flex-1 min-w-0 text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
          >
            <option value="">{isBanglaMode ? "-- লোন নির্বাচন করুন --" : "-- Select Loan --"}</option>
            {loans.map((l) => (
              <option key={l.id} value={l.id}>{l.loan_number}</option>
            ))}
          </select>

          <div className="flex w-full sm:w-auto gap-2.5">
            <button
              onClick={handleDownloadPDF}
              disabled={!interestEntries.length}
              className="flex-1 sm:flex-none bg-green-500 text-white px-3 sm:px-3.5 h-10 rounded hover:bg-green-600 transition-colors text-sm sm:text-base whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              PDF
            </button>
            <button
              onClick={handleDownloadXLSX}
              disabled={!interestEntries.length}
              className="flex-1 sm:flex-none bg-emerald-600 text-white px-3 sm:px-3.5 h-10 rounded hover:bg-emerald-700 transition-colors text-sm sm:text-base whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              XLSX
            </button>
          </div>
        </div>

        {selectedLoanId && (
          <div className="w-11/12 max-w-7xl px-0">
            {loanInfo && (
              <div className="flex flex-wrap gap-4 mb-3 px-2 sm:px-4 text-sm">
                <span className="font-semibold text-gray-700">
                  {isBanglaMode ? "ব্যাংকের নাম:" : "Bank Name:"} <span className="font-normal">{loanInfo.bank_name}</span>
                </span>
                <span className="font-semibold text-gray-700">
                  {isBanglaMode ? "লোন নং:" : "Loan No:"} <span className="font-normal">{loanInfo.loan_number}</span>
                </span>
                <span className="font-semibold text-gray-700">
                  {isBanglaMode ? "লোন সীমা:" : "Loan Limit:"} <span className="font-normal">{formatAmount(loanInfo.loan_limit)}</span>
                </span>
                <span className="font-semibold text-gray-700">
                  {isBanglaMode ? "পূর্বের বকেয়া পরিমাণ:" : "Previous Outstanding Amount:"} <span className="font-normal">{formatAmount(loanInfo.outstanding_loan_amount)}</span>
                </span>
                <span className="font-semibold text-gray-700">
                  {isBanglaMode ? "পূর্বের বকেয়া সুদ:" : "Previous Outstanding Interest:"} <span className="font-normal">{formatAmount(loanInfo.outstanding_interest)}</span>
                </span>
                <span className="font-semibold text-gray-700">
                  {isBanglaMode ? "সুদের হার:" : "Interest Rate:"} <span className="font-normal">{loanInfo.interest_rate}%</span>
                </span>
                {summary && (
                  <>
                    <span className="font-semibold text-gray-700">
                      {isBanglaMode ? "মোট সুদ:" : "Total Interest:"} <span className="font-normal">{formatAmount(Number(summary.total_interest) + Number(loanInfo.outstanding_interest || 0))}</span>
                    </span>
                  </>
                )}
              </div>
            )}

            {loading ? (
              <p className="text-center text-gray-500 py-8">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
            ) : interestEntries.length === 0 ? (
              <p className="text-center text-gray-400 py-8">
                {isBanglaMode ? "কোনো সুদের তথ্য পাওয়া যায়নি।" : "No interest data found."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
                  <thead className="bg-gray-200">
                    <tr>
                      <th className="py-2 px-2 sm:px-4 text-left text-xs sm:text-sm font-semibold">{isBanglaMode ? "তারিখ" : "Date"}</th>
                      <th className="py-2 px-2 sm:px-4 text-center text-xs sm:text-sm font-semibold">{isBanglaMode ? "লোন বরাদ্দ" : "Loan Allocation"}</th>
                      <th className="py-2 px-2 sm:px-4 text-center text-xs sm:text-sm font-semibold">{isBanglaMode ? "লোন পরিশোধ" : "Loan Repayment"}</th>
                      <th className="py-2 px-2 sm:px-4 text-center text-xs sm:text-sm font-semibold">{isBanglaMode ? "অবশিষ্ট লোন ব্যালেন্স" : "Remaining Loan Balance"}</th>
                      <th className="py-2 px-2 sm:px-4 text-right text-xs sm:text-sm font-semibold">{isBanglaMode ? "সুদের পরিমাণ" : "Interest Amount"}</th>
                    </tr>
                  </thead>
                    <tbody>
                    {loanInfo?.outstanding_interest > 0 && (
                      <tr className="border-t bg-yellow-50 font-medium">
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm"></td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm"></td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm"></td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-right font-semibold">
                          {isBanglaMode ? "পূর্বের বকেয়া সুদ" : "Previous Outstanding Interest"}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-right font-semibold">
                          {formatAmount(loanInfo.outstanding_interest)}
                        </td>
                      </tr>
                    )}
                    {interestEntries.map((entry, index) => (
                      <tr key={entry.id} className="border-t hover:bg-gray-100 transition-colors duration-200">
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm">{formatDateStr(entry.interest_date)}</td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">{formatAmount(entry.day_wise_total_allocation)}</td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">{formatAmount(entry.day_wise_total_repayment)}</td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">{formatAmount(entry.day_wise_remainig_loan_amount)}</td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-right">{formatAmount(entry.date_wise_interest_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  {summary && (
                    <tfoot>
                      <tr className="font-semibold bg-gray-50 border-t">
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm">
                          {isBanglaMode ? "মোট দিন:" : "Total Days:"} {isBanglaMode ? toBanglaDigits(String(interestEntries.length)) : interestEntries.length}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">{formatAmount(summary.total_allocation)}</td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">{formatAmount(summary.total_repayment)}</td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">{formatAmount(summary.current_remaining)}</td>
                        <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-right">{formatAmount(Number(summary.total_interest) + Number(loanInfo?.outstanding_interest || 0))}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export const dynamic = 'force-dynamic';

export default LoanReport;
