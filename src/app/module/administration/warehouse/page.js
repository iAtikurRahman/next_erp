"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const AddWareHouse = () => {
  const [warehouses, setWarehouses] = useState([]);
  const [filters, setFilters] = useState({
    warehouse_name: "",
    office_id: "all", // Change initial value to "all" to match dropdown default
  });

  // States for sidebar collapse and dark mode
  const [editWarehouseId, setEditWarehouseId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_warehouse_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_warehouse_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [requiredFildMessage, setRequiredFildMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const [userId, setUserId] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "warehouse");
  const [officeList, setOfficeList] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Run only in the client

    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUser = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUser);
  }, []);

  /**
   * Convert English numbers to Bengali numbers
   * @param {string|number} text - Text containing English numbers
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
    return String(text).replace(
      /[0-9]/g,
      (digit) => englishToBengali[digit] || digit
    );
  };

  const [newWarehose, setNewWarehouse] = useState({
    warehouse_name: "",
    warehouse_row: "",
    warehouse_row_capacity: "",
    office_id: "",
    updated_by: userId,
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
      fetchAllWareHouses(token, currentPage);
    }
  }, [token, currentPage]);

  const fetchAllWareHouses = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/administration/warehouse", {
        params: { action: "warehouses", currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setWarehouses(response.data.data); // Corrected setCustomers
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10)); // Use response.data.total
        console.log("fetched warehouse ", error);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching warehouse:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch warehouse");
    } finally {
      setLoading(false);
    }
  };

  // getting Offices List
  useEffect(() => {
    if (!token) return;

    fetchOffices(token);
  }, [token]);

  const fetchOffices = async (token) => {
    setLoading(true);
    setError(null); // Reset error state
    try {
      const response = await axios.get("/api/auth/administration/warehouse", {
        params: { action: "offices" },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setOfficeList(response.data.data); // Set the offices data
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error("Error fetching offices:", error.response || error.message);
      setError("Failed to fetch offices");
    } finally {
      setLoading(false);
    }
  };

  const handleAddWarehouse = () => {
    setNewWarehouse({
      warehouse_name: "",
      warehouse_row: "",
      warehouse_row_capacity: "",
      office_id: "",
      updated_by: userId,
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewWarehouse((prevState) => ({
      ...prevState,
      [name]: value, // Use the file object if `files` exists
    }));
  };

  const handleSaveOrUpdateWareHouse = async () => {
    // Validate required fields
    if (!newWarehose.warehouse_name || !newWarehose.office_id) {
      setRequiredFildMessage("Warehouse Name and  Office are required.");
      return;
    }

    setLoading(true);

    try {
      // Prepare data as a plain object instead of FormData
      const requestData = {
        warehouse_name: newWarehose.warehouse_name,
        warehouse_row: newWarehose.warehouse_row,
        warehouse_row_capacity: newWarehose.warehouse_row_capacity,
        office_id: newWarehose.office_id,
        updated_by: newWarehose.updated_by,
        created_by: newWarehose.created_by,
      };

      // If adding, set created_by and updated_by to userId
      if (isAdding) {
        requestData.created_by = userId;
        requestData.updated_by = userId;
      } else {
        requestData.updated_by = userId;
      }

      // Determine URL and HTTP method based on the operation
      const url = isAdding
        ? "/api/auth/administration/warehouse"
        : `/api/auth/administration/warehouse?id=${editWarehouseId}`;
      const method = isAdding ? "post" : "put";

      // Make the request using axios with JSON content
      const resResult = await axios({
        method, // HTTP method (GET, POST, PUT, DELETE, etc.)
        url, // The URL you're making the request to
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json", // Set content type to JSON
        },
        data: JSON.stringify(requestData), // Send data as a JSON string
      });

      // Handle the response based on the result
      if (resResult.status === 200 && resResult.data.success === true) {
        // Refetch suppliers and reset state
        await fetchAllWareHouses(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Warehouse added successfully!"
            : "Warehouse updated successfully!"
        );
        setIsModalOpen(false);
        setEditWarehouseId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving Warehouse:", error);
      setFeedbackMessage(
        `Failed to save Warehouse: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteWarehouse = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/administration/warehouse?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchAllWareHouses(token, currentPage);
      setFeedbackMessage("Warehouse deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Warehouse: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditWarehouse = (warehouse) => {
    console.log("warhouse", warehouse);
    setNewWarehouse(warehouse);
    setEditWarehouseId(warehouse.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredWareHouse = warehouses.filter((warehouse) => {
    const { warehouse_name, office_id } = filters;

    // Filter by warehouse name (if filter is not empty)
    const nameMatches =
      !warehouse_name ||
      (warehouse.warehouse_name &&
        warehouse.warehouse_name
          .toLowerCase()
          .includes(warehouse_name.toLowerCase()));

    // Filter by office (if not "all")
    const officeMatches =
      office_id === "all" ||
      (warehouse.office_id && warehouse.office_id.toString() === office_id);

    return nameMatches && officeMatches;
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_warehouse_page", page);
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
  // const officeList = [
  //   { office_id: 1, office_name: "Dhaka" },
  //   { office_id: 2, office_name: "Rajshahi" },
  //   { office_id: 3, office_name: "Khulna" },
  // ];

  // Call fetchOffices when component mounts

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
          {isBanglaMode ? "গুদাম ব্যবস্থাপনা" : "Warehouse Manegment"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="text"
              name="warehouse_name"
              placeholder={
                isBanglaMode
                  ? "গুদামের নাম দ্বারা ফিল্টার করুন"
                  : "Filter by warehouse name"
              }
              value={filters.warehouse_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

            <select
              name="office_id"
              value={filters.office_id}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="all">{isBanglaMode ? "সব" : "All"}</option>
              {officeList && officeList.length > 0 ? (
                officeList.map((office) => (
                  <option
                    className="text-black"
                    key={office.id}
                    value={office.id}
                  >
                    {office.name}
                  </option>
                ))
              ) : (
                <option value="">
                  {isBanglaMode
                    ? "কোন অফিস পাওয়া যায়নি"
                    : "No Offices Available"}
                </option>
              )}
            </select>

          {canAdd && <button
            onClick={handleAddWarehouse}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "গুদাম যোগ করুন" : "Add Warehouse"}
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
                    {isBanglaMode ? "গুদামের নাম" : "Warehouse name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "সারি সংখ্যা" : "Number of row"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode
                      ? "প্রতি সারির ধারণক্ষমতা"
                      : "Per row capacity"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "অফিসের নাম" : "Office Name"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "কর্ম" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredWareHouse.map((warehouse, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {warehouse?.warehouse_name ||
                        (isBanglaMode ? "নেই" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {warehouse?.warehouse_row ||
                        (isBanglaMode ? "নেই" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(warehouse?.warehouse_row_capacity || (isBanglaMode ? "নেই" : "N/A"))
                        : (warehouse?.warehouse_row_capacity || "N/A")
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {warehouse?.office_name || (isBanglaMode ? "নেই" : "N/A")}
                    </td>
                    {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditWarehouse(warehouse)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteWarehouse(warehouse.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "মুছুন" : "Delete"}
                      </button>
                    </td> */}


                     <td className="py-2 px-4 space-x-1 text-right">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() => handleEditWarehouse(warehouse)}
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
                          onClick={() => handleDeleteWarehouse(warehouse.id)}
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
          <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-5xl max-h-[95vh] overflow-y-auto relative">
            {/* Close Button */}
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-red-500 text-xl font-bold"
            >
              ✖
            </button>

            {/* Title */}
            <h2 className="text-2xl mb-4 font-bold text-center">
              {isBanglaMode
                ? isAdding
                  ? "গুদাম যোগ করুন"
                  : "গুদাম সম্পাদনা করুন"
                : isAdding
                ? "Add Warehouse"
                : "Edit Warehouse"}
            </h2>

            {/* Required Field Message */}
            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Warehouse Name */}
              <div className="flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "গুদামের নাম" : "Warehouse Name"}
                  <span className="text-red-500">*</span>:
                </label>
                <input
                  type="text"
                  name="warehouse_name"
                  placeholder={isBanglaMode ? "গুদামের নাম" : "Warehouse Name"}
                  value={newWarehose.warehouse_name}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-3 w-2/3"
                />
              </div>

              {/* Warehouse Row */}
              <div className="flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "সারির সংখ্যা" : "Warehouse Row"}:
                </label>
                <input
                  type="number"
                  name="warehouse_row"
                  placeholder={isBanglaMode ? "সারির সংখ্যা" : "Warehouse Row"}
                  value={newWarehose.warehouse_row}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-3 w-2/3"
                />
              </div>

              {/* Row Capacity */}
              <div className="flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "প্রতি সারির ধারণক্ষমতা" : "Row Capacity"}:
                </label>
                <input
                  type="text"
                  name="warehouse_row_capacity"
                  placeholder={
                    isBanglaMode ? "প্রতি সারির ধারণক্ষমতা" : "Row Capacity"
                  }
                  value={newWarehose.warehouse_row_capacity}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-3 w-2/3"
                />
              </div>

              {/* Office Dropdown */}
              <div className="flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "অফিস" : "Office"}
                  <span className="text-red-500">*</span>:
                </label>
                {loading ? (
                  <div className="w-2/3 text-center">
                    {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
                  </div>
                ) : (
                  <select
                    name="office_id"
                    value={newWarehose.office_id || ""}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-3 w-2/3"
                  >
                    <option value="">
                      {isBanglaMode ? "অফিস নির্বাচন করুন" : "Select Office"}
                    </option>
                    {officeList && officeList.length > 0 ? (
                      officeList.map((office) => (
                        <option
                          className="text-black"
                          key={office.id}
                          value={office.id}
                        >
                          {office.name}
                        </option>
                      ))
                    ) : (
                      <option value="">
                        {isBanglaMode
                          ? "কোনো অফিস নেই"
                          : "No Offices Available"}
                      </option>
                    )}
                  </select>
                )}
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-6 py-3 rounded"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveOrUpdateWareHouse}
                className="bg-green-500 text-white px-6 py-3 rounded"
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

export default AddWareHouse;
