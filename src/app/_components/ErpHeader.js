"use client";

import React, { useState, useEffect, useRef, useContext } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios"; // Missing import
import { ProfileContext } from "../profile/ProfileContext";
import { getLocalStorage, setLocalStorage } from "../_utils/localStorage";
import { useSidebar } from "./SidebarContext";

const ErpHeader = ({ onLanguageChange = () => {}, hideMobileMenu = false }) => {
  const { profilePic, profileName } = useContext(ProfileContext);
  const { toggleMobile } = useSidebar();
  const router = useRouter();
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const [token, setToken] = useState(null);
  const [companyId, setCompanyId] = useState(null);
  const [loading, setLoading] = useState(false); // Added missing state
  const [feedbackMessage, setFeedbackMessage] = useState(""); // Added missing state
  const [hasLoadedCompanyData, setHasLoadedCompanyData] = useState(false); // Track if we've loaded data

  if(feedbackMessage){}

  const [companyData, setCompanyData] = useState({
    id: "",
    company_name: "",
    owner_name: "",
    established_date: "",
    address: "",
    website: "",
    logo: "",
  });

  // Initialize data from localStorage
  useEffect(() => {
    const savedBanglaMode = getLocalStorage("isBanglaMode");
    const savedProfileImage = getLocalStorage("picture");
    const savedProfileName = getLocalStorage("name");
    
    // Set language mode
    if (savedBanglaMode) {
      const mode = savedBanglaMode === "true";
      setIsBanglaMode(mode);
      onLanguageChange(mode);
    }
    
    // Set profile data
    // setProPic(savedProfileImage || ""); // Removed
    // setProName(savedProfileName || ""); // Removed

    // Company id is resolved from backend latest row, not localStorage.
    setCompanyId(null);
  }, [onLanguageChange]);

  // Toggle language mode
  const toggleLanguageMode = () => {
    const newBarMode = !isBanglaMode;
    setIsBanglaMode(newBarMode);
    setLocalStorage("isBanglaMode", newBarMode);
    onLanguageChange(newBarMode);
  };

  // Apply language class to body
  useEffect(() => {
    if (isBanglaMode) {
      document.body.classList.add("bangla");
    } else {
      document.body.classList.remove("bangla");
    }
  }, [isBanglaMode]);

  // Fetch token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data && response.data.token) {
          setToken(response.data.token);
          console.log("Token fetched successfully");
        } else {
          console.error("Token not found in response");
          setFeedbackMessage("Authentication failed");
        }
      } catch (error) {
        console.error("Error fetching token:", error);
        setFeedbackMessage("Failed to authenticate");
      }
    };

    fetchToken();
  }, []);

  const resolveLatestCompanyId = async (authToken) => {
    try {
      const latestResponse = await axios.get(
        "/api/auth/administration/company_profile",
        {
          params: { company_id: "latest" },
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );

      const latestId = latestResponse?.data?.data?.company_info?.id;
      if (!latestId) {
        return null;
      }

      const latestIdString = String(latestId);
      if (latestIdString !== companyId) {
        setCompanyId(latestIdString);
      }

      return latestIdString;
    } catch (error) {
      console.error("Failed to resolve latest company id:", error);
      return null;
    }
  };

  // Load cached company data first, then fetch if needed
  useEffect(() => {
    const loadHeaderCompanyData = async () => {
      if (!token || hasLoadedCompanyData) {
        return;
      }

      let activeCompanyId = companyId;
      if (!activeCompanyId) {
        activeCompanyId = await resolveLatestCompanyId(token);
      }

      if (!activeCompanyId) {
        setFeedbackMessage("Company not found");
        return;
      }

      // Try to load from cache first
      const cachedCompanyData = getLocalStorage(`companyData_${activeCompanyId}`);
      const cachedTimestamp = getLocalStorage(`companyData_timestamp_${activeCompanyId}`);
      const currentTime = Date.now();
      const cacheExpiry = 5 * 60 * 1000; // 5 minutes cache

      if (cachedCompanyData && cachedTimestamp && (currentTime - cachedTimestamp < cacheExpiry)) {
        // Use cached data if it's still valid
        console.log("Using cached company data");
        setCompanyData(JSON.parse(cachedCompanyData));
        setHasLoadedCompanyData(true);
      } else {
        // Fetch fresh data if cache is expired or doesn't exist
        console.log("Cache expired or doesn't exist, fetching fresh company data");
        fetchCompanyData(token, activeCompanyId);
      }
    };

    loadHeaderCompanyData();
  }, [companyId, token, hasLoadedCompanyData]);

  const fetchCompanyData = async (token, requestedCompanyId = companyId) => {
    console.log("Fetching company data for companyId:", requestedCompanyId);
    setLoading(true);
    setFeedbackMessage(""); // Clear previous messages
    
    try {
      const response = await axios.get(
        "/api/auth/administration/company_profile",
        {
          params: { company_id: requestedCompanyId },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      console.log("API Response:", response.data);

      if (response.data && response.data.success) {
        const { company_info} = response.data.data;

        const newCompanyData = {
          id: company_info.id || "",
          company_name: company_info.company_name || "",
          owner_name: company_info.owner_name || "",
          established_date: company_info.established_date || "",
          address: company_info.address || "",
          website: company_info.website || "",
          logo: company_info.logo || "",
        };

        // Set company data
        setCompanyData(newCompanyData);

        if (company_info.id) {
          const resolvedCompanyId = String(company_info.id);
          if (resolvedCompanyId !== companyId) {
            setCompanyId(resolvedCompanyId);
          }
        }

        // Cache the data
        setLocalStorage(`companyData_${requestedCompanyId}`, JSON.stringify(newCompanyData));
        setLocalStorage(`companyData_timestamp_${requestedCompanyId}`, Date.now().toString());

        console.log("Company data updated and cached successfully:", company_info);
        setFeedbackMessage("Company data loaded successfully");
        setHasLoadedCompanyData(true);
      } else {
        console.warn("Unexpected response format:", response.data);
        setFeedbackMessage("Company not found or invalid response");
      }
    } catch (error) {
      console.error("Error fetching company data:", error);
      setFeedbackMessage(`Error: ${error.response?.data?.message || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post("/api/auth/logout");
    } catch (error) {
      console.error("Logout API error:", error);
    } finally {
      localStorage.removeItem("user_id");
      localStorage.removeItem("access_role");
      localStorage.removeItem("name");
      localStorage.removeItem("picture");
      localStorage.removeItem("exp");
      localStorage.removeItem("bank_transfer_pending_actions");
      localStorage.removeItem("payment_pending_actions");
      localStorage.removeItem("sidebar_allowed_keys");
      localStorage.removeItem("dashboard_financial_chart_access");
      router.push("/");
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-gray-900 text-white py-2 px-4 md:px-8 flex justify-between items-center">
      {/* Mobile Menu Button + Title Section */}
      <div className="flex items-center gap-3">
        {!hideMobileMenu && (
        <button
          className="md:hidden p-2 rounded hover:bg-gray-700"
          onClick={toggleMobile}
          aria-label="Toggle menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        )}
        <div className="flex flex-col">
          <h1 className="text-sm md:text-lg font-bold truncate max-w-[150px] md:max-w-none">
            <Link href="/dashboard">
              {loading ? (
                "Loading..."
            ) : (
              companyData.company_name || ""
            )}
          </Link>
        </h1>
        {/* {feedbackMessage && (
          <p className="text-xs text-gray-300 mt-1">{feedbackMessage}</p>
        )} */}
      </div>
      </div>

      {/* Buttons Section */}
      <div className="flex items-center space-x-2 md:space-x-4">
        {/* Language Toggle Button */}
        <button
          className="bg-gray-800 hover:bg-gray-700 text-white px-2 py-1 md:px-4 md:py-2 rounded-md text-xs md:text-base"
          onClick={toggleLanguageMode}
        >
          {isBanglaMode ? "English" : "বাংলা"}
        </button>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="bg-gray-800 hover:bg-red-600 text-white px-2 py-1 md:px-4 md:py-2 rounded-md flex items-center gap-2 transition-colors duration-200"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h6a2 2 0 012 2v1" />
          </svg>
          <span className="hidden md:inline text-sm">{isBanglaMode ? "লগআউট" : "Logout"}</span>
        </button>
      </div>
    </header>
  );
};

export default ErpHeader;