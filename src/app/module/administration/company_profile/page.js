"use client";
import axios from "axios";
import React, { useState, useEffect } from "react";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import {
  CameraIcon,
  PlusCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const CompanyProfile = () => {
  const [loading, setLoading] = useState(false);

  // Updated state structure for company data
  const [companyData, setCompanyData] = useState({
    id: "",
    company_name: "",
    owner_name: "",
    established_date: "",
    address: "",
    website: "",
    logo: "",
  });

  // State for managing multiple phone numbers and email addresses
  const [phoneNumbers, setPhoneNumbers] = useState([{ id: 1, value: "" }]);
  const [emails, setEmails] = useState([{ id: 1, value: "" }]);

  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "company_profile");
  const [userId, setUserId] = useState(null);
  const [companyId, setCompanyId] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [logoFile, setLogoFile] = useState(null);

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");

    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
    setCompanyId(null);
  }, []);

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

  useEffect(() => {
    if (token) {
      fetchCompanyData(token);
    }
  }, [token, companyId]);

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
      if (!latestId) return null;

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

  const fetchCompanyData = async (token) => {
    setLoading(true);
    try {
      let requestedCompanyId = companyId;

      // Resolve explicit latest id first so the API call uses a concrete id.
      if (!requestedCompanyId) {
        requestedCompanyId = await resolveLatestCompanyId(token);
      }

      if (!requestedCompanyId) {
        setFeedbackMessage("Company not found.");
        return;
      }

      const response = await axios.get(
        "/api/auth/administration/company_profile",
        {
          params: { company_id: requestedCompanyId },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data && response.data.success) {
        const { company_info, phones, emails } = response.data.data;

        // Set company data
        setCompanyData({
          id: company_info.id || "",
          company_name: company_info.company_name || "",
          owner_name: company_info.owner_name || "",
          established_date: company_info.established_date || "",
          address: company_info.address || "",
          website: company_info.website || "",
          logo: company_info.logo || "",
        });

        // Always keep current company_id in sync with resolved DB row id.
        if (company_info.id) {
          const resolvedCompanyId = String(company_info.id);
          if (resolvedCompanyId !== companyId) {
            setCompanyId(resolvedCompanyId);
          }
        }

        // Set logo preview if exists
        if (company_info.logo) {
          const logoUrl = company_info.logo.startsWith('/') ? company_info.logo : `/${company_info.logo}`;
          setLogoPreview(logoUrl);
        }

        // Set phone numbers
        if (phones && phones.length > 0) {
          setPhoneNumbers(
            phones.map((phone, index) => ({
              id: index + 1,
              value: phone.phone_number || "",
            }))
          );
        } else {
          setPhoneNumbers([{ id: 1, value: "" }]);
        }

        // Set email addresses
        if (emails && emails.length > 0) {
          setEmails(
            emails.map((email, index) => ({
              id: index + 1,
              value: email.email_address || "",
            }))
          );
        } else {
          setEmails([{ id: 1, value: "" }]);
        }

        console.log("Fetched company data:", { company_info, phones, emails });
      } else {
        console.warn("Unexpected response format:", response.data);
        setFeedbackMessage("Company not found.");
      }
    } catch (error) {
      console.error("Error fetching company data:", error);

      // If stored company_id is stale, retry once with latest row.
      if (companyId && error?.response?.status === 404) {
        try {
          const retryCompanyId = await resolveLatestCompanyId(token);
          if (!retryCompanyId) {
            setFeedbackMessage("Company not found.");
            return;
          }

          const latestResponse = await axios.get(
            "/api/auth/administration/company_profile",
            {
              params: { company_id: retryCompanyId },
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          if (latestResponse.data?.success) {
            const { company_info, phones, emails } = latestResponse.data.data;

            setCompanyData({
              id: company_info.id || "",
              company_name: company_info.company_name || "",
              owner_name: company_info.owner_name || "",
              established_date: company_info.established_date || "",
              address: company_info.address || "",
              website: company_info.website || "",
              logo: company_info.logo || "",
            });

            if (company_info.logo) {
              const logoUrl = company_info.logo.startsWith('/') ? company_info.logo : `/${company_info.logo}`;
              setLogoPreview(logoUrl);
            }

            if (phones && phones.length > 0) {
              setPhoneNumbers(
                phones.map((phone, index) => ({
                  id: index + 1,
                  value: phone.phone_number || "",
                }))
              );
            } else {
              setPhoneNumbers([{ id: 1, value: "" }]);
            }

            if (emails && emails.length > 0) {
              setEmails(
                emails.map((email, index) => ({
                  id: index + 1,
                  value: email.email_address || "",
                }))
              );
            } else {
              setEmails([{ id: 1, value: "" }]);
            }

            if (company_info.id) {
              const resolvedCompanyId = String(company_info.id);
              setCompanyId(resolvedCompanyId);
            }

            setFeedbackMessage("");
            return;
          }
        } catch (retryError) {
          console.error("Retry with latest company failed:", retryError);
        }
      }

      setFeedbackMessage("Failed to fetch company data");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setCompanyData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  // Handle change for dynamic phone numbers
  const handlePhoneChange = (id, value) => {
    setPhoneNumbers((prevPhones) =>
      prevPhones.map((phone) => (phone.id === id ? { ...phone, value } : phone))
    );
  };

  // Handle change for dynamic emails
  const handleEmailChange = (id, value) => {
    setEmails((prevEmails) =>
      prevEmails.map((email) => (email.id === id ? { ...email, value } : email))
    );
  };

  // Add new phone number field
  const addPhoneNumber = () => {
    const newId =
      phoneNumbers.length > 0
        ? Math.max(...phoneNumbers.map((p) => p.id)) + 1
        : 1;
    setPhoneNumbers([...phoneNumbers, { id: newId, value: "" }]);
  };

  // Add new email field
  const addEmail = () => {
    const newId =
      emails.length > 0 ? Math.max(...emails.map((e) => e.id)) + 1 : 1;
    setEmails([...emails, { id: newId, value: "" }]);
  };

  // Remove phone number field
  const removePhoneNumber = (id) => {
    if (phoneNumbers.length > 1) {
      setPhoneNumbers(phoneNumbers.filter((phone) => phone.id !== id));
    }
  };

  // Remove email field
  const removeEmail = (id) => {
    if (emails.length > 1) {
      setEmails(emails.filter((email) => email.id !== id));
    }
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleUpdateCompany = async () => {
    setLoading(true);

    try {
      const formData = new FormData();

      // Company Info data mapping
      formData.append("company_name", companyData.company_name || "");
      formData.append("owner_name", companyData.owner_name || "");
      formData.append("address", companyData.address || "");
      formData.append("website", companyData.website || "");

      // Handle date formatting
      if (companyData.established_date) {
        const dateValue = companyData.established_date.includes("T")
          ? companyData.established_date.split("T")[0]
          : companyData.established_date;
        formData.append("established_date", dateValue);
      }

      formData.append("updated_by", userId);
      formData.append("created_by", userId);

      // Process phone numbers - filter out empty values
      const validPhones = phoneNumbers
        .filter((phone) => phone.value.trim() !== "")
        .map((phone) => ({
          phone_number: phone.value.trim(),
          updated_by: userId,
          created_by: userId,
        }));

      // Process email addresses - filter out empty values
      const validEmails = emails
        .filter((email) => email.value.trim() !== "")
        .map((email) => ({
          email_address: email.value.trim(),
          updated_by: userId,
          created_by: userId,
        }));

      // Add phone and email data as JSON strings
      formData.append("phones", JSON.stringify(validPhones));
      formData.append("emails", JSON.stringify(validEmails));

      // Handle logo file upload
      if (logoFile instanceof File) {
        formData.append("logo", logoFile);
      }

      // Resolve operation type safely to prevent duplicate inserts.
      let resolvedCompanyId = companyData.id;

      if (!resolvedCompanyId) {
        try {
          let lookupCompanyId = companyId;
          if (!lookupCompanyId) {
            lookupCompanyId = await resolveLatestCompanyId(token);
          }

          if (!lookupCompanyId) {
            resolvedCompanyId = "";
          } else {
          const existingCompanyRes = await axios.get(
            "/api/auth/administration/company_profile",
            {
              params: { company_id: lookupCompanyId },
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          resolvedCompanyId = existingCompanyRes?.data?.data?.company_info?.id || "";

          if (resolvedCompanyId) {
            const resolvedIdString = String(resolvedCompanyId);
            setCompanyId(resolvedIdString);
          }
          }
        } catch (existingCompanyError) {
          resolvedCompanyId = "";
        }
      }

      const method = resolvedCompanyId ? "put" : "post";
      const url = resolvedCompanyId
        ? `/api/auth/administration/company_profile?id=${resolvedCompanyId}`
        : "/api/auth/administration/company_profile";

      console.log("Form Data:", companyData);

      let response;
      try {
        response = await axios({
          method,
          url,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
          data: formData,
        });
      } catch (requestError) {
        // If an expected update target is missing, fall back to create.
        if (method === "put" && requestError?.response?.status === 404) {
          response = await axios({
            method: "post",
            url: "/api/auth/administration/company_profile",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "multipart/form-data",
            },
            data: formData,
          });
        } else {
          throw requestError;
        }
      }

      if (response.status === 200 && response.data.success === true) {
        // If it was a create operation, set the company ID
        if (
          !resolvedCompanyId &&
          response.data.data &&
          response.data.data.company_id
        ) {
          setCompanyId(response.data.data.company_id);
        }

        // Refresh the company data
        await fetchCompanyData(token);
        setFeedbackMessage("Company profile updated successfully!");

        // Clear the feedback message after 3 seconds
        setTimeout(() => setFeedbackMessage(""), 3000);
      } else {
        setFeedbackMessage("Failed to update company profile");
      }
    } catch (error) {
      console.error("Error updating company profile:", error);
      setFeedbackMessage(
        `Failed to update company profile: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={setIsBarMode} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center px-4 ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mt-6 text-center">
          {isBanglaMode ? "কোম্পানি প্রোফাইল" : "Company Profile"}
        </h1>

        {feedbackMessage && (
          <div
            className={`mb-4 p-2 rounded text-center ${
              feedbackMessage.includes("successfully")
                ? "bg-green-100 text-green-800"
                : "bg-red-100 text-red-800"
            }`}
          >
            {feedbackMessage}
          </div>
        )}

        <form autoComplete="off" className="w-full max-w-screen-lg grid grid-cols-1 gap-6">
          {/* Centered logo uploader */}
          <div className="flex justify-center mt-4 col-span-full">
            <label
              htmlFor="logoInput"
              className="block rounded-full w-32 h-32 cursor-pointer transition-transform hover:scale-105 relative overflow-hidden border-4 border-blue-500 shadow-lg"
            >
              {logoPreview ? (
                <img
                  key={logoPreview}
                  src={logoPreview.startsWith('/') || logoPreview.startsWith('blob:') || logoPreview.startsWith('data:') ? logoPreview : `/${logoPreview}`}
                  alt="Company Logo Preview"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/asset/logo.jpg";
                  }}
                />
              ) : (
                <div className="flex items-center justify-center w-full h-full bg-gray-200 text-gray-500 rounded-full">
                  <span className="text-xl">+</span>
                </div>
              )}
              <div className="absolute bottom-1 right-1 bg-white p-2 rounded-full shadow-md cursor-pointer z-10">
                <CameraIcon className="w-6 h-6 text-gray-500" />
              </div>
              <input
                id="logoInput"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoChange}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
            {/* LEFT COLUMN */}
            <div className="flex flex-col gap-2">
              <div>
                <label className="block font-medium mb-2">
                  {isBanglaMode ? "কোম্পানির নাম" : "Company Name"}
                </label>
                <input
                  type="text"
                  name="company_name"
                  placeholder={isBanglaMode ? "কোম্পানির নাম" : "Company Name"}
                  value={companyData.company_name || ""}
                  onChange={handleChange}
                  className="border border-gray-300 rounded w-full p-2"
                />
              </div>

              <div>
                <label className="block font-medium mb-2">
                  {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                </label>
                <input
                  type="text"
                  name="owner_name"
                  placeholder={isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                  value={companyData.owner_name || ""}
                  onChange={handleChange}
                  className="border border-gray-300 rounded w-full p-2"
                />
              </div>

              <div>
                <label className="block font-medium mb-2">
                  {isBanglaMode ? "প্রতিষ্ঠার তারিখ" : "Establishment Date"}
                </label>
                <input
                  type="date"
                  name="established_date"
                  value={
                    companyData.established_date
                      ? companyData.established_date.includes("T")
                        ? companyData.established_date.split("T")[0]
                        : companyData.established_date
                      : ""
                  }
                  onChange={handleChange}
                  className="border border-gray-300 rounded w-full p-2"
                />
              </div>

              <div>
                <label className="block font-medium mb-2">
                  {isBanglaMode ? "কোম্পানি ওয়েবসাইট" : "Company Website"}
                </label>
                <input
                  type="url"
                  name="website"
                  placeholder={
                    isBanglaMode ? "ওয়েবসাইট URL" : "Enter Website URL"
                  }
                  value={companyData.website || ""}
                  onChange={handleChange}
                  className="border border-gray-300 rounded w-full p-2"
                />
              </div>
            </div>

            {/* RIGHT COLUMN */}
            <div className="flex flex-col gap-2">
              <div>
                <label className="block font-medium mb-2">
                  {isBanglaMode ? "ঠিকানা" : "Address"}
                </label>
                <textarea
                  name="address"
                  placeholder={isBanglaMode ? "ঠিকানা লিখুন" : "Enter Address"}
                  value={companyData.address || ""}
                  onChange={handleChange}
                  rows="3"
                  className="border border-gray-300 rounded w-full p-2"
                />
              </div>

              <div>
                <label className="block font-medium mb-2">
                  {isBanglaMode
                    ? "কোম্পানি ইমেইল ঠিকানা"
                    : "Company Email Addresses"}
                </label>
                <div className="flex items-center mb-3">
                  <input
                    type="email"
                    placeholder={
                      isBanglaMode ? "ইমেইল ঠিকানা" : "Enter Email Address"
                    }
                    value={emails[0]?.value || ""}
                    onChange={(e) =>
                      handleEmailChange(emails[0]?.id, e.target.value)
                    }
                    className="border border-gray-300 rounded flex-grow p-2"
                  />
                  <button
                    type="button"
                    onClick={addEmail}
                    className="ml-2 flex items-center justify-center w-8 h-8 rounded-full bg-green-500 hover:bg-green-600 text-white shadow-md"
                  >
                    <PlusCircleIcon className="w-6 h-6" />
                  </button>
                </div>
                {emails.slice(1).map((email) => (
                  <div key={email.id} className="flex items-center mb-3">
                    <input
                      type="email"
                      placeholder={
                        isBanglaMode ? "ইমেইল ঠিকানা" : "Enter Email Address"
                      }
                      value={email.value}
                      onChange={(e) =>
                        handleEmailChange(email.id, e.target.value)
                      }
                      className="border border-gray-300 rounded flex-grow p-2"
                    />
                    <button
                      type="button"
                      onClick={() => removeEmail(email.id)}
                      className="ml-2 flex items-center justify-center w-6 h-6 rounded-full bg-red-500 hover:bg-red-600 text-white"
                    >
                      <XCircleIcon className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block font-medium mb-2">
                  {isBanglaMode
                    ? "কোম্পানি ফোন নম্বর"
                    : "Company Phone Numbers"}
                </label>
                <div className="flex items-center mb-3">
                  <input
                    type="tel"
                    placeholder={
                      isBanglaMode ? "ফোন নম্বর" : "Enter Phone Number"
                    }
                    value={phoneNumbers[0]?.value || ""}
                    onChange={(e) =>
                      handlePhoneChange(phoneNumbers[0]?.id, e.target.value)
                    }
                    className="border border-gray-300 rounded flex-grow p-2"
                  />
                  <button
                    type="button"
                    onClick={addPhoneNumber}
                    className="ml-2 flex items-center justify-center w-8 h-8 rounded-full bg-green-500 hover:bg-green-600 text-white shadow-md"
                  >
                    <PlusCircleIcon className="w-6 h-6" />
                  </button>
                </div>
                {phoneNumbers.slice(1).map((phone) => (
                  <div key={phone.id} className="flex items-center mb-3">
                    <input
                      type="tel"
                      placeholder={
                        isBanglaMode ? "ফোন নম্বর" : "Enter Phone Number"
                      }
                      value={phone.value}
                      onChange={(e) =>
                        handlePhoneChange(phone.id, e.target.value)
                      }
                      className="border border-gray-300 rounded flex-grow p-2"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoneNumber(phone.id)}
                      className="ml-2 flex items-center justify-center w-6 h-6 rounded-full bg-red-500 hover:bg-red-600 text-white"
                    >
                      <XCircleIcon className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </form>

        {/* Update Button */}
        <div className="flex justify-center md:justify-end mt-6 space-x-4 w-full max-w-screen-lg">
          {(canAdd || canEdit) && <button
            type="button"
            onClick={handleUpdateCompany}
            disabled={loading}
            className={`bg-green-500 text-white px-6 py-2 mb-4 rounded w-full md:w-auto transition-all ${
              loading ? "opacity-50 cursor-not-allowed" : "hover:bg-green-600"
            }`}
          >
            {loading
              ? isBanglaMode
                ? "আপডেট হচ্ছে..."
                : "Updating..."
              : isBanglaMode
              ? companyData.id
                ? "আপডেট"
                : "যোগ করা"
              : companyData.id
              ? "Update"
              : "Insert"}
          </button>}
        </div>
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default CompanyProfile; 