"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import ErpHeader from "../_components/ErpHeader";
import ErpFooter from "../_components/ErpFooter";
import AiChatBot from "../_components/AiChatBot";
import { useModulePermissions, usePermissionsContext } from "../_components/PermissionsContext";
import { Bar, Pie, Line } from "react-chartjs-2";
import {
  Calculator,
  Settings,
  Users,
  Truck,
  Package,
  Receipt,
  ShoppingCart,
  Factory,
  Boxes,
  BarChart3,
  Store,
  RotateCcw,
  PackageX
} from "lucide-react";
import {
  FaWallet,
  FaBriefcase,
  FaAddressBook,
  FaBoxOpen,
  FaShoppingBasket,
  FaDollarSign,
  FaClipboardList,
  FaHandshake,
  FaTruck,
  FaUserFriends,
  FaChartBar,
} from "react-icons/fa";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  LineController,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  LineController,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

const convertToBengaliNumbers = (text) => {
  if (!text && text !== 0) return text;
  const bengaliNumbers = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
};

const Dashboard = () => {
  const router = useRouter();
  const { canSee: canSeeFinancialChart, loaded: permissionsLoaded } = useModulePermissions("dashboard", "financial_chart");
  const { hasPermissionInModule } = usePermissionsContext();
  // Cache chart permission so space is reserved on next visit — eliminates layout shift
  const [cachedChartAccess] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("dashboard_financial_chart_access") === "true";
    }
    return false;
  });
  const showChartArea = permissionsLoaded ? canSeeFinancialChart : cachedChartAccess;
  const [accessRole, setAccessRole] = useState(null);
  const [token, setToken] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [statementChartData, setStatementChartData] = useState([]);
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementRange, setStatementRange] = useState("7D");
  const [selectedStatPoint, setSelectedStatPoint] = useState(null);
  const [isBanglaMode, setIsBanglaMode] = useState(() => {
    if (typeof window !== "undefined") {
      const savedBanglaMode = localStorage.getItem("isBanglaMode");
      return savedBanglaMode === "true";
    }
    return false;
  });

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

  // Fetch dashboard data
  const fetchDashboardData = async () => {
    if (!token) return;

    try {
      setLoading(true);
      const response = await axios.get("/api/auth/report/dashboard", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && response.data.success) {
        setDashboardData(response.data);
      }
    } catch (error) {
      setFeedbackMessage(`Failed to fetch dashboard data: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchStatementData = async (range) => {
    if (!token) return;
    setStatementLoading(true);
    setSelectedStatPoint(null);
    const today = new Date();
    const endDate = today.toISOString().split("T")[0];
    let startDate = endDate;
    if (range !== "Today") {
      const days = range === "7D" ? 7 : range === "3M" ? 90 : 30;
      const startD = new Date(today);
      startD.setDate(today.getDate() - days);
      startDate = startD.toISOString().split("T")[0];
    }
    try {
      const res = await axios.get("/api/auth/report/statement", {
        params: { startDate, endDate, queryOpiton: "date", fetchAll: "true" },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) {
        const parsed = res.data.data || [];
        setStatementChartData([...parsed].reverse());
      }
    } catch (e) {}
    finally { setStatementLoading(false); }
  };

  // Fetch dashboard data when token is available
  useEffect(() => {
    if (token) {
      fetchDashboardData();
      fetchStatementData("7D");
    }
  }, [token]);

  // Persist chart permission to localStorage so next visit has no layout shift
  useEffect(() => {
    if (permissionsLoaded) {
      localStorage.setItem("dashboard_financial_chart_access", canSeeFinancialChart ? "true" : "false");
    }
  }, [permissionsLoaded, canSeeFinancialChart]);

  // Save selected stat point date to localStorage so back-navigation restores it
  useEffect(() => {
    if (selectedStatPoint) {
      localStorage.setItem("dashboard_selected_stat_date", String(selectedStatPoint.date).split("T")[0]);
    }
    // Do NOT remove here — only remove on explicit close button click
  }, [selectedStatPoint]);

  // Restore selected stat point after chart data loads
  useEffect(() => {
    if (statementChartData.length > 0) {
      const savedDate = localStorage.getItem("dashboard_selected_stat_date");
      if (savedDate) {
        const found = statementChartData.find((d) => String(d.date).split("T")[0] === savedDate);
        if (found) setSelectedStatPoint(found);
      }
    }
  }, [statementChartData]);

  useEffect(() => {
    const role = localStorage.getItem("access_role");
    setAccessRole(role);

    if (
      role &&
      ![
        "Super Admin",
        "Admin",
        "Desk User",
        "Data Entry Operator",
        "Manager",
        "Accountant",
        "Executive",
        "Marketing Manager",
      ].includes(role)
    ) {
      alert("Your email/password is wrong, try again.");
      router.push("/");
    }
  }, [router]);

  const getDynamicLabels = () => {
    const daysOfWeek = isBanglaMode
      ? [
          "রবিবার",
          "সোমবার",
          "মঙ্গলবার",
          "বুধবার",
          "বৃহস্পতিবার",
          "শুক্রবার",
          "শনিবার",
        ]
      : [
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ];
    const todayIndex = new Date().getDay();
    const orderedDays = [
      ...daysOfWeek.slice(todayIndex + 1),
      ...daysOfWeek.slice(0, todayIndex),
    ];
    return isBanglaMode
      ? ["আজ", "গতকাল", ...orderedDays.slice(0, 5)]
      : ["Today", "Yesterday", ...orderedDays.slice(0, 5)];
  };

  // Chart click handler
  const handleChartClick = () => {
    router.push("/module/report/statement");
  };

  // Use API data for charts if available, otherwise use default data
  const getBarData = () => {
    const labels = getDynamicLabels();
    const incomeData = dashboardData?.data1 || [0, 0, 0, 0, 0, 0, 0];
    const costData = dashboardData?.data2 || [0, 0, 0, 0, 0, 0, 0];

    return {
      labels: labels,
      datasets: [
        {
          label: isBanglaMode ? "দৈনিক আয়" : "Income Daily",
          data: incomeData,
          backgroundColor: "#60A5FA",
          borderRadius: 5,
        },
        {
          label: isBanglaMode ? "দৈনিক খরচ" : "Cost Daily",
          data: costData,
          backgroundColor: "#EF4444",
          borderRadius: 5,
        },
      ],
    };
  };

  const getPieData = () => {
    const apiData = dashboardData?.data3 || [0, 0, 0, 0];

    return {
      labels: isBanglaMode
        ? ["আয়", "খরচ", "অন্যান্য খরচ", "লাভ"]
        : ["Income", "Cost", "Other Cost", "Profit"],
      datasets: [
        {
          data: apiData,
          backgroundColor: ["#3B82F6", "#EF4444", "#F97316", "#10B981"],
        },
      ],
    };
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: "top",
      },
    },
    onClick: handleChartClick,
  };

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: "bottom",
        labels: {
          boxWidth: 20,
          padding: 20,
        },
      },
    },
    onClick: handleChartClick,
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  if (!accessRole) {
    return null; // Prevent rendering until accessRole is loaded
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <ErpHeader onLanguageChange={handleLanguageChange} hideMobileMenu={true} />
      <div className="max-w-7xl mx-auto px-4 py-6">
        {feedbackMessage && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {feedbackMessage}
          </div>
        )}

        {/* ── Statement Financial Chart ── */}
        {showChartArea && (
          <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-5 mt-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-5 gap-3">
              <div>
                <h2 className="text-gray-800 text-lg font-bold tracking-wide">
                  {isBanglaMode ? "আর্থিক বিবরণী চার্ট" : "Financial Statement Chart"}
                </h2>
              </div>
              <div className="flex gap-2">
                {[
                  { key: "Today", label: "Today" },
                  { key: "7D", label: "7 Day" },
                  { key: "30D", label: "30 Day" },
                  { key: "3M", label: "3 Month" },
                ].map((r) => (
                  <button
                    key={r.key}
                    onClick={() => { setStatementRange(r.key); fetchStatementData(r.key); }}
                    className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                      statementRange === r.key
                        ? "bg-blue-500 text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
                <button
                  onClick={() => router.push("/module/report/statement")}
                  className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-gray-100 text-gray-600 hover:bg-blue-600 hover:text-white transition-all duration-200"
                  title={isBanglaMode ? "সম্পূর্ণ রিপোর্ট" : "Full Report"}
                >
                  ↗
                </button>
              </div>
            </div>

            {statementLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                  <div className="text-gray-400 text-sm">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</div>
                </div>
              </div>
            ) : statementChartData.length === 0 ? (
              <div className="flex items-center justify-center h-64">
                <div className="text-gray-400 text-sm">{isBanglaMode ? "কোনো তথ্য নেই" : "No data available for selected range"}</div>
              </div>
            ) : (
              <>
                <div className="h-72 cursor-pointer">
                  <Bar
                    data={{
                      labels: statementChartData.map((d) => {
                        const dt = new Date(String(d.date).split("T")[0]);
                        const engMonths = ["January","February","March","April","May","June","July","August","September","October","November","December"];
                        const banglaMonths = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
                        const day = isBanglaMode ? convertToBengaliNumbers(dt.getDate()) : dt.getDate();
                        const month = isBanglaMode ? banglaMonths[dt.getMonth()] : engMonths[dt.getMonth()];
                        const year = isBanglaMode ? convertToBengaliNumbers(dt.getFullYear()) : dt.getFullYear();
                        return `${day} ${month} ${year}`;
                      }),
                      datasets: [
                        {
                          label: isBanglaMode ? "বিক্রয়" : "Sell",
                          data: statementChartData.map((d) => Number(d.details?.[0]?.sell || 0)),
                          backgroundColor: "rgba(52,211,153,0.75)",
                          borderColor: "#34D399",
                          borderWidth: 1,
                          borderRadius: 4,
                          order: 2,
                        },
                        {
                          label: isBanglaMode ? "সরবরাহ" : "Supply",
                          data: statementChartData.map((d) => Number(d.details?.[0]?.supply || 0)),
                          backgroundColor: "rgba(167,139,250,0.75)",
                          borderColor: "#A78BFA",
                          borderWidth: 1,
                          borderRadius: 4,
                          order: 2,
                        },
                        {
                          label: isBanglaMode ? "মোট আয়" : "Total Income",
                          data: statementChartData.map((d) => Number(d.total_income || 0)),
                          backgroundColor: "rgba(96,165,250,0.75)",
                          borderColor: "#60A5FA",
                          borderWidth: 1,
                          borderRadius: 4,
                          order: 2,
                        },
                        {
                          label: isBanglaMode ? "মোট খরচ" : "Total Cost",
                          data: statementChartData.map((d) => Number(d.total_cost || 0) + Number(d.details?.[0]?.sell_return || 0)),
                          backgroundColor: "rgba(248,113,113,0.75)",
                          borderColor: "#F87171",
                          borderWidth: 1,
                          borderRadius: 4,
                          order: 2,
                        },
                        {
                          type: "line",
                          label: isBanglaMode ? "লাভ/ক্ষতি" : "Profit/Loss",
                          data: statementChartData.map((d) => Number(d.total_income || 0) - (Number(d.total_cost || 0) + Number(d.details?.[0]?.sell_return || 0))),
                          borderColor: "#FBBF24",
                          backgroundColor: "rgba(251,191,36,0.1)",
                          borderWidth: 2.5,
                          pointRadius: 4,
                          pointHoverRadius: 7,
                          pointBackgroundColor: "#FBBF24",
                          pointBorderColor: "#FFFFFF",
                          pointBorderWidth: 2,
                          tension: 0.4,
                          fill: false,
                          order: 1,
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      animation: { duration: 600, easing: "easeInOutQuart" },
                      plugins: {
                        legend: {
                          display: true,
                          position: "top",
                          labels: {
                            color: "#111827",
                            boxWidth: 14,
                            padding: 16,
                            font: { size: 12, weight: "bold" },
                          },
                        },
                        tooltip: {
                          backgroundColor: "rgba(255,255,255,0.97)",
                          titleColor: "#111827",
                          bodyColor: "#111827",
                          borderColor: "#E5E7EB",
                          borderWidth: 1,
                          padding: 12,
                          callbacks: {
                            label: (ctx) => {
                              const val = Number(ctx.raw).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
                              return ` ${ctx.dataset.label}: ${isBanglaMode ? convertToBengaliNumbers(val) : val}`;
                            },
                          },
                        },
                      },
                      scales: {
                        x: {
                          ticks: { color: "#111827", maxRotation: 45, font: { size: 11, weight: "600" } },
                          grid: { color: "rgba(229,231,235,0.8)" },
                        },
                        y: {
                          ticks: {
                            color: "#111827",
                            font: { size: 11, weight: "600" },
                            callback: (v) => {
                              if (isBanglaMode) {
                                if (v >= 1000000) return convertToBengaliNumbers((v / 1000000).toFixed(1)) + "M";
                                if (v >= 1000) return convertToBengaliNumbers((v / 1000).toFixed(0)) + "K";
                                return convertToBengaliNumbers(v);
                              }
                              if (v >= 1000000) return (v / 1000000).toFixed(1) + "M";
                              if (v >= 1000) return (v / 1000).toFixed(0) + "K";
                              return v;
                            },
                          },
                          grid: { color: "rgba(229,231,235,0.8)" },
                        },
                      },
                      onClick: (event, elements) => {
                        if (elements.length > 0) {
                          const idx = elements[0].index;
                          setSelectedStatPoint(statementChartData[idx]);
                        }
                      },
                    }}
                  />
                </div>

                {/* Detail Panel on click */}
                {selectedStatPoint && (
                  <div className="mt-5 bg-gradient-to-br from-blue-50 via-white to-indigo-50 rounded-2xl p-5 border border-blue-100 shadow-lg">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-gray-700 font-bold text-sm flex items-center gap-2">
                        <span className="text-blue-600 font-bold">{isBanglaMode ? "বিস্তারিত:" : "Details:"}</span>
                        <span className="text-blue-600 font-semibold">{(() => { const d = new Date(String(selectedStatPoint.date).split("T")[0]); const engMonths = ["January","February","March","April","May","June","July","August","September","October","November","December"]; const banglaMonths = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"]; const day = isBanglaMode ? convertToBengaliNumbers(d.getDate()) : d.getDate(); const month = isBanglaMode ? banglaMonths[d.getMonth()] : engMonths[d.getMonth()]; const year = isBanglaMode ? convertToBengaliNumbers(d.getFullYear()) : d.getFullYear(); return `${day} ${month} ${year}`; })()}</span>
                      </h3>
                      <button
                        onClick={() => { setSelectedStatPoint(null); localStorage.removeItem("dashboard_selected_stat_date"); }}
                        className="text-gray-400 hover:text-gray-700 w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 transition-all text-lg leading-none border border-gray-300"
                      >
                        ×
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 mb-4">
                      {[
                        { label: isBanglaMode ? "বিক্রয়" : "Sell", value: selectedStatPoint.details?.[0]?.sell, color: "text-white", bg: "bg-gradient-to-br from-emerald-400 to-emerald-600", border: "border-emerald-300", link: "/module/sale" },
                        { label: isBanglaMode ? "বিক্রয় ফেরত" : "Sale Return", value: selectedStatPoint.details?.[0]?.sell_return, color: "text-white", bg: "bg-gradient-to-br from-red-400 to-red-600", border: "border-red-300", link: "/module/sale_return" },
                        { label: isBanglaMode ? "সরবরাহ" : "Supply", value: selectedStatPoint.details?.[0]?.supply, color: "text-white", bg: "bg-gradient-to-br from-violet-400 to-violet-600", border: "border-violet-300", link: "/module/supply/add_supply_product" },
                        { label: isBanglaMode ? "প্রাপ্তি" : "Receive", value: selectedStatPoint.details?.[0]?.amount_receive, color: "text-white", bg: "bg-gradient-to-br from-blue-400 to-blue-600", border: "border-blue-300", link: "/module/account/payment" },
                        { label: isBanglaMode ? "পরিশোধ" : "Payment", value: selectedStatPoint.details?.[0]?.amount_payment, color: "text-white", bg: "bg-gradient-to-br from-orange-400 to-orange-600", border: "border-orange-300", link: "/module/account/payment" },
                        { label: isBanglaMode ? "অন্যান্য খরচ" : "Expenditure", value: selectedStatPoint.details?.[0]?.other_expenditure, color: "text-white", bg: "bg-gradient-to-br from-red-500 to-red-700", border: "border-red-400", link: "/module/expenditure" },
                        { label: isBanglaMode ? "অন্যান্য আয়" : "Other Income", value: selectedStatPoint.details?.[0]?.other_income, color: "text-white", bg: "bg-gradient-to-br from-blue-400 to-blue-500", border: "border-blue-300", link: "/module/account/other_income" },
                        { label: isBanglaMode ? "উত্তোলন" : "Withdrawal", value: selectedStatPoint.details?.[0]?.withdrawal, color: "text-white", bg: "bg-gradient-to-br from-amber-400 to-amber-600", border: "border-amber-300", link: "/module/account/withdraw" },
                        { label: isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income", value: selectedStatPoint.details?.[0]?.hatchery_income, color: "text-white", bg: "bg-gradient-to-br from-emerald-500 to-emerald-700", border: "border-emerald-400", link: "/module/account/hatchery/income" },
                        { label: isBanglaMode ? "হ্যাচারি খরচ" : "Hatchery Expenditure", value: selectedStatPoint.details?.[0]?.hatchery_expenditure, color: "text-white", bg: "bg-gradient-to-br from-red-400 to-red-600", border: "border-red-300", link: "/module/account/hatchery/expenditure" },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className={`rounded-xl p-3 text-center border ${item.bg} ${item.border} cursor-pointer hover:scale-105 hover:shadow-md transition-all duration-150`}
                          onClick={() => router.push(item.link)}
                          title={item.link}
                        >
                          <div className="text-white text-xs mb-1 leading-tight font-bold">{item.label}</div>
                          <div className={`${item.color} font-extrabold text-xs`}>
                            {isBanglaMode ? convertToBengaliNumbers(Number(item.value || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })) : Number(item.value || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-gradient-to-br from-blue-500 to-blue-700 rounded-xl p-3 text-center border border-blue-400 shadow-sm">
                        <div className="text-blue-100 text-xs mb-1 font-bold">{isBanglaMode ? "মোট আয়" : "Total Income"}</div>
                        <div className="text-white font-bold text-sm">{isBanglaMode ? convertToBengaliNumbers(Number(selectedStatPoint.total_income || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })) : Number(selectedStatPoint.total_income || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>
                      </div>
                      <div className="bg-gradient-to-br from-red-500 to-red-700 rounded-xl p-3 text-center border border-red-400 shadow-sm">
                        <div className="text-red-100 text-xs mb-1 font-bold">{isBanglaMode ? "মোট খরচ" : "Total Cost"}</div>
                        <div className="text-white font-bold text-sm">{isBanglaMode ? convertToBengaliNumbers((Number(selectedStatPoint.total_cost || 0) + Number(selectedStatPoint.details?.[0]?.sell_return || 0)).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })) : (Number(selectedStatPoint.total_cost || 0) + Number(selectedStatPoint.details?.[0]?.sell_return || 0)).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>
                      </div>
                      <div className={`rounded-xl p-3 text-center border shadow-sm ${(Number(selectedStatPoint.total_income || 0) - (Number(selectedStatPoint.total_cost || 0) + Number(selectedStatPoint.details?.[0]?.sell_return || 0))) >= 0 ? "bg-gradient-to-br from-emerald-500 to-emerald-700 border-emerald-400" : "bg-gradient-to-br from-red-500 to-red-700 border-red-400"}`}>
                        <div className="text-slate-100 text-xs mb-1 font-bold">{isBanglaMode ? "লাভ/ক্ষতি" : "Profit / Loss"}</div>
                        <div className="text-white font-bold text-sm">
                          {isBanglaMode ? convertToBengaliNumbers(Number((selectedStatPoint.total_income || 0) - (Number(selectedStatPoint.total_cost || 0) + Number(selectedStatPoint.details?.[0]?.sell_return || 0))).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })) : Number((selectedStatPoint.total_income || 0) - (Number(selectedStatPoint.total_cost || 0) + Number(selectedStatPoint.details?.[0]?.sell_return || 0))).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 mt-6 md:mt-10">
          {hasPermissionInModule("account") && <Card
            title={isBanglaMode ? "হিসাব" : "Account"}
           // icon={<FaWallet />}
            icon={<Calculator size={40} />}
            link="/module/account"
            color="from-orange-500 to-red-600"
          />}
          {hasPermissionInModule("administration") && <Card
            title={isBanglaMode ? "প্রশাসনিক সেটিং" : "Administration"}
            // icon={<FaBriefcase />}
            icon={<Settings size={40} />}
            link="/module/administration"
            color="from-yellow-400 to-yellow-600"
          />}
          {hasPermissionInModule("customer") && <Card
            title={isBanglaMode ? "গ্রাহক" : "Customer"}
            // icon={<FaAddressBook />}
            icon={<Users size={40} />}
            link="/module/customer"
            color="from-blue-500 to-blue-600"
          />}
          {hasPermissionInModule("supplier") && <Card
            title={isBanglaMode ? "সরবরাহকারী" : "Supplier"}
            icon={<Store size={40}/>}
          
            link="/module/supplier"
            color="from-blue-500 to-orange-600"
          />}
          {hasPermissionInModule("product") && <Card
            title={isBanglaMode ? "পণ্য" : "Product"}
            // icon={<FaBoxOpen />}
            icon={<Package size={40} />}
            link="/module/product"
            color="from-purple-500 to-indigo-600"
          />}
          {hasPermissionInModule("expenditure") && <Card
            title={isBanglaMode ? "খরচ" : "Expenditure"}
            // icon={<FaShoppingBasket />}
             icon={<Receipt size={40} />}
            link="/module/expenditure"
            color="from-green-500 to-teal-600"
          />}
          {hasPermissionInModule("sale") && <Card
            title={isBanglaMode ? "বিক্রয়" : "Sale"}
            // icon={<FaDollarSign />}
            icon={<ShoppingCart size={40} />}
            link="/module/sale"
            color="from-pink-500 to-rose-600"
          />}
          {hasPermissionInModule("sale_return") && <Card
            title={isBanglaMode ? "বিক্রয় ফেরত" : "Sale Return"}
            icon={<RotateCcw size={40} />}
            link="/module/sale_return"
            color="from-red-400 to-pink-600"
          />}
          {hasPermissionInModule("manufacture") && <Card
            title={isBanglaMode ? "উৎপাদন" : "Manufacture"}
            // icon={<FaClipboardList />}
            icon={<Factory size={40} />}
            link="/module/manufacture"
            color="from-gray-500 to-gray-600"
          />}
          {hasPermissionInModule("damage_product") && <Card
            title={isBanglaMode ? "ইনভেন্টরি লস" : "Inventory Loss"}
            icon={<PackageX size={40} />}
            link="/module/inventory_loss"
            color="from-red-600 to-orange-700"
          />}
          {hasPermissionInModule("stock") && <Card
            title={isBanglaMode ? "স্টক" : "Stock"}
            // icon={<FaChartBar />}
            icon={<Boxes size={40} />}
            link="/module/stock"
            color="from-lime-400 to-gray-600"
          />}
          {hasPermissionInModule("supply") && <Card
            title={isBanglaMode ? "সরবরাহ" : "Supply"}
            // icon={<FaHandshake />}
             icon={<Truck size={40} />}
            link="/module/supply"
            color="from-cyan-500 to-indigo-600"
          />}
          {hasPermissionInModule("report") && <Card
            title={isBanglaMode ? "রিপোর্ট" : "Report"}
            // icon={<FaTruck />}
             icon={<BarChart3 size={40} />}
            link="/module/report"
            color="from-teal-500 to-cyan-600"
          />}
        </div>
      </div>
      <ErpFooter />
      <AiChatBot dashboardData={dashboardData} />
    </div>
  );
};

const Card = ({ title, icon, link, color }) => (
  <Link
    href={link}
    className={`p-4 md:p-6 rounded-lg shadow-lg text-white bg-gradient-to-r ${color} flex flex-col justify-center items-center`}
  >
    <div className="text-3xl md:text-4xl mb-2 md:mb-4">{icon}</div>
    <h3 className="text-sm md:text-xl font-semibold text-center">{title}</h3>
  </Link>
);

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default Dashboard;
