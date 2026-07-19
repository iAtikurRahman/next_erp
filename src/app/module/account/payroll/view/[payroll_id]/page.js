"use client";

import React, { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import axios from "axios";
import html2pdf from "html2pdf.js";
import CompanyHeader from "../../../../../_components/CompanyHeader";
import { useModulePermissions } from "../../../../../_components/PermissionsContext";

const PayrollViewPage = () => {
  const { payroll_id } = useParams();
  const [payroll, setPayroll] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [token, setToken] = useState(null);
  const componentRef = useRef(null);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "payroll");

  const convertToBengaliNumbers = (text) => {
    if (!text) return text;
    const bengaliNumbers = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
  };

  const formatNumber = (num) => {
    const val = Number(num) || 0;
    return isBanglaMode ? convertToBengaliNumbers(val.toLocaleString()) : val.toLocaleString();
  };

  useEffect(() => {
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBanglaMode(savedBanglaMode);
  }, []);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        setToken(res.data?.token);
      } catch (err) {
        setError("Failed to retrieve token");
        setLoading(false);
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (!payroll_id || !token) return;

    const fetchPayrollData = async () => {
      try {
        const res = await axios.get(`/api/auth/account/payroll/view?payroll_id=${payroll_id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.data && res.data.success) {
          setPayroll(res.data.payroll);
          setUsers(res.data.users || []);
        } else {
          setError("Payroll not found");
        }
      } catch (err) {
        setError("Error fetching payroll details");
      } finally {
        setLoading(false);
      }
    };

    fetchPayrollData();
  }, [payroll_id, token]);

  const toggleLanguage = () => {
    const newMode = !isBanglaMode;
    setIsBanglaMode(newMode);
    localStorage.setItem("isBanglaMode", newMode);
  };

  useEffect(() => {
    const handleAfterPrint = () => {
      const element = componentRef.current;
      if (element) element.style.minHeight = "";
    };
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    const element = componentRef.current;
    if (!element) return;

    // A4 Landscape exact CSS pixel dimensions at 96dpi
    const A4_H = 210 * 96 / 25.4; // landscape height = 793.7px
    const A4_W = 297 * 96 / 25.4; // landscape width  = 1122.5px

    // Save
    const savedMinH    = element.style.minHeight;
    const savedWidth   = element.style.width;
    const savedMaxW    = element.style.maxWidth;
    const savedDisplay = element.style.display;

    // Simulate A4 landscape width, block display
    element.style.width     = A4_W + "px";
    element.style.maxWidth  = A4_W + "px";
    element.style.display   = "block";
    element.style.minHeight = "0px";
    void element.offsetHeight;

    const contentH = element.scrollHeight;
    const pages    = Math.ceil(contentH / A4_H);

    // Restore
    element.style.width     = savedWidth;
    element.style.maxWidth  = savedMaxW;
    element.style.display   = savedDisplay;
    element.style.minHeight = savedMinH;
    void element.offsetHeight;

    // Set container minHeight so signature sits at bottom of last page
    element.style.minHeight = (pages * A4_H) + "px";
    void element.offsetHeight;

    const opt = {
      margin: 0,
      filename: `payroll-${payroll?.payroll_year || ""}-${payroll?.payroll_month || ""}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: "in", format: "a4", orientation: "landscape" },
    };
    await html2pdf().set(opt).from(element).save();

    // Restore
    element.style.minHeight = savedMinH;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <p className="text-gray-500 text-lg">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <p className="text-red-500 text-lg">{error}</p>
      </div>
    );
  }

  const totalSalary = users.reduce((sum, u) => sum + (Number(u.gross_salary) || 0), 0);
  const totalBonus = users.reduce((sum, u) => sum + (Number(u.bonus) || 0), 0);
  const totalPhoneBill = users.reduce((sum, u) => sum + (Number(u.phone_bill) || 0), 0);
  const totalLoan = users.reduce((sum, u) => sum + (Number(u.loan_deduction) || 0), 0);
  const totalTax = users.reduce((sum, u) => sum + (Number(u.tax_amount) || 0), 0);
  const totalAbsentDeduction = users.reduce((sum, u) => sum + (Number(u.absent_deduction_amount) || 0), 0);
  const totalPayment = users.reduce((sum, u) => {
    const salary = Number(u.gross_salary) || 0;
    const bonus = Number(u.bonus) || 0;
    const phone = Number(u.phone_bill) || 0;
    const loan = Number(u.loan_deduction) || 0;
    const tax = Number(u.tax_amount) || 0;
    const absentDed = Number(u.absent_deduction_amount) || 0;
    return sum + salary + bonus + phone - loan - tax - absentDed;
  }, 0);
  const hasBonusColumn = totalBonus > 0;
  const hasAbsentDeductionColumn = totalAbsentDeduction > 0;
  const hasPhoneBillColumn = totalPhoneBill > 0;
  const hasLoanColumn = totalLoan > 0;
  const hasTaxColumn = totalTax > 0;

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <div className="min-h-screen bg-gray-100 p-4 payroll-outer">
      {/* Action Buttons */}
      <div className="flex justify-center space-x-4 mb-4 print:hidden">
        <button
          onClick={handleDownloadPDF}
          className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 font-semibold"
        >
          {isBanglaMode ? "⬇️ পিডিএফ ডাউনলোড করুন" : "⬇️ Download PDF"}
        </button>
        <button
          onClick={handlePrint}
          className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 font-semibold"
        >
          {isBanglaMode ? "🖨️ প্রিন্ট করুন" : "🖨️ Print"}
        </button>
        <button
          onClick={toggleLanguage}
          className="bg-gray-600 text-white px-6 py-2 rounded hover:bg-gray-700 font-semibold"
        >
          {isBanglaMode ? "Show English" : "বাংলা দেখুন"}
        </button>
      </div>

      {/* PDF Content */}
      <div
        ref={componentRef}
        className="max-w-7xl mx-auto bg-white shadow-lg rounded-lg p-4 flex flex-col payroll-print-container"
        style={{ fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif", minHeight: "7.67in", fontSize: "11px" }}
      >
        <CompanyHeader title={isBanglaMode ? "বেতন শীট" : "Payroll Sheet"} />

        {/* Payroll Info */}
        <div className="flex justify-between items-center mb-2 text-xs border-b pb-2">
          <div>
            <p>
              <span className="font-semibold">{isBanglaMode ? "তারিখ:" : "Date:"}</span>{" "}
              {payroll?.created_at
                ? (() => {
                    const d = new Date(payroll.created_at);
                    const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
                    const formatted = `${d.getDate()} ${months[d.getMonth()]},${d.getFullYear()}`;
                    return isBanglaMode ? convertToBengaliNumbers(formatted) : formatted;
                  })()
                : "N/A"}
            </p>
            <p>
              <span className="font-semibold">{isBanglaMode ? "অফিস:" : "Office:"}</span>{" "}
              {payroll?.office_name || "N/A"}
            </p>
          </div>
          <div className="text-right">
            <p>
              <span className="font-semibold">{isBanglaMode ? "মাস:" : "Month:"}</span>{" "}
              {payroll?.payroll_month
                ? isBanglaMode
                  ? {
                      January: "জানুয়ারি", February: "ফেব্রুয়ারি", March: "মার্চ", April: "এপ্রিল",
                      May: "মে", June: "জুন", July: "জুলাই", August: "আগস্ট",
                      September: "সেপ্টেম্বর", October: "অক্টোবর", November: "নভেম্বর", December: "ডিসেম্বর"
                    }[payroll.payroll_month] || payroll.payroll_month
                  : payroll.payroll_month
                : "N/A"}
            </p>
            <p>
              <span className="font-semibold">{isBanglaMode ? "বছর:" : "Year:"}</span>{" "}
              {isBanglaMode ? convertToBengaliNumbers(payroll?.payroll_year || "") : payroll?.payroll_year || "N/A"}
            </p>
          </div>
        </div>

        {/* Department-wise Employee Tables */}
        {(() => {
          const departmentGroups = {};
          users.forEach((user) => {
            const deptName = user.department_name || (isBanglaMode ? "অন্যান্য" : "Others");
            if (!departmentGroups[deptName]) departmentGroups[deptName] = [];
            departmentGroups[deptName].push(user);
          });
          const deptEntries = Object.entries(departmentGroups);

          return deptEntries.map(([deptName, deptUsers], deptIndex) => {
            const deptSalary = deptUsers.reduce((sum, u) => sum + (Number(u.gross_salary) || 0), 0);
            const deptBonus = deptUsers.reduce((sum, u) => sum + (Number(u.bonus) || 0), 0);
            const deptPhone = deptUsers.reduce((sum, u) => sum + (Number(u.phone_bill) || 0), 0);
            const deptLoan = deptUsers.reduce((sum, u) => sum + (Number(u.loan_deduction) || 0), 0);
            const deptTax = deptUsers.reduce((sum, u) => sum + (Number(u.tax_amount) || 0), 0);
            const deptAbsentDed = deptUsers.reduce((sum, u) => sum + (Number(u.absent_deduction_amount) || 0), 0);
            const deptPayment = deptUsers.reduce((sum, u) => {
              const s = Number(u.gross_salary) || 0;
              const b = Number(u.bonus) || 0;
              const p = Number(u.phone_bill) || 0;
              const l = Number(u.loan_deduction) || 0;
              const t = Number(u.tax_amount) || 0;
              const ad = Number(u.absent_deduction_amount) || 0;
              return sum + s + b + p - l - t - ad;
            }, 0);

            return (
              <div key={deptName} className={`payroll-dept-table ${deptIndex > 0 ? "mt-2" : ""}`} style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
                <h3 className="text-xs font-bold mb-0 bg-blue-50 px-2 py-0.5 border border-gray-400 border-b-0">
                  {deptName}
                </h3>
                <table className="w-full border-collapse border border-gray-400 text-xs" style={{ tableLayout: "fixed", wordBreak: "break-word" }}>
                  <thead>
                    <tr className="bg-gray-200">
                      <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "4%" }}>
                        {isBanglaMode ? "ক্রমিক" : "SL"}
                      </th>
                      <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "16%" }}>
                        {isBanglaMode ? "নাম" : "Name"}
                      </th>
                      <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "10%" }}>
                        {isBanglaMode ? "পদবি" : "Designation"}
                      </th>
                      <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "9%" }}>
                        {isBanglaMode ? "বেতন" : "Salary"}
                      </th>
                      {hasAbsentDeductionColumn && (
                        <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "9%" }}>
                          {isBanglaMode ? "অনুপস্থিতি কর্তন" : "Absent Deduction"}
                        </th>
                      )}
                      {hasBonusColumn && (
                        <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "9%" }}>
                          {isBanglaMode ? "উৎসব বোনাস" : "Festival Bonus"}
                        </th>
                      )}
                      {hasPhoneBillColumn && (
                        <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "8%" }}>
                          {isBanglaMode ? "ফোন বিল" : "Phone Bill"}
                        </th>
                      )}
                      {hasLoanColumn && (
                        <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "8%" }}>
                          {isBanglaMode ? "ঋণ" : "Loan"}
                        </th>
                      )}
                      {hasTaxColumn && (
                        <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "8%" }}>
                          {isBanglaMode ? "আয়কর" : "Income Tax"}
                        </th>
                      )}
                      <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "10%" }}>
                        {isBanglaMode ? "পরিশোধের পরিমাণ" : "Payment Amount"}
                      </th>
                      <th className="border border-gray-400 py-0.5 px-1 text-center" style={{ width: "9%" }}>
                        {isBanglaMode ? "স্বাক্ষর" : "Signature"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {deptUsers.map((user, index) => {
                      const salary = Number(user.gross_salary) || 0;
                      const bonus = Number(user.bonus) || 0;
                      const phone = Number(user.phone_bill) || 0;
                      const loan = Number(user.loan_deduction) || 0;
                      const tax = Number(user.tax_amount) || 0;
                      const absentDed = Number(user.absent_deduction_amount) || 0;
                      const payment = salary + bonus + phone - loan - tax - absentDed;

                      return (
                        <tr key={user.id || index} className="hover:bg-gray-50">
                          <td className="border border-gray-400 py-0.5 px-1 text-center">
                            {isBanglaMode ? convertToBengaliNumbers(String(index + 1)) : index + 1}
                          </td>
                          <td className="border border-gray-400 py-0.5 px-1">
                            {user.name || "N/A"}
                          </td>
                          <td className="border border-gray-400 py-0.5 px-1 text-center">
                            {user.designation_name || "N/A"}
                          </td>
                          <td className="border border-gray-400 py-0.5 px-1 text-center">
                            {formatNumber(salary)}
                          </td>
                          {hasAbsentDeductionColumn && (
                            <td className="border border-gray-400 py-0.5 px-1 text-center">
                              {formatNumber(absentDed)}
                            </td>
                          )}
                          {hasBonusColumn && (
                            <td className="border border-gray-400 py-0.5 px-1 text-center">
                              {formatNumber(bonus)}
                            </td>
                          )}
                          {hasPhoneBillColumn && (
                            <td className="border border-gray-400 py-0.5 px-1 text-center">
                              {formatNumber(phone)}
                            </td>
                          )}
                          {hasLoanColumn && (
                            <td className="border border-gray-400 py-0.5 px-1 text-center">
                              {formatNumber(loan)}
                            </td>
                          )}
                          {hasTaxColumn && (
                            <td className="border border-gray-400 py-0.5 px-1 text-center">
                              {formatNumber(tax)}
                            </td>
                          )}
                          <td className="border border-gray-400 py-0.5 px-1 text-center font-semibold">
                            {formatNumber(payment)}
                          </td>
                          <td className="border border-gray-400 py-0.5 px-1 text-center" style={{ minWidth: "60px" }}>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-100 font-bold">
                      <td className="border border-gray-400 py-0.5 px-1 text-center" colSpan="3">
                        {isBanglaMode ? "উপ-মোট" : "Sub Total"}
                      </td>
                      <td className="border border-gray-400 py-0.5 px-1 text-center">
                        {formatNumber(deptSalary)}
                      </td>
                      {hasAbsentDeductionColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">
                          {formatNumber(deptAbsentDed)}
                        </td>
                      )}
                      {hasBonusColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">
                          {formatNumber(deptBonus)}
                        </td>
                      )}
                      {hasPhoneBillColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">
                          {formatNumber(deptPhone)}
                        </td>
                      )}
                      {hasLoanColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">
                          {formatNumber(deptLoan)}
                        </td>
                      )}
                      {hasTaxColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">
                          {formatNumber(deptTax)}
                        </td>
                      )}
                      <td className="border border-gray-400 py-0.5 px-1 text-center">
                        {formatNumber(deptPayment)}
                      </td>
                      <td className="border border-gray-400 py-0.5 px-1"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            );
          });
        })()}

        {/* Grand Total Summary Table */}
        <div className="mt-3 payroll-grand-total" style={{ pageBreakInside: "avoid", breakInside: "avoid", width: "100%", alignSelf: "stretch" }}>
          <h3 className="text-xs font-bold mb-0 bg-green-50 px-2 py-0.5 border border-gray-400 border-b-0">
            {isBanglaMode ? "সর্বমোট (বিভাগ অনুযায়ী)" : "Grand Total (Department Wise)"}
          </h3>
          <table className="w-full border-collapse border border-gray-400 text-xs">
            <thead>
              <tr className="bg-gray-200">
                <th className="border border-gray-400 py-0.5 px-1 text-center">
                  {isBanglaMode ? "বিভাগ" : "Department"}
                </th>
                <th className="border border-gray-400 py-0.5 px-1 text-center">
                  {isBanglaMode ? "জনসংখ্যা" : "Employees"}
                </th>
                <th className="border border-gray-400 py-0.5 px-1 text-center">
                  {isBanglaMode ? "বেতন" : "Salary"}
                </th>
                {hasAbsentDeductionColumn && (
                  <th className="border border-gray-400 py-0.5 px-1 text-center">
                    {isBanglaMode ? "অনুপস্থিতি কর্তন" : "Absent Deduction"}
                  </th>
                )}
                {hasBonusColumn && (
                  <th className="border border-gray-400 py-0.5 px-1 text-center">
                    {isBanglaMode ? "উৎসব বোনাস" : "Festival Bonus"}
                  </th>
                )}
                {hasPhoneBillColumn && (
                  <th className="border border-gray-400 py-0.5 px-1 text-center">
                    {isBanglaMode ? "ফোন বিল" : "Phone Bill"}
                  </th>
                )}
                {hasLoanColumn && (
                  <th className="border border-gray-400 py-0.5 px-1 text-center">
                    {isBanglaMode ? "ঋণ" : "Loan"}
                  </th>
                )}
                {hasTaxColumn && (
                  <th className="border border-gray-400 py-0.5 px-1 text-center">
                    {isBanglaMode ? "আয়কর" : "Income Tax"}
                  </th>
                )}
                <th className="border border-gray-400 py-0.5 px-1 text-center">
                  {isBanglaMode ? "পরিশোধের পরিমাণ" : "Payment Amount"}
                </th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const departmentGroups = {};
                users.forEach((user) => {
                  const deptName = user.department_name || (isBanglaMode ? "অন্যান্য" : "Others");
                  if (!departmentGroups[deptName]) departmentGroups[deptName] = [];
                  departmentGroups[deptName].push(user);
                });
                return Object.entries(departmentGroups).map(([deptName, deptUsers]) => {
                  const dSalary = deptUsers.reduce((sum, u) => sum + (Number(u.gross_salary) || 0), 0);
                  const dBonus = deptUsers.reduce((sum, u) => sum + (Number(u.bonus) || 0), 0);
                  const dPhone = deptUsers.reduce((sum, u) => sum + (Number(u.phone_bill) || 0), 0);
                  const dLoan = deptUsers.reduce((sum, u) => sum + (Number(u.loan_deduction) || 0), 0);
                  const dTax = deptUsers.reduce((sum, u) => sum + (Number(u.tax_amount) || 0), 0);
                  const dAbsentDed = deptUsers.reduce((sum, u) => sum + (Number(u.absent_deduction_amount) || 0), 0);
                  const dPayment = deptUsers.reduce((sum, u) => {
                    const s = Number(u.gross_salary) || 0;
                    const b = Number(u.bonus) || 0;
                    const p = Number(u.phone_bill) || 0;
                    const l = Number(u.loan_deduction) || 0;
                    const t = Number(u.tax_amount) || 0;
                    const ad = Number(u.absent_deduction_amount) || 0;
                    return sum + s + b + p - l - t - ad;
                  }, 0);
                  return (
                    <tr key={deptName} className="hover:bg-gray-50">
                      <td className="border border-gray-400 py-0.5 px-1 font-semibold">{deptName}</td>
                      <td className="border border-gray-400 py-0.5 px-1 text-center">
                        {isBanglaMode ? convertToBengaliNumbers(String(deptUsers.length)) : deptUsers.length}
                      </td>
                      <td className="border border-gray-400 py-0.5 px-1 text-center">{formatNumber(dSalary)}</td>
                      {hasAbsentDeductionColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">{formatNumber(dAbsentDed)}</td>
                      )}
                      {hasBonusColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">{formatNumber(dBonus)}</td>
                      )}
                      {hasPhoneBillColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">{formatNumber(dPhone)}</td>
                      )}
                      {hasLoanColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">{formatNumber(dLoan)}</td>
                      )}
                      {hasTaxColumn && (
                        <td className="border border-gray-400 py-0.5 px-1 text-center">{formatNumber(dTax)}</td>
                      )}
                      <td className="border border-gray-400 py-0.5 px-1 text-center font-semibold">{formatNumber(dPayment)}</td>
                    </tr>
                  );
                });
              })()}
            </tbody>
            <tfoot>
              <tr className="bg-green-50 font-bold">
                <td className="border border-gray-400 py-0.5 px-1 text-center">
                  {isBanglaMode ? "সর্বমোট" : "Grand Total"}
                </td>
                <td className="border border-gray-400 py-0.5 px-1 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(String(users.length)) : users.length}
                </td>
                <td className="border border-gray-400 py-0.5 px-1 text-center">
                  {formatNumber(totalSalary)}
                </td>
                {hasAbsentDeductionColumn && (
                  <td className="border border-gray-400 py-0.5 px-1 text-center">
                    {formatNumber(totalAbsentDeduction)}
                  </td>
                )}
                {hasBonusColumn && (
                  <td className="border border-gray-400 py-0.5 px-1 text-center">
                    {formatNumber(totalBonus)}
                  </td>
                )}
                {hasPhoneBillColumn && (
                  <td className="border border-gray-400 py-0.5 px-1 text-center">
                    {formatNumber(totalPhoneBill)}
                  </td>
                )}
                {hasLoanColumn && (
                  <td className="border border-gray-400 py-0.5 px-1 text-center">
                    {formatNumber(totalLoan)}
                  </td>
                )}
                {hasTaxColumn && (
                  <td className="border border-gray-400 py-0.5 px-1 text-center">
                    {formatNumber(totalTax)}
                  </td>
                )}
                <td className="border border-gray-400 py-0.5 px-1 text-center">
                  {formatNumber(totalPayment)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Signatures */}
        <div className="flex justify-between mt-auto payroll-signature">
          <div className="w-1/3">
            <p className="text-sm">__________________</p>
            <p className="text-sm">{isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Prepared By"}</p>
          </div>
          <div className="w-1/3 text-center">
            <p className="text-sm">________________</p>
            <p className="text-sm">{isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"}</p>
          </div>
          <div className="w-1/3 text-right">
            <p className="text-sm">________________</p>
            <p className="text-sm">{isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const dynamic = "force-dynamic";

export default PayrollViewPage;
