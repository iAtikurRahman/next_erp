"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import {
  FaMoneyBillWave,
  FaRegCalendarCheck,
  FaChartLine,
  FaUsers,
} from "react-icons/fa";
// Define the Card component
const Card = ({ title, icon, link, color }) => (
  <Link href={link}>
    <div
      className={`p-4 bg-gradient-to-r ${color} text-white rounded-lg shadow-lg flex flex-col items-center justify-center cursor-pointer min-h-[200px] w-full`}
    >
      <div className="text-3xl mb-4">{icon}</div>
      <div>
        <h3 className="text-lg font-bold text-center">{title}</h3>
      </div>
    </div>
  </Link>
);

const Transportation = () => {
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
      <ErpSidebar
        onBarModeChange={handleBarModeChange}
        onLanguageChange={handleLanguageChange}
      />
      <div
        className={`absolute top-[72px] ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        } right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center`}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "প্রতিবেদন ব্যবস্থাপনা" : "Report Management"}
        </h1>
        <div className="flex justify-between items-center mb-6 w-11/12 max-w-7xl">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6 mt-6 md:mt-10">
            <Card
              title={isBanglaMode ? "দৈনিক প্রতিবেদন" : "Daily Report"}
              icon={<FaMoneyBillWave />}
              link="/module/account/daily"
              color="from-orange-500 to-red-600"
            />
            <Card
              title={isBanglaMode ? "মাসিক প্রতিবেদন" : "Monthly Report"}
              icon={<FaRegCalendarCheck />}
              link="/module/account/monthly"
              color="from-green-400 to-green-500"
            />
            <Card
              title={isBanglaMode ? "বার্ষিক প্রতিবেদন" : "Yearly Report"}
              icon={<FaChartLine />}
              link="/module/account/yearly"
              color="from-yellow-400 to-yellow-500"
            />
            {/* <Card
              title={isBanglaMode ? "পরিবহন" : "Transport"}
              icon={<FaTruck />}
              link="/module/transportation/transport"
              color="from-orange-500 to-red-600"
            /> */}
            {/* <Card
              title={isBanglaMode ? "ড্রাইভার" : "Driver"}
              icon={<FaUserTie />}
              link="/module/transportation/driver"
              color="from-yellow-400 to-yellow-600"
            />
            <Card
              title={isBanglaMode ? "সাহায্যকারী" : "Helper"}
              icon={<FaUsers />}
              link="/module/transportation/helper"
              color="from-yellow-400 to-yellow-600"
            /> */}
            <Card
              title={
                isBanglaMode
                  ? "Customer Payment Report"
                  : "Customer Payment Report"
              }
              icon={<FaUsers />}
              link="/module/transportation/helper"
              color="from-yellow-400 to-yellow-600"
            />
            <Card
              title={
                isBanglaMode ? "Customer Due Report" : "Customer Due Report"
              }
              icon={<FaUsers />}
              link="/module/transportation/helper"
              color="from-yellow-400 to-yellow-600"
            />
            <Card
              title={
                isBanglaMode
                  ? "Supplier Payment Report"
                  : "Supplier Payment Report"
              }
              icon={<FaUsers />}
              link="/module/transportation/helper"
              color="from-yellow-400 to-yellow-600"
            />
            <Card
              title={
                isBanglaMode ? "Supplier Due Report" : "Supplier Due Report"
              }
              icon={<FaUsers />}
              link="/module/transportation/helper"
              color="from-yellow-400 to-yellow-600"
            />
            <Card
              title={
                isBanglaMode ? "Product Price Report" : "Product Price Report"
              }
              icon={<FaUsers />}
              link="/module/transportation/helper"
              color="from-yellow-400 to-yellow-600"
            />
            <Card
              title={
                isBanglaMode ? "Sales Return Report" : "Sales Return Report"
              }
              icon={<FaUsers />}
              link="/module/transportation/helper"
              color="from-yellow-400 to-yellow-600"
            />
          </div>
        </div>
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default Transportation;
