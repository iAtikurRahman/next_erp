"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import Select from "react-select";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const Factory = () => {
  const [factory, setFactory] = useState([]);
  const [filters, setFilters] = useState({
    name: "",
    office_id: "",
    type: "",
    operator_id: "",
  });
  // States for sidebar collapse and dark mode
  const [editFactoryId, setEditFactoryId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_factory_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_factory_page");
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
  const [userId, setUserId] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "factory");
  const [officeOptions, setOfficeOptions] = useState([]);
  const [operatorOptions, setOperatorOptions] = useState([]);
  const [error, setError] = useState("");
  const [requiredFildMessage, setRequiredFildMessage] = useState("");

  useEffect(() => {
    // Run only in the client
    console.log(error);
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUser = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUser);
  }, []);

  const [newFactory, setNewFactory] = useState({
    name: "",
    office_id: "",
    type: "",
    operator_id: "",
    capacity: "",
    status: "active",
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
      fetchFactories(token, currentPage);
    }
  }, [token, currentPage]);

  const fetchFactories = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/supplier/factory", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setFactory(response.data.data); // Corrected setCustomers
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
  // getting Offices List
  useEffect(() => {
    console.log("useEffect triggered, token:", token);
    if (!token) return;
    console.log("Fetching data now...");
    fetchOffices(token);
  }, [token]);

  const fetchOffices = async (token) => {
    console.log("call the fn");
    setLoading(true);
    setError(null); // Reset error state
    try {
      const response = await axios.get("/api/auth/administration/warehouse", {
        params: { action: "offices" },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      console.log("all data", response.data);

      if (response.data && Array.isArray(response.data.data)) {
        const options = response.data.data.map((office) => ({
          value: office.id,
          label: office.name,
        }));
        setOfficeOptions(options); // Set the offices data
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

  // Fetch the operator data
  useEffect(() => {
    if (!token) return;
    fetchOperators(token);
  }, [token]);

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
        const options = response.data.data.map((operator) => ({
          value: operator.id,
          label: operator.name,
        }));
        setOperatorOptions(options); // Set the operators data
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

  const handleAddFactory = () => {
    setNewFactory({
      name: "",
      office_id: "",
      type: "",
      operator_id: "",
      capacity: "",
      status: "active",
      updated_by: userId,
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };
  const handleChange = (e) => {
    const { name, value } = e.target ? e.target : e;
    setNewFactory((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };
  const handleSelectChange = (selectedOption, actionMeta) => {
    const { name } = actionMeta;
    setNewFactory((prevState) => ({
      ...prevState,
      [name]: selectedOption ? selectedOption.value : "",
    }));
  };

  const handleSaveOrUpdateFactory = async () => {
    // Validate required fields
    if (
      !newFactory.name ||
      !newFactory.status ||
      !newFactory.office_id ||
      !newFactory.operator_id
    ) {
      setRequiredFildMessage(
        "Factory Name, Factory Status, Office, and Operator are required."
      );
      return;
    }

    setLoading(true);

    try {
      // Prepare data as a plain object instead of FormData
      const requestData = {
        name: newFactory.name,
        office_id: newFactory.office_id,
        type: newFactory.type,
        operator_id: newFactory.operator_id,
        capacity: newFactory.capacity,
        status: newFactory.status,
        updated_by: newFactory.updated_by,
        created_by: newFactory.created_by,
      };

      // If adding, set created_by and updated_by to userId
      if (isAdding) {
        requestData.created_by = userId;
        requestData.updated_by = userId;
      } else {
        requestData.updated_by = userId;
      }

      // Determine URL and HTTP method based on the operation

      console.log("factory json ", requestData);
      const url = isAdding
        ? "/api/auth/administration/factory"
        : `/api/auth/administration/factory?id=${editFactoryId}`;
      const method = isAdding ? "post" : "patch";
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
      console.log("resResult", resResult.data);
      if (resResult.status === 200 && resResult.data.success === true) {
        // Refetch factories and reset state
        await fetchFactories(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Factory added successfully!"
            : "Factory updated successfully!"
        );
        setIsModalOpen(false);
        setEditFactoryId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving Factory:", error);
      setFeedbackMessage(
        `Failed to save Factory: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFactory = async (id) => {
    if (!window.confirm("Are you sure you want to delete this Factory?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/supplier/factory?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchFactories(token, currentPage);
      setFeedbackMessage("Factory deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Factory: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditFactory = (factory) => {
    setNewFactory(factory);
    setEditFactoryId(factory.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredFactory = factory.filter((factory) => {
    console.log("factory data", factory);
    const { name, office_id, type, operator_id } = filters;

    console.log("filters", filters);

    // Convert `office_id` and `operator_id` to numbers before comparison
    const filterOfficeId = office_id ? Number(office_id) : null;
    const filterOperatorId = operator_id ? Number(operator_id) : null;

    return (
      // Filter by name (case-insensitive)
      (!name || factory.name.toLowerCase().includes(name.toLowerCase())) &&
      // Filter by office_id (make sure both values are numbers for comparison)
      (!filterOfficeId || factory.office_id === filterOfficeId) &&
      // Filter by type (if type is provided and exists in factory)
      (!type ||
        (factory.type &&
          factory.type.toLowerCase().includes(type.toLowerCase()))) &&
      // Filter by operator_id (make sure both values are numbers for comparison)
      (!filterOperatorId || factory.operator_id === filterOperatorId)
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_factory_page", page);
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
          {isBanglaMode ? "কারখানা ব্যবস্থাপনা" : "Factory Manegment"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            {/* Factory Name Filter */}
            <input
              type="text"
              name="name"
              placeholder={
                isBanglaMode
                  ? "কারখানার নাম দিয়ে ফিল্টার করুন"
                  : "Filter by Factory Name"
              }
              value={filters.name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

            {/* Office Dropdown Filter */}
            <select
              name="office_id"
              value={filters.office_id}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode ? "সকল অফিস" : "All Offices"}
              </option>
              {officeOptions.map((office) => (
                <option key={office.value} value={office.value}>
                  {isBanglaMode
                    ? office.label_bn || office.label
                    : office.label}
                </option>
              ))}
            </select>

            {/* Type Filter */}
            <input
              type="text"
              name="type"
              placeholder={
                isBanglaMode
                  ? "কারখানার ধরন দিয়ে ফিল্টার করুন"
                  : "Filter by Factory Type"
              }
              value={filters.type}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

            {/* Operator Dropdown Filter */}
            <select
              name="operator_id"
              value={filters.operator_id}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode ? "সকল অপারেটর" : "All Operators"}
              </option>
              {operatorOptions.map((operator) => (
                <option key={operator.value} value={operator.value}>
                  {isBanglaMode
                    ? operator.label_bn || operator.label
                    : operator.label}
                </option>
              ))}
            </select>

          {/* Add Factory Button */}
          {canAdd && <button
            onClick={handleAddFactory}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "কারখানা যোগ করুন" : "Add Factory"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-left">
                    {isBanglaMode ? "কারখানার নাম" : "Factory Name"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-center">
                    {isBanglaMode ? "অফিসের নাম" : "Office Name"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-center">
                    {isBanglaMode ? "অপারেটরের নাম" : "Operator Name"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-center">
                    {isBanglaMode ? "ধরণ" : "Type"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-right">
                    {isBanglaMode ? "ক্রিয়া" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredFactory.map((factory, index) => (
                  <tr
                    key={index}
                    className={`border-t hover:bg-gray-50 ${
                      index % 2 === 0 ? "bg-gray-100" : "bg-white"
                    }`}
                  >
                    <td className="py-2 px-6 text-left">
                      {factory?.name || "N/A"}
                    </td>
                    <td className="py-2 px-6 text-center">
                      {factory?.office_name || "N/A"}
                    </td>
                    <td className="py-2 px-6 text-center">
                      {factory?.operator_name || "N/A"}
                    </td>
                    <td className="py-2 px-6 text-center">
                      {factory?.type || "N/A"}
                    </td>
                    {/* <td className="py-2 px-6 text-left">
                      <div className="flex justify-center gap-x-2">
                        <button
                          onClick={() => handleEditFactory(factory)}
                          className="bg-yellow-500 text-white px-3 py-1 text-sm rounded-md transition hover:bg-yellow-600"
                        >
                          {isBanglaMode ? "আপডেট করুন" : "Update"}
                        </button>
                        <button
                          onClick={() => handleDeleteFactory(factory.id)}
                          className="bg-red-500 text-white px-3 py-1 text-sm rounded-md transition hover:bg-red-600"
                        >
                          {isBanglaMode ? "মুছে ফেলুন" : "Delete"}
                        </button>
                      </div>
                    </td> */}


                     <td className="py-2 px-4 text-right space-x-1">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() =>  handleEditFactory(factory)}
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
                          onClick={() => handleDeleteFactory(factory.id)}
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
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto relative">
            {/* Close Button */}
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-red-500 text-xl font-bold"
            >
              ✖
            </button>
            <h2 className="text-2xl font-bold mb-4 text-center">
              {isBanglaMode
                ? isAdding
                  ? "কারখানা যোগ করুন"
                  : "কারখানা সম্পাদনা করুন"
                : isAdding
                ? "Add Factory"
                : "Edit Factory"}
            </h2>

            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Factory Name */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "কারখানার নাম:" : "Factory Name:"}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  placeholder={isBanglaMode ? "কারখানার নাম" : "Factory Name"}
                  value={newFactory.name}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-2/3"
                />
              </div>

              {/* Office Dropdown */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "অফিস:" : "Office:"}
                  <span className="text-red-500">*</span>
                </label>
                <div className="w-2/3">
                  {loading ? (
                    <div className="w-2/3 text-center">
                      {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
                    </div>
                  ) : (
                    <Select
                      name="office_id"
                      value={officeOptions.find(
                        (option) => option.value === newFactory.office_id
                      )}
                      onChange={handleSelectChange}
                      options={officeOptions.map((option) => ({
                        ...option,
                        label: isBanglaMode
                          ? option.label_bn || option.label
                          : option.label,
                      }))}
                      placeholder={
                        isBanglaMode ? "অফিস নির্বাচন করুন" : "Select Office"
                      }
                      isClearable
                      className="w-full"
                    />
                  )}
                </div>
              </div>

              {/* Type */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "ধরন:" : "Type:"}
                </label>
                <input
                  type="text"
                  name="type"
                  placeholder={isBanglaMode ? "কারখানার ধরন" : "Type"}
                  value={newFactory.type}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-2/3"
                />
              </div>

              {/* Operator Dropdown */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "অপারেটর:" : "Operator:"}
                  <span className="text-red-500">*</span>
                </label>
                <div className="w-2/3">
                  {loading ? (
                    <div className="w-2/3 text-center">
                      {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
                    </div>
                  ) : (
                    <Select
                      name="operator_id"
                      value={operatorOptions.find(
                        (option) => option.value === newFactory.operator_id
                      )}
                      onChange={handleSelectChange}
                      options={operatorOptions.map((option) => ({
                        ...option,
                        label: isBanglaMode
                          ? option.label_bn || option.label
                          : option.label,
                      }))}
                      placeholder={
                        isBanglaMode
                          ? "অপারেটর নির্বাচন করুন"
                          : "Select Operator"
                      }
                      isClearable
                      className="w-full"
                    />
                  )}
                </div>
              </div>

              {/* Capacity */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "ক্ষমতা:" : "Capacity:"}
                </label>
                <input
                  type="number"
                  name="capacity"
                  placeholder={isBanglaMode ? "কারখানার ক্ষমতা" : "Capacity"}
                  value={newFactory.capacity}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-2/3"
                />
              </div>

              {/* Status */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-right pr-2">
                  {isBanglaMode ? "স্ট্যাটাস:" : "Status:"}
                  <span className="text-red-500">*</span>
                </label>
                <select
                  name="status"
                  value={newFactory.status}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-2/3"
                >
                  <option value="active">
                    {isBanglaMode ? "সক্রিয়" : "Active"}
                  </option>
                  <option value="inactive">
                    {isBanglaMode ? "নিষ্ক্রিয়" : "Inactive"}
                  </option>
                </select>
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
                onClick={handleSaveOrUpdateFactory}
                className="bg-green-500 text-white px-4 py-2 rounded"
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

export default Factory;
