"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import { FaWallet, FaCog } from "react-icons/fa";
import { Layers, Package } from "lucide-react";
import { usePermissionsContext } from "../../_components/PermissionsContext";

// Define the Card component with responsive design
const Card = ({ title, icon, link, color }) => (
  <Link href={link}>
    <div
      className={`p-6 bg-gradient-to-br ${color} text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center cursor-pointer transform hover:scale-105 min-h-[200px] lg:min-h-[250px]`}
    >
      <div className="text-4xl lg:text-5xl mb-4 opacity-90">{icon}</div>
      <div>
        <h3 className="text-base lg:text-lg font-bold text-center leading-tight">{title}</h3>
      </div>
    </div>
  </Link>
);

const Supplier = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSeeSubModule } = usePermissionsContext();

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode");
    const savedBanglaMode = localStorage.getItem("isBanglaMode");
    setIsBarMode(savedBarMode === "true");
    setIsBanglaMode(savedBanglaMode === "true");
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
        className={`absolute top-[72px] left-0 right-0 min-h-[calc(100vh-72px)] bg-gray-100 text-gray-800 transition-all duration-300 ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <div className="px-4 pb-4 pt-0 lg:px-8 lg:pb-8">
        <h1 className="text-2xl lg:text-3xl font-bold mb-8 text-gray-800 text-center">
          {isBanglaMode ? "সরবরাহ ব্যবস্থাপনা" : "Supply Management"}
        </h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 lg:gap-8">
            {canSeeSubModule("supply", "add_product_cat") && <Card
              title={isBanglaMode ? "পণ্যের ধরণ" : "Product Category"}
              icon={<Layers size={40} />}
              link="/module/supply/add_product_cat"
              color="from-orange-500 via-orange-600 to-orange-700 hover:from-orange-600 hover:to-orange-800"
            />}
            {canSeeSubModule("supply", "add_supply_product") && <Card
              title={isBanglaMode ? "সরবরাহ পণ্য" : "Supply Product"}
              icon={<Package size={40} />}
              link="/module/supply/add_supply_product"
              color="from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800"
            />}
          </div>
        </div>
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default Supplier;
