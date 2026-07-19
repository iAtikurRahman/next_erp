"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import Select from "react-select";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const Area = () => {
  const [areaInfo, setAreaInfo] = useState([]);
  const [filters, setFilters] = useState({
    area_name: "",
    assigned_officer: "",
  });

  // States for sidebar collapse and dark mode
  const [editAreaId, seteditAreaId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_area_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_area_page");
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
  const [userId, setUserId] = useState(1);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "area");
  const [operators, setOperators] = useState([]);
  const [error, setError] = useState(null); // Define the setError state
  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  const [requiredFildMessage, setRequiredFildMessage] = useState("");

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUser = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUser);
  }, []);

  const [newAreaInfo, setNewAreaInfo] = useState({
    name: "",
    address: "",
    assigned_officer: "",
    updated_by: userId,
    created_by: userId,
  });

  // Fetch the token
  useEffect(() => {
    console.log("error", error);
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
      fetchAllArea(token, currentPage);
      fetchOperators(token);
    }
  }, [token, currentPage]);

  const fetchAllArea = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/supplier/area", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setAreaInfo(response.data.data); // Corrected setCustomers
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10)); // Use response.data.total
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching suppliers:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch suppliers");
    } finally {
      setLoading(false);
    }
  };

  const fetchOperators = async (token) => {
    setLoading(true);
    setError(null); // Reset error state
    try {
      const response = await axios.get("/api/auth/administration/factory", {
        params: { action: "getAllUsers" },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setOperators(
          response.data.data.map((operator) => ({
            value: operator.id,
            label: operator.name,
          }))
        );
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching operators:",
        error.response || error.message
      );
      setError("Failed to fetch operators");
    } finally {
      setLoading(false);
    }
  };

  const handleAreaSaveOrEdit = () => {
    setNewAreaInfo({
      name: "",
      address: "",
      assigned_officer: "",
      updated_by: userId,
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
    setRequiredFildMessage("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewAreaInfo((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleSaveAreaOrUpdate = async () => {
    if (!newAreaInfo.name || !newAreaInfo.address) {
      setRequiredFildMessage("Factory Name and Factory address are required.");
      return;
    }

    setLoading(true);

    try {
      const requestData = {
        name: newAreaInfo.name,
        address: newAreaInfo.address,
        assigned_officer: newAreaInfo.assigned_officer,
        updated_by: newAreaInfo.updated_by,
        created_by: newAreaInfo.created_by,
      }; // If adding, set created_by and updated_by to userId
      if (isAdding) {
        requestData.created_by = userId;
        requestData.updated_by = userId;
      } else {
        requestData.updated_by = userId;
      }

      const url = isAdding
        ? "/api/auth/administration/area"
        : `/api/auth/administration/area?id=${editAreaId}`;
      const method = isAdding ? "post" : "put";
      console.log("requestData", requestData);
      console.log("url", url);
      console.log("method", method);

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
        // Refetch products and reset state
        await fetchAllArea(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding ? "Area added successfully!" : "Area updated successfully!"
        );
        setIsModalOpen(false);
        seteditAreaId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving Area:", error);
      setFeedbackMessage(
        `Failed to save Area: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteArea = async (id) => {
    if (!window.confirm("Are you sure you want to delete this area?")) return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/administration/area?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchAllArea(token, currentPage);
      setFeedbackMessage("Area deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Area: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditSupplier = (customer) => {
    setNewAreaInfo(customer);
    seteditAreaId(customer.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredSupplier = areaInfo.filter((area) => {
    const { area_name, assigned_officer } = filters;
    return (
      (!area_name ||
        area.name.toLowerCase() === area_name.toLowerCase()) &&
      (!assigned_officer ||
        area.assigned_officer_name
          .toLowerCase()
          .includes(assigned_officer.toLowerCase()))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_area_page", page);
    setCurrentPage(page);
    fetchProducts(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  const handleSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const sortedSupplier = [...filteredSupplier].sort((a, b) => {
    if (a[sortConfig.key] < b[sortConfig.key]) {
      return sortConfig.direction === "asc" ? -1 : 1;
    }
    if (a[sortConfig.key] > b[sortConfig.key]) {
      return sortConfig.direction === "asc" ? 1 : -1;
    }
    return 0;
  });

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
          {isBanglaMode ? "এলাকার তথ্য" : "Area Information"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <select
              name="area_name"
              value={filters.area_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode ? "এলাকার নাম দিয়ে খুঁজুন" : "Filter by Area Name"}
              </option>
              {areaInfo.map((area) => (
                <option key={area.id} value={area.name}>
                  {area.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              name="assigned_officer"
              placeholder={
                isBanglaMode
                  ? "অফিসারের নাম দিয়ে খুঁজুন"
                  : "Filter by Assigned Officer"
              }
              value={filters.assigned_officer}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          {canAdd && <button
            onClick={handleAreaSaveOrEdit}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "এলাকা যোগ করুন" : "Add Area"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th
                    className="py-2 px-4 cursor-pointer text-left"
                    onClick={() => handleSort("name")}
                  >
                    {isBanglaMode ? "এলাকার নাম" : "Area Name"}{" "}
                    {sortConfig.key === "name" &&
                      (sortConfig.direction === "asc" ? "↑" : "↓")}
                  </th>

                  <th
                    className="py-2 px-4 cursor-pointer text-center"
                    onClick={() => handleSort("assigned_officer")}
                  >
                    {isBanglaMode
                      ? "দায়িত্বপ্রাপ্ত কর্মকর্তা"
                      : "Assign Officer"}{" "}
                    {sortConfig.key === "assigned_officer" &&
                      (sortConfig.direction === "asc" ? "↑" : "↓")}
                  </th>

                  <th
                    className="py-2 px-4 cursor-pointer text-center"
                    onClick={() => handleSort("assigned_officer")}
                  >
                    {isBanglaMode ? "ঠিকানা" : "Address"}{" "}
                    {sortConfig.key === "assigned_officer" &&
                      (sortConfig.direction === "asc" ? "↑" : "↓")}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedSupplier.map((area, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">{area?.name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">
                      {area?.assigned_officer_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">{area?.address || "N/A"}</td>
                    {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditSupplier(area)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteArea(area.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "মুছুন" : "Delete"}
                      </button>
                    </td> */}


                     <td className="py-2 px-4 space-x-1 text-right">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() =>  handleEditSupplier(area)}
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
                          onClick={() => handleDeleteArea(area.id)}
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
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto relative">
            {/* Close Button */}
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-red-500 text-xl font-bold"
            >
              ✖
            </button>
            <h2 className="text-2xl font-bold mb-4 text-center">
              {isAdding
                ? isBanglaMode
                  ? "এলাকা যোগ করুন"
                  : "Add Area"
                : isBanglaMode
                ? "এলাকা সম্পাদনা করুন"
                : "Edit Area"}
            </h2>

            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            <form autoComplete="off" className="grid grid-cols-1 gap-6">
              {/* Name */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-gray-700 text-right pr-4">
                  {isBanglaMode ? "নাম" : "Name"}
                </label>
                <input
                  type="text"
                  name="name"
                  placeholder={isBanglaMode ? "নাম লিখুন" : "Name"}
                  value={newAreaInfo.name}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-full"
                />
              </div>

              {/* Address */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-gray-700 text-right pr-4">
                  {isBanglaMode ? "ঠিকানা" : "Address"}
                </label>
                <input
                  type="text"
                  name="address"
                  placeholder={isBanglaMode ? "ঠিকানা লিখুন" : "Address"}
                  value={newAreaInfo.address}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-full"
                />
              </div>

              {/* Assigned Officer */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-gray-700 text-right pr-4">
                  {isBanglaMode
                    ? "দায়িত্বপ্রাপ্ত কর্মকর্তা"
                    : "Assigned Officer"}
                </label>
                <Select
                  name="assigned_officer"
                  value={operators.find(
                    (op) => op.value === newAreaInfo.assigned_officer
                  )}
                  onChange={(selectedOption) =>
                    setNewAreaInfo((prevState) => ({
                      ...prevState,
                      assigned_officer: selectedOption.value,
                    }))
                  }
                  options={operators}
                  className="w-full"
                  isSearchable
                />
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
                onClick={handleSaveAreaOrUpdate}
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

export default Area;
