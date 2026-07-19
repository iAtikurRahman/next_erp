"use client";
import React, { useEffect, useState } from "react";
import axios from "axios";

const CompanyHeader = ({ 
  accountName = "",
  title = "", 
  showBankDetails = false,
  customContent = null 
}) => {
  const DEFAULT_COMPANY_NAME = "Messrs. Shorna Auto Rice Mill";
  const DEFAULT_COMPANY_ADDRESS = "Ballavpur, Poradah, Kushtia";
  const DEFAULT_COMPANY_LOGO = "/asset/logo.jpg";

  const [companyData, setCompanyData] = useState({
    company_name: DEFAULT_COMPANY_NAME,
    address: DEFAULT_COMPANY_ADDRESS,
    logo: DEFAULT_COMPANY_LOGO,
    phones: [],
    emails: []
  });
  
  const [companyId, setCompanyId] = useState(null);
  const [token, setToken] = useState(null);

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

  const normalizeLogoUrl = (logoPath) => {
    if (!logoPath || typeof logoPath !== "string") {
      return DEFAULT_COMPANY_LOGO;
    }

    if (logoPath.startsWith("http://") || logoPath.startsWith("https://") || logoPath.startsWith("data:")) {
      return logoPath;
    }

    if (logoPath.startsWith("/")) {
      return logoPath;
    }

    return `/${logoPath}`;
  };

  // Fetch company data function
  const fetchCompanyData = async (token, requestedCompanyId = companyId) => {
    try {
      console.log("Fetching company data with companyId:", requestedCompanyId, "token:", token ? "present" : "missing");
      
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
        const { company_info, phones, emails } = response.data.data;
        
        setCompanyData({
          company_name: company_info.company_name || DEFAULT_COMPANY_NAME,
          address: company_info.address || DEFAULT_COMPANY_ADDRESS,
          logo: normalizeLogoUrl(company_info.logo),
          phones: phones || [],
          emails: emails || []
        });

        if (company_info.id) {
          const resolvedCompanyId = String(company_info.id);
          if (resolvedCompanyId !== companyId) {
            setCompanyId(resolvedCompanyId);
          }
        }
        
        console.log("Fetched company data:", { company_info, phones, emails });
        console.log("Updated companyData state:", {
          company_name: company_info.company_name || "",
          address: company_info.address || "",
          logo: company_info.logo || "",
          phones: phones || [],
          emails: emails || []
        });
      } else {
        console.warn("Company data not found, response:", response.data);
      }
    } catch (error) {
      console.error("Error fetching company data:", error);
      console.error("Error details:", error.response?.data);
      setCompanyData((prev) => ({
        ...prev,
        company_name: prev.company_name || DEFAULT_COMPANY_NAME,
        address: prev.address || DEFAULT_COMPANY_ADDRESS,
        logo: prev.logo || DEFAULT_COMPANY_LOGO,
      }));
    }
  };

  // Company id will be resolved from latest backend row.
  useEffect(() => {
    setCompanyId(null);
  }, []);

  // Fetch token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const localToken = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
        if (localToken) {
          setToken(localToken);
          return;
        }

        const res = await axios.get("/api/auth/token");
        console.log("CompanyHeader: Token fetched:", res.data?.token ? "present" : "missing");
        setToken(res.data?.token);
      } catch (err) {
        console.error("Token fetch error:", err);
      }
    };
    fetchToken();
  }, []);

  // Fetch company data when token and companyId are available
  useEffect(() => {
    const fetchData = async () => {
      if (!token) {
        return;
      }

      let requestedCompanyId = companyId;
      if (!requestedCompanyId) {
        requestedCompanyId = await resolveLatestCompanyId(token);
      }

      if (!requestedCompanyId) {
        console.warn("CompanyHeader: No company id resolved");
        return;
      }

      fetchCompanyData(token, requestedCompanyId);
    };

    fetchData();
  }, [token, companyId]);

  return (
    <div className="text-center mb-6">
      {/* Dynamic company logo */}
      <img 
        src={companyData.logo || DEFAULT_COMPANY_LOGO}
        alt="company logo" 
        className="w-16 md:w-24 mx-auto" 
        onError={(e) => {
          e.currentTarget.src = DEFAULT_COMPANY_LOGO;
        }}
      />
      
      {/* Dynamic company name */}
      <h1 className="text-xl md:text-3xl font-bold">
        {companyData.company_name || DEFAULT_COMPANY_NAME}
      </h1>
      
      {/* Dynamic company address and phone */}
      <p className="text-black">
        {companyData.address || DEFAULT_COMPANY_ADDRESS}
        {companyData.phones.length > 0 && (
          <> || মোবাইল নং {companyData.phones.map(p => p.phone_number).join(", ")}</>
        )}
      </p>
      
      {title ? (
        <div className="my-2 text-center">
          {showBankDetails && accountName && (
            <p>Bank Details of {accountName}</p>
          )}
          <p className="inline-block whitespace-nowrap border-t border-b border-gray-600 px-4 py-1 font-semibold">
            {title}
          </p>
          {customContent}
        </div>
      ) : (
        <>
          <p className="my-2">
            .......................................................................................................
          </p>
          {showBankDetails && accountName && (
            <p>Bank Details of {accountName}</p>
          )}
          {customContent}
          <p className="my-0">
            .......................................................................................................
          </p>
        </>
      )}
    </div>
  );
};

export default CompanyHeader;