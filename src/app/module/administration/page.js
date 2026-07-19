"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import {
  FaUsers,
  FaTruck,
  FaBuilding,
  FaWarehouse,
  FaIndustry,
  FaMapMarkerAlt,
  FaUserShield,
  FaClipboardCheck,
  FaIdBadge,
  FaCity,
} from "react-icons/fa";

import {
Users,
Truck,
Building,
Warehouse,
Factory,
MapPin,
ShieldCheck,
ClipboardCheck,
BadgeCheck,
Building2,
MessageSquare,
LayoutGrid,
KeyRound
} from "lucide-react";
import { usePermissionsContext } from "../../_components/PermissionsContext";


// Define the Card component with responsive design
const Card = ({ title, icon, link, color }) => (
  <Link href={link}>
    <div
      className={`p-6 bg-gradient-to-br ${color} text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center cursor-pointer transform hover:scale-105 min-h-[200px] lg:min-h-[250px]`}
    >
      <div className="text-4xl lg:text-5xl mb-4 opacity-90">{icon}</div>
      <div>
        <h3 className="text-sm lg:text-base font-bold text-center leading-tight">{title}</h3>
      </div>
    </div>
  </Link>
);

const Account = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSeeSubModule } = usePermissionsContext();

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
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl lg:text-3xl font-bold mb-8 text-gray-800">
          {isBanglaMode ? "প্রশাসন ব্যবস্থাপনা" : "Administration Management"}
        </h1>
        <div className="w-full max-w-7xl px-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 lg:gap-8">
            {canSeeSubModule("administration", "employee") && <Card
              title={isBanglaMode ? "কর্মচারী" : "Employee"}
              icon={<Users size={40} />}
              link="/module/administration/employee"
              color="from-blue-500 via-blue-600 to-blue-700 hover:from-blue-600 hover:to-blue-800"
            />}
            {canSeeSubModule("administration", "transport") && <Card
              title={isBanglaMode ? "পরিবহন" : "Transport"}
              icon={<Truck size={40} />}
              link="/module/administration/transport"
              color="from-green-500 via-green-600 to-green-700 hover:from-green-600 hover:to-green-800"
            />}
            {canSeeSubModule("administration", "office") && <Card
              title={isBanglaMode ? "অফিস" : "Office"}
              icon={<Building size={40} />}
              link="/module/administration/office"
              color="from-purple-500 via-purple-600 to-purple-700 hover:from-purple-600 hover:to-purple-800"
            />}
            {canSeeSubModule("administration", "warehouse") && <Card
              title={isBanglaMode ? "গুদাম" : "Warehouse"}
              icon={<Warehouse size={40} />}
              link="/module/administration/warehouse"
              color="from-orange-500 via-orange-600 to-orange-700 hover:from-orange-600 hover:to-orange-800"
            />}
            {canSeeSubModule("administration", "factory") && <Card
              title={isBanglaMode ? "কারখানা" : "Factory"}
              icon={<Factory size={40} />}
              link="/module/administration/factory"
              color="from-red-500 via-red-600 to-red-700 hover:from-red-600 hover:to-red-800"
            />}
            {canSeeSubModule("administration", "department") && <Card
              title={isBanglaMode ? "বিভাগ" : "Department"}
              icon={<LayoutGrid size={40} />}
              link="/module/administration/department"
              color="from-cyan-500 via-cyan-600 to-cyan-700 hover:from-cyan-600 hover:to-cyan-800"
            />}
            {canSeeSubModule("administration", "area") && <Card
              title={isBanglaMode ? "এলাকা" : "Area"}
              icon={<MapPin size={40} />}
              link="/module/administration/area"
              color="from-teal-500 via-teal-600 to-teal-700 hover:from-teal-600 hover:to-teal-800"
            />}
            {canSeeSubModule("administration", "authorization") && <Card
              title={isBanglaMode ? "অনুমোদন" : "Authorization"}
              icon={<ShieldCheck size={40} />}
              link="/module/administration/authorization"
              color="from-indigo-500 via-indigo-600 to-indigo-700 hover:from-indigo-600 hover:to-indigo-800"
            />}
            {canSeeSubModule("administration", "approval_record") && <Card
              title={
                isBanglaMode
                  ? "রেকর্ড পরিবর্তন অনুমতি"
                  : "Record Change Approval"
              }
              icon={<ClipboardCheck  size={40} />}
              link="/module/administration/approval_record"
              color="from-rose-500 via-rose-600 to-rose-700 hover:from-rose-600 hover:to-rose-800"
            />}
            {canSeeSubModule("administration", "designation") && <Card
              title={isBanglaMode ? "পদবী" : "Designation"}
              icon={<BadgeCheck size={40} />}
              link="/module/administration/designation"
              color="from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800"
            />}
            {canSeeSubModule("administration", "company_profile") && <Card
              title={isBanglaMode ? "কোম্পানি প্রোফাইল" : "Company Profile"}
              icon={<Building2 size={40} />}
              link="/module/administration/company_profile"
              color="from-slate-500 via-slate-600 to-slate-700 hover:from-slate-600 hover:to-slate-800"
            />}
            {canSeeSubModule("administration", "sms") && <Card
              title={isBanglaMode ? "এসএমএস" : "SMS"}
              icon={<MessageSquare size={40} />}
              link="/module/administration/sms"
              color="from-orange-500 via-orange-600 to-orange-700 hover:from-orange-600 hover:to-orange-800"
            />}
            {canSeeSubModule("administration", "access_role") && <Card
              title={isBanglaMode ? "অ্যাক্সেস রোল" : "Access Role"}
              icon={<KeyRound size={40} />}
              link="/module/administration/access_role"
              color="from-violet-500 via-violet-600 to-violet-700 hover:from-violet-600 hover:to-violet-800"
            />}
          </div>
        </div>
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default Account;
