"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";
import ErpHeader from "../../../../_components/ErpHeader";
import ErpSidebar from "../../../../_components/ErpSidebar";
import { getLocalStorage, setLocalStorage } from "../../../../_utils/localStorage";
import { useModulePermissions } from "../../../../_components/PermissionsContext";

const AddPayment = () => {
  const router = useRouter();
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "payroll");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [festivalBonus, setFestivalBonus] = useState("");
  const [bonusSystem, setBonusSystem] = useState("");
  const [bonusValue, setBonusValue] = useState("");
  const [editableData, setEditableData] = useState({});
  const [payrollExists, setPayrollExists] = useState(false);
  const [offices, setOffices] = useState([]);
  const [selectedOffice, setSelectedOffice] = useState("");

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
      fetchOffices();
    }
  }, [token]);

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

  useEffect(() => {
    if (token && selectedOffice && selectedYear && selectedMonth) {
      checkPayrollExists();
    } else {
      setPayrollExists(false);
    }
  }, [token, selectedOffice, selectedYear, selectedMonth]);

  const checkPayrollExists = async () => {
    try {
      const response = await axios.get("/api/auth/account/payroll", {
        params: { page: 1, year: selectedYear, month: selectedMonth, office_id: selectedOffice },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && response.data.success) {
        const exists = (response.data.data || []).length > 0;
        setPayrollExists(exists);
        if (!exists) {
          fetchUsers();
        }
      } else {
        setPayrollExists(false);
        fetchUsers();
      }
    } catch (error) {
      setPayrollExists(false);
      fetchUsers();
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`/api/auth/user?fetchAll=true&is_active=1&office_id=${selectedOffice}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && response.data.success) {
        const members = response.data.members || [];
        // Sort by department payroll_serial_no, then designation payroll_serial_no, then salary desc
        members.sort((a, b) => {
          const deptSerialA = a.department_payroll_serial_no ?? 999999;
          const deptSerialB = b.department_payroll_serial_no ?? 999999;
          if (deptSerialA !== deptSerialB) return deptSerialA - deptSerialB;
          const desigSerialA = a.designation_payroll_serial_no ?? 999999;
          const desigSerialB = b.designation_payroll_serial_no ?? 999999;
          if (desigSerialA !== desigSerialB) return desigSerialA - desigSerialB;
          const salaryA = Number(a.salary) || 0;
          const salaryB = Number(b.salary) || 0;
          return salaryB - salaryA;
        });
        setUsers(members);
        const initialData = {};
        members.forEach((user) => {
          initialData[user.id] = { festivalBonus: "0", phoneBill: "0", loan: "0", tax: "0", absentDeduction: "0" };
        });
        setEditableData(initialData);
      }
    } catch (error) {
      setFeedbackMessage("Failed to fetch users");
    } finally {
      setLoading(false);
    }
  };

  const handleEditableChange = (userId, field, value) => {
    setEditableData((prev) => ({
      ...prev,
      [userId]: { ...prev[userId], [field]: value },
    }));
  };

  const getPaymentAmount = (user) => {
    const salary = Number(user.salary) || 0;
    const data = editableData[user.id] || { festivalBonus: "0", phoneBill: "0", loan: "0", tax: "0", absentDeduction: "0" };
    const fb = festivalBonus === "Yes" ? (parseFloat(data.festivalBonus) || 0) : 0;
    return salary + fb + (parseFloat(data.phoneBill) || 0) - (parseFloat(data.loan) || 0) - (parseFloat(data.tax) || 0) - (parseFloat(data.absentDeduction) || 0);
  };

  const getFestivalBonusValue = (user) => {
    if (festivalBonus !== "Yes") return 0;
    const salary = Number(user.salary) || 0;
    if (bonusSystem === "Percentage") {
      const pct = parseFloat(bonusValue) || 0;
      return (salary * pct) / 100;
    }
    if (bonusSystem === "Fixed Amount") {
      return parseFloat(bonusValue) || 0;
    }
    return parseFloat(editableData[user.id]?.festivalBonus) || 0;
  };

  // Update editableData when bonusSystem or bonusValue changes for Percentage/Fixed
  useEffect(() => {
    if (festivalBonus === "Yes" && (bonusSystem === "Percentage" || bonusSystem === "Fixed Amount") && users.length > 0) {
      setEditableData((prev) => {
        const updated = { ...prev };
        users.forEach((user) => {
          const salary = Number(user.salary) || 0;
          let val = "0";
          if (bonusSystem === "Percentage") {
            const pct = parseFloat(bonusValue) || 0;
            val = String((salary * pct) / 100);
          } else if (bonusSystem === "Fixed Amount") {
            val = bonusValue || "0";
          }
          updated[user.id] = { ...updated[user.id], festivalBonus: val };
        });
        return updated;
      });
    }
  }, [bonusSystem, bonusValue, festivalBonus, users]);

  const isAllFiltersFilled = () => {
    if (!selectedOffice || !selectedYear || !selectedMonth || !festivalBonus) return false;
    if (festivalBonus === "Yes") {
      if (!bonusSystem) return false;
      if ((bonusSystem === "Percentage" || bonusSystem === "Fixed Amount") && !bonusValue) return false;
    }
    return true;
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    setLocalStorage("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    setLocalStorage("isBanglaMode", newLanguageMode);
  };

  const handleSavePayroll = async () => {
    if (!users.length) return;
    setSaveLoading(true);
    try {
      const userId = localStorage.getItem("user_id") || null;

      const totalSalary = users.reduce((sum, u) => sum + (Number(u.salary) || 0), 0);
      const totalBonus = users.reduce((sum, u) => sum + getFestivalBonusValue(u), 0);
      const totalPhoneBill = users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.phoneBill) || 0), 0);
      const totalTax = users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.tax) || 0), 0);
      const totalLoan = users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.loan) || 0), 0);
      const totalAbsentDeduction = users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.absentDeduction) || 0), 0);
      const totalPayment = users.reduce((sum, u) => sum + getPaymentAmount(u), 0);

      const usersData = users.map((user) => ({
        user_id: user.id,
        gross_salary: Number(user.salary) || 0,
        bonus: getFestivalBonusValue(user),
        phone_bill: parseFloat(editableData[user.id]?.phoneBill) || 0,
        tax_amount: parseFloat(editableData[user.id]?.tax) || 0,
        loan_deduction: parseFloat(editableData[user.id]?.loan) || 0,
        absent_deduction: parseFloat(editableData[user.id]?.absentDeduction) || 0,
        payment_amount: getPaymentAmount(user),
      }));

      const response = await axios.post(
        "/api/auth/account/payroll/save",
        {
          payroll_year: selectedYear,
          payroll_month: selectedMonth,
          office_id: selectedOffice,
          salary_amount: totalSalary,
          bonus_amount: totalBonus,
          phone_bill_amount: totalPhoneBill,
          tax_amount: totalTax,
          loan_deduction: totalLoan,
          absent_deduction: totalAbsentDeduction,
          total_salary_disbursement_amount: totalPayment,
          created_by: userId,
          users: usersData,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data && response.data.success) {
        router.push("/module/account/payroll");
      } else {
        setFeedbackMessage(isBanglaMode ? "সংরক্ষণ ব্যর্থ হয়েছে" : "Failed to save payroll");
      }
    } catch (error) {
      setFeedbackMessage(isBanglaMode ? "সংরক্ষণ ব্যর্থ হয়েছে" : "Failed to save payroll");
    } finally {
      setSaveLoading(false);
    }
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
          {isBanglaMode ? "নতুন বেতন যোগ করুন" : "Add New Payroll"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filter style Year & Month dropdowns */}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <select
            value={selectedOffice}
            onChange={(e) => setSelectedOffice(e.target.value)}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">{isBanglaMode ? "অফিস নির্বাচন করুন" : "Select Office"}</option>
            {offices.map((office) => (
              <option key={office.id} value={office.id}>{office.name}</option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">{isBanglaMode ? "বছর নির্বাচন করুন" : "Select Year"}</option>
            {Array.from({ length: 21 }, (_, i) => 2020 + i).reverse().map((y) => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">{isBanglaMode ? "মাস নির্বাচন করুন" : "Select Month"}</option>
            {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select
            value={festivalBonus}
            onChange={(e) => { setFestivalBonus(e.target.value); setBonusSystem(""); setBonusValue(""); }}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">{isBanglaMode ? "উৎসব বোনাস" : "Festival Bonus"}</option>
            <option value="Yes">{isBanglaMode ? "হ্যাঁ" : "Yes"}</option>
            <option value="No">{isBanglaMode ? "না" : "No"}</option>
          </select>

          {festivalBonus === "Yes" && (
            <select
              value={bonusSystem}
              onChange={(e) => { setBonusSystem(e.target.value); setBonusValue(""); }}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">{isBanglaMode ? "বোনাস পদ্ধতি" : "Bonous System"}</option>
              <option value="Percentage">{isBanglaMode ? "পার্সেন্ট" : "Percentage"}</option>
              <option value="Fixed Amount">{isBanglaMode ? "নির্ধারিত পরিমাণ" : "Fixed Amount"}</option>
              <option value="Manual">{isBanglaMode ? "ম্যানুয়াল" : "Manual"}</option>
            </select>
          )}

          {festivalBonus === "Yes" && bonusSystem === "Percentage" && (
            <input
              type="number"
              value={bonusValue}
              onChange={(e) => setBonusValue(e.target.value)}
              placeholder={isBanglaMode ? "বোনাস পার্সেন্ট লিখুন" : "Type bonus percentage"}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          )}

          {festivalBonus === "Yes" && bonusSystem === "Fixed Amount" && (
            <input
              type="number"
              value={bonusValue}
              onChange={(e) => setBonusValue(e.target.value)}
              placeholder={isBanglaMode ? "বোনাস পরিমাণ লিখুন" : "Type bonus amount"}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          )}
        </div>

        {/* Payroll exists message */}
        {selectedYear && selectedMonth && payrollExists && (
          <div className="w-11/12 max-w-7xl mb-6 p-4 bg-yellow-100 border border-yellow-400 text-yellow-800 rounded-lg text-center font-semibold text-lg">
            {isBanglaMode
              ? "এই মাসের বেতন ইতিমধ্যে তৈরি করা হয়েছে।"
              : "Payroll is already created for this month."}
          </div>
        )}

        {/* Users Tables - Department wise */}
        {isAllFiltersFilled() && !payrollExists && (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            {loading ? (
              <p className="text-center text-gray-500">Loading...</p>
            ) : users.length === 0 ? (
              <div className="bg-white shadow-md rounded-lg p-8 text-center text-gray-500">
                {isBanglaMode ? "কোনো তথ্য পাওয়া যায়নি" : "No data found"}
              </div>
            ) : (
              <>
                {/* Department-wise tables */}
                {(() => {
                  const departmentGroups = {};
                  users.forEach((user) => {
                    const deptName = user.department_name || (isBanglaMode ? "অন্যান্য" : "Others");
                    if (!departmentGroups[deptName]) departmentGroups[deptName] = [];
                    departmentGroups[deptName].push(user);
                  });
                  const deptEntries = Object.entries(departmentGroups);

                  return deptEntries.map(([deptName, deptUsers], deptIndex) => (
                    <div key={deptName} className={deptIndex > 0 ? "mt-6" : ""}>
                      <h3 className="text-lg font-bold mb-2 bg-blue-100 px-4 py-2 rounded-t-lg">
                        {deptName}
                      </h3>
                      <table className="min-w-full bg-white shadow-md rounded-b-lg overflow-hidden">
                        <thead className="bg-gray-200 text-center">
                          <tr>
                            <th className="py-2 px-4 text-left">
                              {isBanglaMode ? "ক্রমিক" : "Serial"}
                            </th>
                            <th className="py-2 px-4 text-center">
                              {isBanglaMode ? "নাম" : "Name"}
                            </th>
                            <th className="py-2 px-4 text-center">
                              {isBanglaMode ? "পদবি" : "Designation"}
                            </th>
                            <th className="py-2 px-4 text-center">
                              {isBanglaMode ? "বেতন" : "Salary"}
                            </th>
                            <th className="py-2 px-4 text-center">
                              {isBanglaMode ? "অনুপস্থিতি কর্তন" : "Absent Deduction"}
                            </th>
                            {festivalBonus === "Yes" && (
                              <th className="py-2 px-4 text-center">
                                {isBanglaMode ? "উৎসব বোনাস" : "Festival Bonus"}
                              </th>
                            )}
                            <th className="py-2 px-4 text-center">
                              {isBanglaMode ? "ফোন বিল" : "Phone Bill"}
                            </th>
                            <th className="py-2 px-4 text-center">
                              {isBanglaMode ? "ঋণ" : "Loan"}
                            </th>
                            <th className="py-2 px-4 text-center">
                              {isBanglaMode ? "আয়কর" : "Income Tax"}
                            </th>
                            <th className="py-2 px-4 text-right">
                              {isBanglaMode ? "পরিশোধের পরিমাণ" : "Payment Amount"}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {deptUsers.map((user, index) => (
                            <tr key={user.id || index} className="border-t hover:bg-gray-100">
                              <td className="py-2 px-4 text-left">
                                {isBanglaMode ? convertToBengaliNumbers(String(index + 1)) : index + 1}
                              </td>
                              <td className="py-2 px-4 text-center">
                                {user.name || "N/A"}
                              </td>
                              <td className="py-2 px-4 text-center">
                                {user.designation_name || "N/A"}
                              </td>
                              <td className="py-2 px-4 text-center">
                                {user.salary
                                  ? isBanglaMode
                                    ? convertToBengaliNumbers(Number(user.salary).toLocaleString())
                                    : Number(user.salary).toLocaleString()
                                  : isBanglaMode ? convertToBengaliNumbers("0") : 0}
                              </td>
                              <td className="py-2 px-4 text-center">
                                <input
                                  type="number"
                                  value={editableData[user.id]?.absentDeduction ?? "0"}
                                  onChange={(e) => handleEditableChange(user.id, "absentDeduction", e.target.value)}
                                  className="border border-gray-300 rounded px-2 py-1 w-24 text-center text-sm"
                                />
                              </td>
                              {festivalBonus === "Yes" && (
                                <td className="py-2 px-4 text-center">
                                  {bonusSystem === "Manual" ? (
                                    <input
                                      type="number"
                                      value={editableData[user.id]?.festivalBonus ?? "0"}
                                      onChange={(e) => handleEditableChange(user.id, "festivalBonus", e.target.value)}
                                      className="border border-gray-300 rounded px-2 py-1 w-24 text-center text-sm"
                                    />
                                  ) : (
                                    isBanglaMode
                                      ? convertToBengaliNumbers(getFestivalBonusValue(user).toLocaleString())
                                      : getFestivalBonusValue(user).toLocaleString()
                                  )}
                                </td>
                              )}
                              <td className="py-2 px-4 text-center">
                                <input
                                  type="number"
                                  value={editableData[user.id]?.phoneBill ?? "0"}
                                  onChange={(e) => handleEditableChange(user.id, "phoneBill", e.target.value)}
                                  className="border border-gray-300 rounded px-2 py-1 w-24 text-center text-sm"
                                />
                              </td>
                              <td className="py-2 px-4 text-center">
                                <input
                                  type="number"
                                  value={editableData[user.id]?.loan ?? "0"}
                                  onChange={(e) => handleEditableChange(user.id, "loan", e.target.value)}
                                  className="border border-gray-300 rounded px-2 py-1 w-24 text-center text-sm"
                                />
                              </td>
                              <td className="py-2 px-4 text-center">
                                <input
                                  type="number"
                                  value={editableData[user.id]?.tax ?? "0"}
                                  onChange={(e) => handleEditableChange(user.id, "tax", e.target.value)}
                                  className="border border-gray-300 rounded px-2 py-1 w-24 text-center text-sm"
                                />
                              </td>
                              <td className="py-2 px-4 font-semibold text-right">
                                {isBanglaMode
                                  ? convertToBengaliNumbers(getPaymentAmount(user).toLocaleString())
                                  : getPaymentAmount(user).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-gray-100 font-bold">
                          <tr className="border-t-2 border-gray-400">
                            <td className="py-2 px-4 text-center" colSpan="3">
                              {isBanglaMode ? "উপ-মোট" : "Sub Total"}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (Number(u.salary) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (Number(u.salary) || 0), 0).toLocaleString()}
                            </td>
                            {festivalBonus === "Yes" && (
                              <td className="py-2 px-4 text-center">
                                {isBanglaMode
                                  ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + getFestivalBonusValue(u), 0).toLocaleString())
                                  : deptUsers.reduce((sum, u) => sum + getFestivalBonusValue(u), 0).toLocaleString()}
                              </td>
                            )}
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.phoneBill) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.phoneBill) || 0), 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.loan) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.loan) || 0), 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.tax) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.tax) || 0), 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.absentDeduction) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.absentDeduction) || 0), 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-right">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + getPaymentAmount(u), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + getPaymentAmount(u), 0).toLocaleString()}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  ));
                })()}

                {/* Grand Total Summary Table */}
                <div className="mt-8">
                  <h3 className="text-lg font-bold mb-2 bg-green-100 px-4 py-2 rounded-t-lg">
                    {isBanglaMode ? "সর্বমোট (বিভাগ অনুযায়ী)" : "Grand Total (Department Wise)"}
                  </h3>
                  <table className="min-w-full bg-white shadow-md rounded-b-lg overflow-hidden">
                    <thead className="bg-gray-200 text-center">
                      <tr>
                        <th className="py-2 px-4 text-left">
                          {isBanglaMode ? "বিভাগ" : "Department"}
                        </th>
                        <th className="py-2 px-4 text-center">
                          {isBanglaMode ? "জনসংখ্যা" : "Employees"}
                        </th>
                        <th className="py-2 px-4 text-center">
                          {isBanglaMode ? "বেতন" : "Salary"}
                        </th>
                        <th className="py-2 px-4 text-center">
                          {isBanglaMode ? "অনুপস্থিতি কর্তন" : "Absent Deduction"}
                        </th>
                        {festivalBonus === "Yes" && (
                          <th className="py-2 px-4 text-center">
                            {isBanglaMode ? "উৎসব বোনাস" : "Festival Bonus"}
                          </th>
                        )}
                        <th className="py-2 px-4 text-center">
                          {isBanglaMode ? "ফোন বিল" : "Phone Bill"}
                        </th>
                        <th className="py-2 px-4 text-center">
                          {isBanglaMode ? "ঋণ" : "Loan"}
                        </th>
                        <th className="py-2 px-4 text-center">
                          {isBanglaMode ? "আয়কর" : "Income Tax"}
                        </th>
                        <th className="py-2 px-4 text-right">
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
                        return Object.entries(departmentGroups).map(([deptName, deptUsers]) => (
                          <tr key={deptName} className="border-t hover:bg-gray-100">
                            <td className="py-2 px-4 font-semibold text-left">{deptName}</td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode ? convertToBengaliNumbers(String(deptUsers.length)) : deptUsers.length}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (Number(u.salary) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (Number(u.salary) || 0), 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.absentDeduction) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.absentDeduction) || 0), 0).toLocaleString()}
                            </td>
                            {festivalBonus === "Yes" && (
                              <td className="py-2 px-4 text-center">
                                {isBanglaMode
                                  ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + getFestivalBonusValue(u), 0).toLocaleString())
                                  : deptUsers.reduce((sum, u) => sum + getFestivalBonusValue(u), 0).toLocaleString()}
                              </td>
                            )}
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.phoneBill) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.phoneBill) || 0), 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.loan) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.loan) || 0), 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.tax) || 0), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.tax) || 0), 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 font-semibold text-right">
                              {isBanglaMode
                                ? convertToBengaliNumbers(deptUsers.reduce((sum, u) => sum + getPaymentAmount(u), 0).toLocaleString())
                                : deptUsers.reduce((sum, u) => sum + getPaymentAmount(u), 0).toLocaleString()}
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                    <tfoot className="bg-green-50 font-bold">
                      <tr className="border-t-2 border-gray-400">
                        <td className="py-2 px-4 text-center" colSpan="2">
                          {isBanglaMode ? "সর্বমোট" : "Grand Total"}
                        </td>
                        <td className="py-2 px-4 text-center">
                          {isBanglaMode
                            ? convertToBengaliNumbers(users.reduce((sum, u) => sum + (Number(u.salary) || 0), 0).toLocaleString())
                            : users.reduce((sum, u) => sum + (Number(u.salary) || 0), 0).toLocaleString()}
                        </td>
                        <td className="py-2 px-4 text-center">
                          {isBanglaMode
                            ? convertToBengaliNumbers(users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.absentDeduction) || 0), 0).toLocaleString())
                            : users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.absentDeduction) || 0), 0).toLocaleString()}
                        </td>
                        {festivalBonus === "Yes" && (
                          <td className="py-2 px-4 text-center">
                            {isBanglaMode
                              ? convertToBengaliNumbers(users.reduce((sum, u) => sum + getFestivalBonusValue(u), 0).toLocaleString())
                              : users.reduce((sum, u) => sum + getFestivalBonusValue(u), 0).toLocaleString()}
                          </td>
                        )}
                        <td className="py-2 px-4 text-center">
                          {isBanglaMode
                            ? convertToBengaliNumbers(users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.phoneBill) || 0), 0).toLocaleString())
                            : users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.phoneBill) || 0), 0).toLocaleString()}
                        </td>
                        <td className="py-2 px-4 text-center">
                          {isBanglaMode
                            ? convertToBengaliNumbers(users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.loan) || 0), 0).toLocaleString())
                            : users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.loan) || 0), 0).toLocaleString()}
                        </td>
                        <td className="py-2 px-4 text-center">
                          {isBanglaMode
                            ? convertToBengaliNumbers(users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.tax) || 0), 0).toLocaleString())
                            : users.reduce((sum, u) => sum + (parseFloat(editableData[u.id]?.tax) || 0), 0).toLocaleString()}
                        </td>
                        <td className="py-2 px-4 text-right">
                          {isBanglaMode
                            ? convertToBengaliNumbers(users.reduce((sum, u) => sum + getPaymentAmount(u), 0).toLocaleString())
                            : users.reduce((sum, u) => sum + getPaymentAmount(u), 0).toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}

            <div className="flex justify-end mt-4 mb-6">
              <button
                onClick={handleSavePayroll}
                disabled={saveLoading}
                className="bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600 disabled:opacity-60"
              >
                {saveLoading ? (isBanglaMode ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBanglaMode ? "বেতন সংরক্ষণ করুন" : "Save Payroll")}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export const dynamic = "force-dynamic";

export default AddPayment;
