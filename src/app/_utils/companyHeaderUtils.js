import axios from "axios";
import { getLocalStorage } from "./localStorage";

/**
 * Convert English numbers to Bengali numbers
 * @param {string} text - Text containing English numbers
 * @returns {string} - Text with Bengali numbers
 */
const convertToBengaliNumbers = (text) => {
  const englishToBengali = {
    0: "০",
    1: "১",
    2: "২",
    3: "৩",
    4: "৪",
    5: "৫",
    6: "৬",
    7: "৭",
    8: "৮",
    9: "৯",
  };
  return text.replace(/[0-9]/g, (digit) => englishToBengali[digit] || digit);
};

/**
 * Common utility function to create printable company header HTML for PDF reports
 * @param {string} reportTitle - The title of the report to display
 * @returns {Promise<string>} - HTML string for company header
 */
export const createPrintableCompanyHeader = async (reportTitle) => {
  try {
    // Get language preference - check isBanglaMode instead of language
    const isBanglaMode = getLocalStorage("isBanglaMode") === "true";
    const language = isBanglaMode ? "bn" : "en";

    // Translation object
    const translations = {
      en: {
        mobileNo: "Mobile No",
        companyName: "Company Name",
        companyAddress: "Company Address and Contact Info",
      },
      bn: {
        mobileNo: "মোবাইল নং",
        companyName: "কোম্পানির নাম",
        companyAddress: "কোম্পানির ঠিকানা এবং যোগাযোগের তথ্য",
      },
    };

    const t = translations[language] || translations.en;
    const token =
      localStorage.getItem("auth_token") ||
      (await axios.get("/api/auth/token")).data?.token;

    if (!token) {
      console.warn("Missing token for header generation");
      return `
        <div style="text-align: center; margin-bottom: 5px;">
          <img src="/asset/logo.jpg" alt="Company Logo" 
               style="width: 60px; height: 60px; object-fit: contain; margin: 0 auto 3px auto; display: block;" 
               onerror="this.style.display='none'" />
          <h1 style="font-size: 20px; font-weight: bold; margin: 3px 0 0 0; color: #333;">${t.companyName}</h1>
          <p style="font-size: 10px; color: #000; margin: 2px 0;">${t.companyAddress}</p>
          <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
          <p style="font-size: 14px; font-weight: 600; margin: 4px 0; color: #333;">${reportTitle}</p>
          <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
        </div>
      `;
    }

    const latestResponse = await axios.get(
      "/api/auth/administration/company_profile",
      {
        params: { company_id: "latest" },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const companyId = latestResponse?.data?.data?.company_info?.id;

    if (!companyId) {
      console.warn("No latest company ID found for header generation");
      return `
        <div style="text-align: center; margin-bottom: 5px;">
          <img src="/asset/logo.jpg" alt="Company Logo" 
               style="width: 60px; height: 60px; object-fit: contain; margin: 0 auto 3px auto; display: block;" 
               onerror="this.style.display='none'" />
          <h1 style="font-size: 20px; font-weight: bold; margin: 3px 0 0 0; color: #333;">${t.companyName}</h1>
          <p style="font-size: 10px; color: #000; margin: 2px 0;">${t.companyAddress}</p>
          <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
          <p style="font-size: 14px; font-weight: 600; margin: 4px 0; color: #333;">${reportTitle}</p>
          <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
        </div>
      `;
    }

    // Use the same API endpoint as CompanyHeader component
    const response = await axios.get(
      "/api/auth/administration/company_profile",
      {
        params: { company_id: companyId },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.data && response.data.success) {
      const { company_info, phones, emails } = response.data.data;
      const companyName = company_info.company_name || t.companyName;
      const address = company_info.address || t.companyAddress;
      const logo = company_info.logo || "/asset/logo.jpg";
      let phone = "N/A";
      if (phones && phones.length > 0) {
        const allPhones = phones.map(p => p.phone_number).join(", ");
        phone = language === "bn" ? convertToBengaliNumbers(allPhones) : allPhones;
      }

      return `
        <div style="text-align: center; margin-bottom: 5px;">
          <img src="${logo}" alt="company logo" style="width: 60px; height: 60px; object-fit: contain; margin: 0 auto 3px auto; display: block;" onerror="this.src='/asset/logo.jpg'" />
          <h1 style="font-size: 20px; font-weight: bold; margin: 3px 0 0 0; color: #333;">
            ${companyName}
          </h1>
          <p style="font-size: 10px; color: #000; margin: 2px 0;">
            ${address} ${phone !== "N/A" ? `|| ${t.mobileNo}: ${phone}` : ""}
          </p>
          <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
          <p style="font-size: 14px; font-weight: 600; margin: 4px 0; color: #333;">${reportTitle}</p>
          <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
        </div>
      `;
    } else {
      console.log("API response unsuccessful, using fallback");
      return `
        <div style="text-align: center; margin-bottom: 5px;">
          <img src="/asset/logo.jpg" alt="Company Logo" 
               style="width: 60px; height: 60px; object-fit: contain; margin: 0 auto 3px auto; display: block;" 
               onerror="this.style.display='none'" />
          <h1 style="font-size: 20px; font-weight: bold; margin: 3px 0 0 0; color: #333;">${t.companyName}</h1>
          <p style="font-size: 10px; color: #000; margin: 2px 0;">${t.companyAddress}</p>
          <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
          <p style="font-size: 14px; font-weight: 600; margin: 4px 0; color: #333;">${reportTitle}</p>
          <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
        </div>
      `;
    }
  } catch (error) {
    console.error("Error fetching company data:", error);
    const isBanglaMode = getLocalStorage("isBanglaMode") === "true";
    const language = isBanglaMode ? "bn" : "en";
    const t = {
      en: {
        companyName: "Company Name",
        companyAddress: "Company Address and Contact Info",
      },
      bn: {
        companyName: "কোম্পানির নাম",
        companyAddress: "কোম্পানির ঠিকানা এবং যোগাযোগের তথ্য",
      },
    }[language] || {
      companyName: "Company Name",
      companyAddress: "Company Address and Contact Info",
    };

    return `
      <div style="text-align: center; margin-bottom: 5px;">
        <img src="/asset/logo.jpg" alt="Company Logo" 
             style="width: 60px; height: 60px; object-fit: contain; margin: 0 auto 3px auto; display: block;" 
             onerror="this.style.display='none'" />
        <h1 style="font-size: 20px; font-weight: bold; margin: 3px 0 0 0; color: #333;">${t.companyName}</h1>
        <p style="font-size: 10px; color: #000; margin: 2px 0;">${t.companyAddress}</p>
        <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
        <p style="font-size: 14px; font-weight: 600; margin: 4px 0; color: #333;">${reportTitle}</p>
        <div style="border-top: 1px dotted #999; margin: 4px 0;"></div>
      </div>
    `;
  }
};
