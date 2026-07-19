"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import Select from "react-select";
import MultiLangNumberInput from "../../_components/MultiLangNumberInput";
import { useModulePermissions } from "../../_components/PermissionsContext";

const Customer = () => {
  const [customers, setCustomers] = useState([]);
  const [customerTypeOptions, setCustomerTypeOptions] = useState([]);
  const [userId, setUserId] = useState(false);
  const [filters, setFilters] = useState({
    customer_organization_name: "",
    owner_name: "",
    phone: "",
    area_id: "",
    customer_type: "",
  });
  const [newCustomer, setNewCustomer] = useState({
    customer_id: "",
    customer_organization_name: "",
    owner_name: "",
    customer_image: "",
    phone: "",
    alternative_phone: "",
    initial_balance: "",
    address: "",
    area_id: "",
    nid_number: "",
    nid_picture: "",
    customer_type: "",
    special_note: "",
    credit_limit: "",
    updated_by: userId,
    created_by: userId,
    updated_at: "",
    created_at: "",
  });
  const [editCustomerId, setEditCustomerId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("customer_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("customer_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const [areaInfo, setAreaInfo] = useState([]);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("customer", "");
  const [requiredFildMessage, setRequiredFildMessage] = useState("");

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUser = localStorage.getItem("user_id");
    setUserId(savedUser);
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  const convertToBengaliNumbers = (text) => {
    const englishToBengali = {
      0: "০", 1: "১", 2: "২", 3: "৩", 4: "৪",
      5: "৫", 6: "৬", 7: "৭", 8: "৮", 9: "৯",
    };
    return String(text).replace(
      /[0-9]/g,
      (digit) => englishToBengali[digit] || digit
    );
  };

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
    if (token && currentPage) {
      fetchCustomers(token, currentPage, filters);
      fetchAllAreaInfo(token);
      fetchCustomerType(token);
    }
  }, [token, currentPage, filters]);

  const fetchCustomerType = async (token) => {
    try {
      const response = await axios.get("/api/auth/customer/customer_type", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.data && response.data.success) {
        const options = response.data.data.map((type) => ({
          value: type,
          label: type.charAt(0).toUpperCase() + type.slice(1),
        }));
        setCustomerTypeOptions(options);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching customer type options:",
        error.response || error.message
      );
    }
  };

  const generateCustomerAutoIncrementId = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/customer/customer_auto_increment_id",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data && response.data.customerId) {
        return response.data.customerId;
      } else {
        console.warn("Unexpected response format:", response.data);
        return "C2024010001";
      }
    } catch (error) {
      console.error(
        "Error fetching latest loan ID:",
        error.response || error.message
      );
      return "C2024010001";
    }
  };

  const fetchAllAreaInfo = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/customer/area_info", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setAreaInfo(response.data.data);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error("Error fetching Area:", error.response || error.message);
      setFeedbackMessage("Failed to fetch area");
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async (token, currentPage, filterParams = {}) => {
    setLoading(true);
    try {
      // Create params object with only non-empty filter values
      const params = { page: currentPage };
      
      // Add filter parameters only if they have values
      Object.keys(filterParams).forEach(key => {
        //change the customer_organization_name to org_name for filtering
        if(key === "customer_organization_name" && filterParams[key]) {
          params["org_name"] = filterParams[key];
          return;
        }
        //change the owner_name to name for filtering
        if(key === "owner_name" && filterParams[key]) {
          params["name"] = filterParams[key];
          return;
        }
        
        if (filterParams[key]) {
          params[key] = filterParams[key];
        }
      });

      const response = await axios.get("/api/auth/customer", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.customers)) {
        setCustomers(response.data.customers);
        setTotalPages(Math.ceil(response.data?.total / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching customers:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch customers");
    } finally {
      setLoading(false);
    }
  };

  const handleAddCustomer = async () => {
    const loan_number = await generateCustomerAutoIncrementId(token);
    setNewCustomer({
      customer_id: loan_number,
      customer_organization_name: "",
      owner_name: "",
      customer_image: "",
      phone: "",
      alternative_phone: "",
      initial_balance: "",
      address: "",
      area_id: "",
      nid_number: "",
      nid_picture: "",
      customer_type: "",
      special_note: "",
      credit_limit: "",
      updated_by: userId,
      created_by: userId,
      updated_at: "",
      created_at: "",
    });
    setIsAdding(true);
    setIsModalOpen(true);
    setRequiredFildMessage("");
  };

  const handleChange = (e, fieldName) => {
    if (e && e.target) {
      const { name, value, files } = e.target;
      setNewCustomer((prevState) => ({
        ...prevState,
        [name]: files ? files[0] : value,
      }));
    } else if (e && e.value !== undefined) {
      setNewCustomer((prevState) => ({
        ...prevState,
        [fieldName]: e.value,
      }));
    }
  };

  const handleSaveCustomer = async () => {
    if (!newCustomer.owner_name || !newCustomer.customer_id) {
      setRequiredFildMessage("Product Name and Product ID are required.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("customer_id", newCustomer.customer_id);
      formData.append(
        "customer_organization_name",
        newCustomer.customer_organization_name
      );
      formData.append("owner_name", newCustomer.owner_name);
      formData.append("phone", newCustomer.phone);
      formData.append("alternative_phone", newCustomer.alternative_phone);
      formData.append("initial_balance", newCustomer.initial_balance);
      formData.append("address", newCustomer.address);
      formData.append("area_id", newCustomer.area_id);
      formData.append("nid_number", newCustomer.nid_number);
      formData.append("customer_type", newCustomer.customer_type);
      formData.append("special_note", newCustomer.special_note);
      formData.append("credit_limit", newCustomer.credit_limit);
      formData.append("updated_by", newCustomer.updated_by);
      formData.append("created_by", newCustomer.created_by);

      if (isAdding) {
        formData.append("created_by", userId);
        formData.append("updated_by", userId);
      } else {
        formData.append("updated_by", userId);
      }

      const url = isAdding
        ? "/api/auth/customer"
        : `/api/auth/customer?id=${editCustomerId}`;
      const method = isAdding ? "post" : "put";

      const resResult = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
        data: formData,
      });

      if (resResult.status === 200 && resResult.data.success === true) {
        await fetchCustomers(token, 1, filters);
        setFeedbackMessage(
          isAdding
            ? "Customer added successfully!"
            : "Customer updated successfully!"
        );
        setIsModalOpen(false);
        setEditCustomerId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving customer:", error);
      setFeedbackMessage(
        `Failed to save customer: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCustomer = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/customer?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      await fetchCustomers(token, currentPage, filters);
      setFeedbackMessage("Customer deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete customer: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditCustomer = (customer) => {
    console.log("officeal phone ", customer);
    setNewCustomer(customer);
    setEditCustomerId(customer.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    const newFilters = { ...filters, [e.target.name]: e.target.value };
    setFilters(newFilters);
    setCurrentPage(1); // Reset to first page when filters change
  };

  const handlePageChange = (page) => {
    sessionStorage.setItem("customer_page", page);
    setCurrentPage(page);
    fetchCustomers(token, page, filters);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "গ্রাহক ব্যবস্থাপনা" : "Customer Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="text"
            name="customer_organization_name"
            placeholder={
              isBanglaMode
                ? "প্রতিষ্ঠানের নাম দিয়ে খুঁজুন"
                : "Filter by Organization Name"
            }
            value={filters.customer_organization_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />

          <input
            type="text"
            name="owner_name"
            placeholder={
              isBanglaMode
                ? "মালিকের নাম দিয়ে খুঁজুন"
                : "Filter by Owner Name"
            }
            value={filters.owner_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />

          <input
            type="text"
            name="phone"
            placeholder={
              isBanglaMode
                ? "ফোন নম্বর দিয়ে খুঁজুন"
                : "Filter by Phone Number"
            }
            value={filters.phone}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />

          <select
            name="area_id"
            value={filters.area_id}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">
              {isBanglaMode ? "এরিয়া দিয়ে খুঁজুন" : "Filter by Area Name"}
            </option>
            {areaInfo.map((area) => (
              <option
                key={area.area_id || area.id}
                value={area.area_id || area.id}
              >
                {area.name}
              </option>
            ))}
          </select>

          <select
            name="customer_type"
            value={filters.customer_type}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          >
            <option value="">
              {isBanglaMode ? "টাইপ অনুযায়ী ফিল্টার করুন" : "Filter by Type"}
            </option>
            {customerTypeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {isBanglaMode
                  ? option.label_bn || option.label
                  : option.label}
              </option>
            ))}
          </select>

          {canAdd && <button
            onClick={handleAddCustomer}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "নতুন গ্রাহক যোগ করুন" : "Add Customer"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">
            {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
          </p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ফোন নম্বর" : "Phone Number"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বাকি ব্যালেন্স" : "Remaining Balance"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ক্রেডিট সীমা" : "Credit Limit"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Action"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {customer?.customer_organization_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {customer?.owner_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode
                        ? convertToBengaliNumbers(customer?.phone || "N/A")
                        : (customer?.phone || "N/A")
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(Number(customer?.remaining_balance || 0).toLocaleString())
                        : Number(customer?.remaining_balance || 0).toLocaleString()
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(customer?.credit_limit || "0")
                        : (customer?.credit_limit || "0")
                      }
                    </td>
                    <td className="py-2 px-4 text-center">{customer?.created_by_name || "N/A"}</td>
                    <td className="py-2 px-4 space-x-1 text-right">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() => handleEditCustomer(customer)}
                          title="Update"
                          className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                          </svg>
                        </button>}
                        {canDelete && <button
                          onClick={() => handleDeleteCustomer(customer.id)}
                          title="Delete"
                          className="p-1 text-red-600 rounded hover:bg-red-100"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
                        <div className="mt-4 mb-2 flex justify-between items-center">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পেছনে" : "Previous"}
              </button>
              <div className="flex items-center gap-2">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                  .reduce((acc, p, i, arr) => {
                    if (i > 0 && arr[i - 1] !== p - 1) acc.push("...");
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((item, i) =>
                    item === "..." ? (
                      <span key={`ellipsis-${i}`} className="px-2 text-gray-400">...</span>
                    ) : (
                      <button
                        key={item}
                        onClick={() => handlePageChange(item)}
                        className={`px-3 py-1 rounded font-medium ${
                          currentPage === item
                            ? "bg-blue-600 text-white"
                            : "bg-gray-200 hover:bg-gray-300 text-gray-700"
                        }`}
                      >
                        {isBanglaMode ? String(item).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]) : item}
                      </button>
                    )
                  )}
              </div>
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পরবর্তী" : "Next"}
              </button>
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-6xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-900 text-2xl"
            >
              &times;
            </button>

            <h2 className="text-3xl font-bold mb-4 text-center">
              {isBanglaMode
                ? isAdding
                  ? "নতুন কাস্টমার যোগ করুন"
                  : "কাস্টমার এডিট করুন"
                : isAdding
                ? "Add Customer"
                : "Edit Customer"}
            </h2>

            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "কাস্টমার আইডি" : "Customer ID"}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="customer_id"
                    value={newCustomer.customer_id}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode ? "কাস্টমার আইডি দিন" : "Enter Customer ID"
                    }
                    disabled
                  />
                </div>

                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="customer_organization_name"
                    value={newCustomer.customer_organization_name}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode
                        ? "প্রতিষ্ঠানের নাম লিখুন"
                        : "Enter Organization Name"
                    }
                  />
                </div>

                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="owner_name"
                    value={newCustomer.owner_name}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode ? "মালিকের নাম লিখুন" : "Enter Owner's Name"
                    }
                  />
                </div>

                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "প্রাথমিক ব্যালেন্স" : "Initial Balance"}
                  </label>
                  <MultiLangNumberInput
                    name="initial_balance"
                    value={newCustomer.initial_balance}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    title={isBanglaMode? `বর্তমান ব্যালেন্স ${newCustomer.remaining_balance}`: `Remaining Balance ${newCustomer.remaining_balance}`}
                    placeholder={
                      isBanglaMode
                        ? "প্রাথমিক ব্যালেন্স দিন"
                        : "Enter Initial Balance"
                    }
                    allowDecimals={true}
                    allowNegative={false}
                    enabledLanguages={['bn', 'en']}
                    preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "ফোন" : "Phone"}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="phone"
                    value={newCustomer.phone}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode ? "ফোন নম্বর লিখুন" : "Enter Phone Number"
                    }
                  />
                </div>

                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "বিকল্প ফোন" : "Alternative Phone"}
                  </label>
                  <input
                    type="text"
                    name="alternative_phone"
                    value={newCustomer.alternative_phone}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode
                        ? "বিকল্প ফোন দিন"
                        : "Enter Alternative Phone"
                    }
                  />
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "ঠিকানা" : "Address"}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="address"
                    value={newCustomer.address}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode ? "ঠিকানা লিখুন" : "Enter Address"
                    }
                  />
                </div>

                {/* Area */}
                <div className="col-span-1 flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "এলাকা" : "Area"}:{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="w-2/3">
                    {loading ? (
                      <div className="w-2/3 text-center">Loading...</div>
                    ) : (
                      <Select
                        value={
                          newCustomer.area_id
                            ? areaInfo
                                .map((area) => ({
                                  value: area.area_id,
                                  label: area.name,
                                }))
                                .find(
                                  (option) =>
                                    option.value === newCustomer.area_id
                                )
                            : null
                        }
                        onChange={(selectedOption) =>
                          handleChange(selectedOption, "area_id")
                        }
                        options={areaInfo.map((area) => ({
                          value: area.area_id,
                          label: area.name,
                        }))}
                        isSearchable={true}
                        className="w-full text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        classNamePrefix="select"
                        placeholder={
                          isBanglaMode ? "এলাকা নির্বাচন করুন" : "Select Area"
                        }
                      />
                    )}
                  </div>
                </div>

                {/* NID Number */}
                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "এনআইডি নম্বর" : "NID Number"}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="nid_number"
                    value={newCustomer.nid_number}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode ? "এনআইডি নম্বর লিখুন" : "Enter NID Number"
                    }
                  />
                </div>

                {/* Customer Type */}
                <div className="col-span-1 flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "কাস্টমার টাইপ" : "Customer Type"}:{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="w-2/3">
                    {loading ? (
                      <div className="w-2/3 text-center">Loading...</div>
                    ) : (
                      <Select
                        value={
                          newCustomer.customer_type
                            ? customerTypeOptions.find(
                                (option) =>
                                  option.value === newCustomer.customer_type
                              )
                            : null
                        }
                        onChange={(selectedOption) =>
                          handleChange(selectedOption, "customer_type")
                        }
                        options={customerTypeOptions}
                        isSearchable={true}
                        className="w-full text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        classNamePrefix="select"
                        placeholder={
                          isBanglaMode
                            ? "কাস্টমার টাইপ নির্বাচন করুন"
                            : "Select Customer Type"
                        }
                      />
                    )}
                  </div>
                </div>

                {/* Special Note */}
                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "বিশেষ মন্তব্য" : "Special Note"}
                  </label>
                  <textarea
                    name="special_note"
                    value={newCustomer.special_note}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode
                        ? "বিশেষ মন্তব্য লিখুন"
                        : "Enter Special Note"
                    }
                  />
                </div>

                {/* Credit Limit */}
                <div className="flex items-center gap-3">
                  <label className="w-40 text-gray-700 font-medium text-right">
                    {isBanglaMode ? "ক্রেডিট সীমা" : "Credit Limit"}
                    <span className="text-red-500">*</span>
                  </label>
                  <MultiLangNumberInput
                    name="credit_limit"
                    value={newCustomer.credit_limit}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 flex-1"
                    placeholder={
                      isBanglaMode ? "ক্রেডিট সীমা লিখুন" : "Enter Credit Limit"
                    }
                    allowDecimals={true}
                    allowNegative={false}
                    enabledLanguages={['bn', 'en']}
                    preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                  />
                </div>
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-5 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
              </button>
              <button
                onClick={handleSaveCustomer}
                className="bg-green-500 text-white px-5 py-2 rounded"
              >
                {isBanglaMode
                  ? isAdding
                    ? "সংরক্ষণ করুন"
                    : "আপডেট করুন"
                  : isAdding
                  ? "Save"
                  : "Update"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default Customer;
