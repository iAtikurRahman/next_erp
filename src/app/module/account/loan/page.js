"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { Banknote, HandCoins, ReceiptText } from "lucide-react";

// Define the Card component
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

  useEffect(() => {
    // Run only in the client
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
        className={`absolute top-[72px] bottom-0 left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <div className="min-h-full px-4 pb-4 pt-0 lg:px-8 lg:pb-8">
        <h1 className="text-2xl lg:text-3xl font-bold mb-6 lg:mb-8 text-gray-800 text-center">
          {isBanglaMode ? "ঋণ ব্যবস্থাপনা" : "Loan Management"}
        </h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 lg:gap-8">
            <Card
              title={isBanglaMode ? "ঋণ তৈরি" : "Loan Create"}
              icon={<Banknote size={44} />}
              link="/module/account/loan/cc_loan"
              color="from-sky-400 to-sky-600"
            />
            <Card
              title={isBanglaMode ? "বরাদ্দ" : "Allocation"}
              icon={<HandCoins size={44} />}
              link="/module/account/loan/allocation"
              color="from-indigo-400 to-indigo-600"
            />
            <Card
              title={isBanglaMode ? "পরিশোধ" : "Repayment"}
              icon={<ReceiptText size={44} />}
              link="/module/account/loan/repayment"
              color="from-emerald-400 to-emerald-600"
            />
          </div>
        </div>
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default Account;
