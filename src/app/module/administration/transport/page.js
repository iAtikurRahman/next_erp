"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import Select from "react-select";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const Transport = () => {
  const [transports, setTransports] = useState([]);

  const [filters, setFilters] = useState({
    truck_number: "",
    truck_type: "",
    driver_name: "",
    helper_name: "",
  });

  // States for sidebar collapse and dark mode
  const [editTransportId, setEditTransportId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_transport_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_transport_page");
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
  const [userId, setUserId] = useState(null);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "transport");
  const [transportTypes, setTransportTypes] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [helpers, setHelpers] = useState([]);
  const [requiredFildMessage, setRequiredFildMessage] = useState("");

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const seveUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(seveUserId);
  }, []);

  const [newTransport, setNewTransport] = useState({
    truck_type: "",
    truck_number: "",
    truck_driver: "",
    truck_helper: "",
    updated_by: userId,
    updated_at: "",
    created_by: userId,
  });

  // Fetch the token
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
      fetchTransports(token, currentPage);
      fetchTransportTypes(token);
      fetchOperators(token);
    }
  }, [token, currentPage]);

  const fetchTransports = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/administration/transport", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setTransports(response.data.data);
        setTotalPages(Math.ceil(response.data.total / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching transports:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch transports");
    } finally {
      setLoading(false);
    }
  };

  const fetchTransportTypes = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/administration/transport", {
        params: { type: "enum" },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data?.success && Array.isArray(response.data.data)) {
        const transportTypes = response.data.data.map((type) => ({
          value: type,
          label: type,
        }));
        setTransportTypes(transportTypes);
      } else {
        throw new Error("Invalid response format or missing data.");
      }
    } catch (error) {
      console.error(
        "Error fetching transport types:",
        error.response?.data?.message || error.message
      );
      setFeedbackMessage(
        error.response?.data?.message || "Failed to fetch transport types."
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchOperators = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/administration/factory", {
        params: { action: "getAllUsers" },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        const options = response.data.data.map((operator) => ({
          value: operator.id,
          label: operator.name,
        }));
        setDrivers(options);
        setHelpers(options);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching operators:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch operators");
    } finally {
      setLoading(false);
    }
  };

  const handleAddTransport = () => {
    setNewTransport({
      truck_type: "",
      truck_number: "",
      truck_driver: "",
      truck_helper: "",
      updated_by: userId,
      updated_at: "",
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target ? e.target : e;
    setNewTransport((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleSaveTransport = async () => {
    if (!newTransport.truck_type || !newTransport.truck_number) {
      setRequiredFildMessage("Transport Type and Truck Number are required.");
      return;
    }

    setLoading(true);

    try {
      const requestData = {
        truck_type: newTransport.truck_type,
        truck_number: newTransport.truck_number,
        truck_driver: newTransport.truck_driver,
        truck_helper: newTransport.truck_helper,
        updated_by: newTransport.updated_by,
        created_by: newTransport.created_by,
      };

      const url = isAdding
        ? "/api/auth/administration/transport"
        : `/api/auth/administration/transport?id=${editTransportId}`;
      const method = isAdding ? "post" : "patch";

      const resResult = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        data: JSON.stringify(requestData),
      });

      if (resResult.status === 200 && resResult.data.success === true) {
        // Refetch transports and reset state
        await fetchTransports(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Transport added successfully!"
            : "Transport updated successfully!"
        );
        setIsModalOpen(false);
        setEditTransportId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving transport:", error);
      setFeedbackMessage(
        `Failed to save transport: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTransport = async (id) => {
    if (!window.confirm("Are you sure you want to delete this transport?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/administration/transport?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch transports to ensure latest data
      await fetchTransports(token, currentPage);
      setFeedbackMessage("Transport deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete transport: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditTransport = (transport) => {
    setNewTransport(transport);
    setEditTransportId(transport.id);
    setIsAdding(false);
    setIsModalOpen(true);
    setRequiredFildMessage("");
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredTransports = transports.filter((transport) => {
    const { truck_number, truck_type, driver_name, helper_name } = filters;
    return (
      (!truck_number ||
        transport.truck_number
          .toLowerCase()
          .includes(truck_number.toLowerCase())) &&
      (!truck_type ||
        transport.truck_type
          .toLowerCase()
          .includes(truck_type.toLowerCase())) &&
      (!driver_name ||
        transport.driver_name
          ?.toLowerCase()
          .toString()
          .includes(driver_name.toLowerCase())) &&
      (!helper_name ||
        transport.helper_name
          ?.toLowerCase()
          .toString()
          .includes(helper_name.toLowerCase()))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_transport_page", page);
    setCurrentPage(page);
    fetchTransports(token, page);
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
          {isBanglaMode ? "পরিবহন ব্যবস্থাপনা" : "Transport Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="text"
              name="truck_number"
              placeholder={
                isBanglaMode
                  ? "পরিবহন নম্বর দ্বারা ফিল্টার করুন"
                  : "Filter By Transport Number"
              }
              value={filters.truck_number}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

            <select
              name="truck_type"
              value={filters.truck_type}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "পরিবহন ধরনের দ্বারা ফিল্টার করুন"
                  : "Filter by Transport Type"}
              </option>
              {transportTypes.map((tType, index) => (
                <option key={index} value={tType.value}>
                  {tType.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              name="driver_name"
              placeholder={
                isBanglaMode
                  ? "চালকের নাম দ্বারা ফিল্টার করুন"
                  : "Filter by Driver Name"
              }
              value={filters.driver_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="helper_name"
              placeholder={
                isBanglaMode
                  ? "সাহাযকের নাম দ্বারা ফিল্টার করুন"
                  : "Filter by Helper Name"
              }
              value={filters.helper_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          {canAdd && <button
            onClick={handleAddTransport}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "পরিবহন যোগ" : "Add Transport"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "পরিবহন নম্বর" : "Transport Number"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ধরন" : "Type"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "চালকের নাম" : "Driver"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "সাহাযকের নাম" : "Helper"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredTransports.map((transport, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {transport?.truck_number || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {transport?.truck_type || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {transport?.driver_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {transport?.helper_name || "N/A"}
                    </td>
                    {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditTransport(transport)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteTransport(transport.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "মুছুন" : "Delete"}
                      </button>
                    </td> */}
                    <td className="py-2 px-4 space-x-1 text-right">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() => handleEditTransport(transport)}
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
                          onClick={() => handleDeleteTransport(transport.id)}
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
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4 text-center">
              {isAdding
                ? isBanglaMode
                  ? "নতুন পরিবহন যোগ করুন"
                  : "Add Transport"
                : isBanglaMode
                ? "পরিবহন সম্পাদনা করুন"
                : "Edit Transport"}
            </h2>

            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            <form autoComplete="off" className="grid grid-cols-1 gap-4">
              {/* Transport Type */}
              <div className="flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "পরিবহন ধরন:" : "Transport Type:"}
                </label>
                <div className="w-2/3">
                  <Select
                    name="truck_type"
                    value={transportTypes.find(
                      (option) => option.value === newTransport.truck_type
                    )}
                    onChange={(selectedOption) =>
                      handleChange({
                        name: "truck_type",
                        value: selectedOption ? selectedOption.value : "",
                      })
                    }
                    options={transportTypes}
                    className="w-full"
                    classNamePrefix="select"
                    placeholder={
                      isBanglaMode
                        ? "পরিবহন ধরন নির্বাচন করুন"
                        : "Select Transport Type"
                    }
                    isClearable
                  />
                </div>
              </div>

              {/* Truck Number */}
              <div className="flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "পরিবহন নম্বর:" : "Truck Number:"}
                </label>
                <input
                  type="text"
                  name="truck_number"
                  placeholder={
                    isBanglaMode ? "পরিবহন নম্বর লিখুন" : "Truck Number"
                  }
                  value={newTransport.truck_number}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-2/3"
                />
              </div>

              {/* Driver */}
              <div className="flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "চালক:" : "Driver:"}
                </label>
                <div className="w-2/3">
                  <Select
                    name="truck_driver"
                    value={drivers.find(
                      (option) => option.value === newTransport.truck_driver
                    )}
                    onChange={(selectedOption) =>
                      handleChange({
                        name: "truck_driver",
                        value: selectedOption ? selectedOption.value : "",
                      })
                    }
                    options={drivers}
                    className="w-full"
                    classNamePrefix="select"
                    placeholder={
                      isBanglaMode ? "চালক নির্বাচন করুন" : "Select Driver"
                    }
                    isClearable
                  />
                </div>
              </div>

              {/* Helper */}
              <div className="flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "সহকারী:" : "Helper:"}
                </label>
                <div className="w-2/3">
                  <Select
                    name="truck_helper"
                    value={helpers.find(
                      (option) => option.value === newTransport.truck_helper
                    )}
                    onChange={(selectedOption) =>
                      handleChange({
                        name: "truck_helper",
                        value: selectedOption ? selectedOption.value : "",
                      })
                    }
                    options={helpers}
                    className="w-full"
                    classNamePrefix="select"
                    placeholder={
                      isBanglaMode ? "সহকারী নির্বাচন করুন" : "Select Helper"
                    }
                    isClearable
                  />
                </div>
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveTransport}
                className="bg-green-500 text-white px-4 py-2 rounded"
              >
                {isAdding
                  ? isBanglaMode
                    ? "সংরক্ষণ করুন"
                    : "Save"
                  : isBanglaMode
                  ? "আপডেট করুন"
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

export default Transport;
