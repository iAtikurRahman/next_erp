"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import {
  FaFileAlt,
  FaMoneyBillWave,
  FaShoppingCart,
  FaCreditCard,
  FaWallet,
  FaWarehouse,
  FaCoins,
  FaClipboardList,
  FaTruckLoading,
  FaFileInvoiceDollar
} from "react-icons/fa";
import { usePermissionsContext } from "../../_components/PermissionsContext";
import {
  Users,
  CreditCard,
  BarChart2,
  DollarSign,
  TrendingDown,
  Feather,
  PlusCircle,
  FileText,
  Truck,
  AlertCircle,
} from "lucide-react";

// Define the Card component with responsive design
const Card = ({ title, banglaTitle, icon, link, color, isBanglaMode }) => (
  <Link href={link}>
    <div
      className={`p-6 bg-gradient-to-br ${color} text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center cursor-pointer transform hover:scale-105 min-h-[200px] lg:min-h-[250px]`}
    >
      <div className="text-4xl lg:text-5xl mb-4 opacity-90">{icon}</div>
      <h3 className="text-sm lg:text-base font-bold text-center leading-tight">
        {isBanglaMode ? banglaTitle : title}
      </h3>
    </div>
  </Link>
);

const AllReports = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSeeSubModule } = usePermissionsContext();

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  // Define cards data dynamically
  const cardData = [
  {
    title: "Customer Report",
    banglaTitle: "গ্রাহক রিপোর্ট",
    subModuleKey: "customer_report",
    icon: <Users size={40} />,
    link: "/module/report/customer_report",
    color: "from-indigo-500 to-indigo-700",  // Changed color
  },
  {
    title: "Customer Due Report",
    banglaTitle: "গ্রাহক বকেয়া রিপোর্ট",
    subModuleKey: "customer_due_report",
    icon: <CreditCard size={40} />,
    link: "/module/report/customer_due_report",
    color: "from-pink-500 to-red-500",  // Changed color
  },
  {
    title: "Sale Report",
    banglaTitle: "বিক্রয় রিপোর্ট",
    subModuleKey: "sale_report",
    icon: <BarChart2 size={40} />,
    link: "/module/report/sale_report",
    color: "from-green-500 to-emerald-700",  // Changed color
  },
  {
    title: "Sale Return Report",
    banglaTitle: "বিক্রয় রিটার্ন রিপোর্ট",
    subModuleKey: "sale_return_report",
    icon: <FileText size={40} />,
    link: "/module/report/sale_return_report",
    color: "from-rose-500 to-rose-700",
  },
  {
    title: "Payment Report",
    banglaTitle: "পেমেন্ট রিপোর্ট",
    subModuleKey: "payment_report",
    icon: <DollarSign size={40} />,
    link: "/module/report/payment_report",
    color: "from-blue-500 to-sky-700",  // Changed color
  },
  {
    title: "Expenditure Report",
    banglaTitle: "ব্যয় রিপোর্ট",
    subModuleKey: "expenditure_report",
    icon: <TrendingDown size={40} />,
    link: "/module/report/expendeture_report",
    color: "from-orange-500 to-amber-600",  // Changed color
  },
  {
    title: "Other Income Report",
    banglaTitle: "অন্যান্য আয় রিপোর্ট",
    subModuleKey: "other_income_report",
    icon: <PlusCircle size={40} />,
    link: "/module/report/other_income_report",
    color: "from-purple-500 to-fuchsia-700",  // Changed color
  },
  {
    title: "Statement Report",
    banglaTitle: "বিবৃতি রিপোর্ট",
    subModuleKey: "statement",
    icon: <FileText size={40} />,
    link: "/module/report/statement",
    color: "from-gray-500 to-gray-700",  // Changed color
  },
  {
    title: "Supply Report",
    banglaTitle: "সরবরাহ রিপোর্ট",
    subModuleKey: "supply_report",
    icon: <FaTruckLoading size={40} />,
    link: "/module/report/supply_report",
    color: "from-cyan-500 to-blue-700",
  },
  //add supply report
  {
  title: "Supplier Report",
  banglaTitle: "সরবরাহকারী রিপোর্ট",
  subModuleKey: "supplier_report",
  icon: <Truck size={40} />,
  link: "/module/report/supplier_report",
  color: "from-lime-500 to-lime-700", // Unique green-yellow gradient
},
// add supply due report
  {
    title: "Supplier Due Report",
    banglaTitle: "সরবরাহ বকেয়া রিপোর্ট",
    subModuleKey: "supplier_due_report",
    icon: <AlertCircle size={40} />,
    link: "/module/report/supplier_due_report",
    color: "from-yellow-500 to-yellow-700", // Unique yellow gradient
  },
  {
    title: "Hatchery Report",
    banglaTitle: "হ্যাচারি রিপোর্ট",
    subModuleKey: "hatchery_report",
    icon: <Feather size={40} />,
    link: "/module/report/hatchery_report",
    color: "from-teal-500 to-cyan-700",  // Changed color
  },
  {
    title: "Sale Register",
    banglaTitle: "বিক্রয় রেজিস্টার",
    subModuleKey: "sale_register",
    icon: <FaClipboardList size={40} />,
    link: "/module/report/sale_register",
    color: "from-rose-500 to-red-700",
  },
  {
    title: "Supply & Expense Register",
    banglaTitle: "ক্রয় ও খরচের রেজিস্টার",
    subModuleKey: "supply_expense_register",
    icon: <FaFileInvoiceDollar size={40} />,
    link: "/module/report/supply_expense_register",
    color: "from-amber-500 to-orange-700",
  },
  {
    title: "Loan Report",
    banglaTitle: "লোন রিপোর্ট",
    subModuleKey: "loan_report",
    icon: <FaMoneyBillWave size={40} />,
    link: "/module/report/loan_report",
    color: "from-green-500 to-teal-700",
  },
];

  const visibleCards = cardData.filter(card => canSeeSubModule("report", card.subModuleKey));

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar
        onBarModeChange={handleBarModeChange}
        onLanguageChange={handleLanguageChange}
      />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <div className="px-4 pb-4 pt-0 lg:px-8 lg:pb-8 lg:pt-0">
          <h1 className="text-2xl lg:text-3xl font-bold mb-6 lg:mb-8 text-gray-800 text-center">
            {isBanglaMode ? "প্রতিবেদন ব্যবস্থাপনা" : "Report Management"}
          </h1>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 lg:gap-8">
            {visibleCards.map((card, index) => (
              <Card
                key={index}
                title={card.title}
                banglaTitle={card.banglaTitle}
                icon={card.icon}
                link={card.link}
                color={card.color}
                isBanglaMode={isBanglaMode}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default AllReports;
