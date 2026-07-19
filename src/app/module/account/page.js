"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import { Banknote, BanknoteIcon, Coins,Landmark,Wallet ,
  ArrowLeftRight,MessageCircle, CreditCard,
   HandCoins, Users, TrendingUp     } from "lucide-react";
import { usePermissionsContext } from "../../_components/PermissionsContext";
import {
  FaUniversity,
  FaExchangeAlt,
  FaBalanceScale,
  FaSms,
  FaCreditCard,
  FaPlusCircle,
  FaHandHoldingUsd,
  FaMinusCircle,
  FaFish, Fish
} from "react-icons/fa";

// Define the Card component with responsive design
const Card = ({ title, icon, link, color }) => (
  <Link href={link}>
    <div
      className={`p-6 bg-gradient-to-br ${color} text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center cursor-pointer transform hover:scale-105 min-h-[200px] lg:min-h-[250px]`}
    >
      <div className="text-4xl lg:text-5xl mb-4 opacity-90">{icon}</div>
      <h3 className="text-sm lg:text-base font-bold text-center leading-tight">{title}</h3>
    </div>
  </Link>
);

const Account = () => {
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

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <div className="px-4 pb-4 pt-0 lg:px-8 lg:pb-8 lg:pt-0">
          <h1 className="text-2xl lg:text-3xl font-bold mb-6 lg:mb-8 text-gray-800 text-center">
            {isBanglaMode ? "হিসাব ব্যবস্থাপনা" : "Account Management"}
          </h1>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 lg:gap-8">
            {canSeeSubModule("account", "bank") && <Card
              title={isBanglaMode ? "ব্যাংক" : "Bank"}
              icon={<Landmark size={40} />}
              link="/module/account/bank"
              color="from-blue-500 to-blue-700"
            />}
            {canSeeSubModule("account", "bank_transfer") && <Card
              title={isBanglaMode ? "ব্যাংক স্থানান্তর" : "Bank Transfer"}
              icon={<ArrowLeftRight size={40} />}
              link="/module/account/bank_transfer"
              color="from-green-500 to-green-700"
            />}
            {canSeeSubModule("account", "bank_balance") && <Card
              title={isBanglaMode ? "ব্যাংক ব্যালেন্স" : "Bank Balance"}
              icon={<Wallet size={40} />}
              link="/module/account/bank_balance"
              color="from-purple-500 to-purple-700"
            />}
            {canSeeSubModule("account", "payment") && <Card
              title={isBanglaMode ? "লেনদেন" : "Payment"}
              icon={<CreditCard size={40} />}
              link="/module/account/payment"
              color="from-indigo-500 to-indigo-700"
            />}
            {canSeeSubModule("account", "other_income") && <Card
              title={isBanglaMode ? "বিবিধ আয়" : "Other Income"}
              icon={<HandCoins size={40} />}
              link="/module/account/other_income"
              color="from-teal-500 to-teal-700"
            />}
            {canSeeSubModule("account", "loan") && <Card
              title={isBanglaMode ? "ঋণ" : "Loan"}
              icon={<FaHandHoldingUsd />}
              link="/module/account/loan"
              color="from-emerald-500 to-emerald-700"
            />}
            {canSeeSubModule("account", "hatchery") && <Card
              title={isBanglaMode ? "হ্যাচারি" : "Hatchery"}
              icon={<FaFish />}
              link="/module/account/hatchery"
              color="from-pink-500 to-pink-700"
            />}
            {canSeeSubModule("account", "withdraw") && <Card
              title={isBanglaMode ? "নগদ উত্তোলন" : "Withdrawal"}
              icon={<BanknoteIcon size={40}/>}
              link="/module/account/withdraw"
              color="from-red-500 to-red-700"
            />}
            {canSeeSubModule("account", "payroll") && <Card
              title={isBanglaMode ? "বেতন" : "Payroll"}
              icon={<Users size={40} />}
              link="/module/account/payroll"
              color="from-orange-500 to-orange-700"
            />}
            {canSeeSubModule("account", "investment") && <Card
              title={isBanglaMode ? "বিনিয়োগ" : "Investment"}
              icon={<TrendingUp size={40} />}
              link="/module/account/investment"
              color="from-cyan-500 to-cyan-700"
            />}
          </div>
        </div>
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default Account;
