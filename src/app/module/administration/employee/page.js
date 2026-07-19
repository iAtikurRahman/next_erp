"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import Select from "react-select";
import { useModulePermissions } from "../../../_components/PermissionsContext";
const Administration = () => {
  const [designations, setDesignations] = useState([]);
  const [offices, setOffices] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);
  const [administrators, setadministrators] = useState([]);
  const [filters, setFilters] = useState({
    name: "",
    phone: "",
    designation: "",
    department_id: "",
    office_id: "",
    is_active: "",
  });
  const [newAdministrator, setNewAdministrator] = useState({
    employee_id: "",
    // access_role: "",
    name: "",
    // email: "",
    password: "",
    phone: "",
    alternative_phone: "",
    emergency_number: "",
    office_id: "",
    department_id: "",
    designation: "",
    salary: "",
    joining_date: "",
    // division: "",
    // district: "",
    // thana: "",
    // country: "",
    address: "",
    dob: "",
    nid: "",
    // marital_status: "",
    bb_routing_no: "",
    bank_account_name: "",
    bank_account_no: "",
    is_active: "",
    is_deleted: 0,
    updated_by: "",
    created_by: "",
  });
  // States for sidebar collapse and dark mode
  const [editAdminId, setEditAdminId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_employee_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_employee_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "employee");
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
      fetchAdministrators(token, currentPage);
    }
  }, [token, currentPage]);

  const fetchAdministrators = async (token, currentPage, currentFilters = filters) => {
    setLoading(true);
    try {
      const params = { page: currentPage };
      if (currentFilters.name) params.name = currentFilters.name;
      if (currentFilters.phone) params.phone = currentFilters.phone;
      if (currentFilters.designation) params.designation = currentFilters.designation;
      if (currentFilters.department_id) params.department_id = currentFilters.department_id;
      if (currentFilters.office_id) params.office_id = currentFilters.office_id;
      if (currentFilters.is_active) params.is_active = currentFilters.is_active;

      const response = await axios.get("/api/auth/user/", {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.members)) {
        setadministrators(response.data.members); // Corrected setCustomers
        setTotalPages(Math.ceil(response.data.members[0]?.total / 10)); // Use response.data.total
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

  useEffect(() => {
    if (token && currentPage) {
      fetchDesignations(token);
      fetchOffices(token);
      fetchDepartmentsList(token);
    }
  }, [token]);

  const fetchOffices = async (token) => {
    try {
      const response = await axios.get("/api/auth/administration/warehouse", {
        params: { action: "offices" },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.data)) {
        setOffices(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching offices:", error);
    }
  };

  const fetchDepartmentsList = async (token) => {
    try {
      const response = await axios.get("/api/auth/administration/department", {
        params: { limit: 100 },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.data)) {
        setDepartmentsList(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching departments:", error);
    }
  };

  const fetchDesignations = async (token) => {
    try {
      const response = await axios.get("/api/auth/user", {
        params: { route: "designations" },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.designations)) {
        setDesignations(response.data.designations);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching designations:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch designations");
    }
  };
  const fetchLatestEmployeeId = async (token) => {
    try {
      const response = await axios.get("/api/auth/user/user_id", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && response.data.latestId) {
        const latestId = response.data.latestId;
        console.log("Latest ID:", latestId);
        const latestIdString = String(latestId);

        // Keep existing prefix and increment only trailing numeric part.
        const match = latestIdString.match(/^(.*?)(\d+)$/);
        if (match) {
          const prefix = match[1];
          const numericPart = match[2];
          const nextNumber = String(Number(numericPart) + 1).padStart(
            numericPart.length,
            "0"
          );
          return `${prefix}${nextNumber}`;
        }

        // Fallback if latestId has no numeric suffix.
        return `${latestIdString}01`;
      } else {
        console.warn("Unexpected response format:", response.data);
        return "01"; // Default to "01" if no latest ID is found
      }
    } catch (error) {
      console.error(
        "Error fetching latest employee ID:",
        error.response || error.message
      );
      return "01"; // Default to "01" in case of error
    }
  };
  const handleAddAdmin = async () => {
    const nextEmployeeId = await fetchLatestEmployeeId(token);
    setNewAdministrator({
      employee_id: nextEmployeeId,
      // access_role: "",
      name: "",
      // email: "",
      password: "",
      phone: "",
      alternative_phone: "",
      emergency_number: "",
      designation: "",
      salary: "",
      joining_date: "",
      // division: "",
      // district: "",
      // thana: "",
      // country: "",
      address: "",
      dob: "",
      nid: "",
      // marital_status: "",
      bb_routing_no: "",
      bank_account_name: "",
      bank_account_no: "",
      is_active: "",
      is_deleted: 0,
      updated_by: userId,
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewAdministrator((prevState) => ({
      ...prevState,
      [name]: value, // Use the file object if `files` exists
    }));
  };

  const handleSaveAdmin = async () => {
    setLoading(true);

    try {
      const normalizedName = String(newAdministrator.name || "").trim();
      const normalizedPhone = String(newAdministrator.phone || "").trim();
      const normalizedDesignation = String(
        newAdministrator.designation || ""
      ).trim();
      const normalizedOfficeId = String(
        newAdministrator.office_id || ""
      ).trim();
      const normalizedDepartmentId = String(
        newAdministrator.department_id || ""
      ).trim();
      const normalizedJoiningDate = String(
        newAdministrator.joining_date || ""
      ).trim();

      // Check for required fields
      if (
        !normalizedName ||
        !normalizedPhone ||
        !normalizedDesignation ||
        !normalizedOfficeId ||
        !normalizedDepartmentId ||
        !normalizedJoiningDate
      ) {
        setRequiredFildMessage(
          "Please fill in all required fields: Name, Phone, Office, Department, Designation, Joining Date."
        );
        setLoading(false);
        return;
      }

      const data = {
        employee_id: newAdministrator.employee_id,
        name: normalizedName,
        phone: normalizedPhone,
        alternative_phone: newAdministrator.alternative_phone,
        emergency_number: newAdministrator.emergency_number,
        designation: Number(normalizedDesignation),
        office_id: Number(normalizedOfficeId),
        department_id: Number(normalizedDepartmentId),
        salary: newAdministrator.salary,
        joining_date: normalizedJoiningDate,
        address: newAdministrator.address,
        dob: newAdministrator.dob,
        nid: newAdministrator.nid,
        bb_routing_no: newAdministrator.bb_routing_no,
        bank_account_name: newAdministrator.bank_account_name,
        bank_account_no: newAdministrator.bank_account_no,
        is_active: newAdministrator.is_active,
        is_deleted: newAdministrator.is_deleted,
        updated_by: newAdministrator.updated_by,
        created_by: newAdministrator.created_by,
      };
      if (isAdding) {
        data.created_by = userId;
        data.updated_by = userId;
      } else {
        data.updated_by = userId;
      }

      console.log("Data to save:", data);

      const url = isAdding
        ? "/api/auth/user"
        : `/api/auth/user?id=${editAdminId}`;
      const method = isAdding ? "post" : "put";

      let requestData = data;
      let requestHeaders = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      };

      // PUT endpoint reads req.formData(), so send multipart form data for edit.
      if (!isAdding) {
        const formData = new FormData();
        Object.entries(data).forEach(([key, value]) => {
          formData.append(key, value ?? "");
        });
        requestData = formData;
        requestHeaders = {
          Authorization: `Bearer ${token}`,
        };
      }

      const resResult = await axios({
        method,
        url,
        headers: requestHeaders,
        data: requestData,
      });

      if (resResult.status === 200 && resResult.data.success === true) {
        // Refetch products and reset state
        await fetchAdministrators(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding ? "User added successfully!" : "User updated successfully!"
        );
        setIsModalOpen(false);
        setEditAdminId(null);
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

  const handleDeleteAdmin = async (id) => {
    if (!window.confirm("Are you sure you want to delete this admin?")) return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/user?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchAdministrators(token, currentPage);
      setFeedbackMessage("Admin deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete admin: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditAdmin = (employee) => {
    console.log("employee", employee);
    setNewAdministrator(employee);
    setEditAdminId(employee.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    const newFilters = { ...filters, [e.target.name]: e.target.value };
    setFilters(newFilters);
    setCurrentPage(1);
    fetchAdministrators(token, 1, newFilters);
  };

  const filteredUsers = administrators;

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_employee_page", page);
    setCurrentPage(page);
    fetchAdministrators(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleDesignationChange = (selectedOption) => {
    console.log("selectedOption", selectedOption.value);
    setNewAdministrator((prevState) => ({
      ...prevState,
      designation: selectedOption ? selectedOption.value : "",
    }));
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
          {isBanglaMode ? "কর্মচারী ব্যবস্থাপনা" : "Employee Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="text"
              name="name"
              placeholder={
                isBanglaMode ? "নামের মাধ্যমে ফিল্টার করুন" : "Filter by Name"
              }
              value={filters.name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <select
              name="designation"
              value={filters.designation}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "পদবী দ্বারা ফিল্টার করুন"
                  : "Filter by Designation"}
              </option>
              {designations.map((designation) => (
                <option key={designation.id} value={designation.id}>
                  {designation.name}
                </option>
              ))}
            </select>
            <select
              name="department_id"
              value={filters.department_id}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "বিভাগ দ্বারা ফিল্টার করুন"
                  : "Filter by Department"}
              </option>
              {departmentsList.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
            <select
              name="office_id"
              value={filters.office_id}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "অফিস দ্বারা ফিল্টার করুন"
                  : "Filter by Office"}
              </option>
              {offices.map((office) => (
                <option key={office.id} value={office.id}>
                  {office.name}
                </option>
              ))}
            </select>
            <select
              name="is_active"
              value={filters.is_active}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "স্ট্যাটাস দ্বারা ফিল্টার করুন"
                  : "Filter by Status"}
              </option>
              <option value="1">{isBanglaMode ? "সক্রিয়" : "Active"}</option>
              <option value="0">
                {isBanglaMode ? "নিষ্ক্রিয়" : "Inactive"}
              </option>
            </select>
          {canAdd && <button
            onClick={handleAddAdmin}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "নতুন কর্মচারী যোগ করুন" : "Add Employee"}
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
                    {isBanglaMode ? "নাম" : "Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ফোন" : "Phone"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পদবী" : "Designation"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বিভাগ" : "Department"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "অফিস" : "Office"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বেতন" : "Salary"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "স্ট্যাটাস" : "Status"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "ক্রিয়া" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((employee, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">{employee?.name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(employee?.phone || "N/A")
                        : (employee?.phone || "N/A")
                      }
                    </td>
                    <td className="py-2 px-4 text-center">{employee?.designation_name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">{employee?.department_name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">{employee?.office_name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode
                        ? convertToBengaliNumbers(employee?.salary || "N/A")
                        : (employee?.salary || "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {String(employee?.is_active) === "1"
                        ? isBanglaMode
                          ? "সক্রিয়"
                          : "Active"
                        : isBanglaMode
                        ? "নিষ্ক্রিয়"
                        : "Inactive"}
                    </td>

                    <td className="py-2 px-4 space-x-1 text-right">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() => handleEditAdmin(employee)}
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
                          onClick={() => handleDeleteAdmin(employee.id)}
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
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-7xl max-h-[90vh] overflow-y-auto relative">
            {/* Close Button */}
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-red-500 text-xl font-bold"
            >
              ✖
            </button>
            <h2 className="text-2xl font-bold mb-4 text-center">
              {isAdding ? "Add Employee" : "Edit Employee"}
            </h2>
            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}
<form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4">
  {[
    {
      name: "employee_id",
      label: isBanglaMode ? "কর্মচারী আইডি:" : "Employee ID:",
      placeholder: isBanglaMode ? "কর্মচারী আইডি" : "Employee ID",
      readOnly: true,
    },
    {
      name: "name",
      label: isBanglaMode ? "নাম:" : "Name:",
      required: true,
    },
    {
      name: "phone",
      label: isBanglaMode ? "ফোন:" : "Phone:",
      required: true,
    },
    {
      name: "alternative_phone",
      label: isBanglaMode ? "বিকল্প ফোন:" : "Alternative Phone:",
    },
    {
      name: "emergency_number",
      label: isBanglaMode ? "জরুরি নম্বর:" : "Emergency Number:",
    },
    {
      name: "salary",
      label: isBanglaMode ? "বেতন:" : "Salary:",
      type: "number",
    },
    {
      name: "address",
      label: isBanglaMode ? "ঠিকানা:" : "Address:",
    },
    {
      name: "joining_date",
      label: isBanglaMode ? "যোগদানের তারিখ:" : "Joining Date:",
      required: true,
      type: "date",
      value: newAdministrator.joining_date
        ? new Date(newAdministrator.joining_date).toISOString().split("T")[0]
        : "",
    },
    {
      name: "dob",
      label: isBanglaMode ? "জন্ম তারিখ:" : "Date of Birth:",
      type: "date",
      value: newAdministrator.dob
        ? new Date(newAdministrator.dob).toISOString().split("T")[0]
        : "",
    },
    {
      name: "nid",
      label: isBanglaMode ? "এনআইডি:" : "NID:",
    },
    {
      name: "bank_account_no",
      label: isBanglaMode
        ? "ব্যাংক অ্যাকাউন্ট নম্বর:"
        : "Bank Account No:",
    },
    {
      name: "bb_routing_no",
      label: isBanglaMode
        ? "ব্যাংক রাউটিং নম্বর:"
        : "Bank Routing No:",
    },
    {
      name: "bank_account_name",
      label: isBanglaMode
        ? "ব্যাংক অ্যাকাউন্টের নাম:"
        : "Bank Account Name:",
    },
  ].map((field, idx) => (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2" key={idx}>
      <label className="sm:w-1/3 text-sm text-gray-700 text-left sm:text-right">
        {field.label}
        {field.required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={field.type || "text"}
        name={field.name}
        value={
          typeof field.value !== "undefined"
            ? field.value
            : newAdministrator[field.name]
        }
        onChange={handleChange}
        placeholder={field.placeholder || field.label}
        className="border border-gray-300 rounded w-full h-9 px-2 text-sm"
        readOnly={field.readOnly || false}
      />
    </div>
  ))}

  {/* Office */}
  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
    <label className="sm:w-1/3 text-sm text-gray-700 text-left sm:text-right">
      {isBanglaMode ? "অফিস:" : "Office:"}
      <span className="text-red-500">*</span>
    </label>
    <Select
      name="office_id"
      value={
        offices.find((o) => o.id === Number(newAdministrator.office_id))
          ? {
              value: Number(newAdministrator.office_id),
              label: offices.find((o) => o.id === Number(newAdministrator.office_id))?.name || "",
            }
          : null
      }
      onChange={(selectedOption) => {
        setNewAdministrator((prev) => ({
          ...prev,
          office_id: selectedOption ? selectedOption.value : "",
        }));
      }}
      options={offices.map((o) => ({ value: o.id, label: o.name }))}
      styles={{
        control: (base) => ({ ...base, height: "36px", minHeight: "36px", fontSize: "0.875rem", paddingLeft: "4px" }),
        indicatorsContainer: (base) => ({ ...base, height: "36px" }),
        valueContainer: (base) => ({ ...base, padding: "0 4px" }),
      }}
      className="w-full text-sm"
      placeholder={isBanglaMode ? "অফিস নির্বাচন করুন" : "Select Office"}
      isClearable
    />
  </div>

  {/* Department */}
  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
    <label className="sm:w-1/3 text-sm text-gray-700 text-left sm:text-right">
      {isBanglaMode ? "বিভাগ:" : "Department:"}
      <span className="text-red-500">*</span>
    </label>
    <Select
      name="department_id"
      value={
        departmentsList.find((d) => d.id === Number(newAdministrator.department_id))
          ? {
              value: Number(newAdministrator.department_id),
              label: departmentsList.find((d) => d.id === Number(newAdministrator.department_id))?.name || "",
            }
          : null
      }
      onChange={(selectedOption) => {
        setNewAdministrator((prev) => ({
          ...prev,
          department_id: selectedOption ? selectedOption.value : "",
        }));
      }}
      options={departmentsList.map((d) => ({ value: d.id, label: d.name }))}
      styles={{
        control: (base) => ({ ...base, height: "36px", minHeight: "36px", fontSize: "0.875rem", paddingLeft: "4px" }),
        indicatorsContainer: (base) => ({ ...base, height: "36px" }),
        valueContainer: (base) => ({ ...base, padding: "0 4px" }),
      }}
      className="w-full text-sm"
      placeholder={isBanglaMode ? "বিভাগ নির্বাচন করুন" : "Select Department"}
      isClearable
    />
  </div>

  {/* Designation */}
  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
    <label className="sm:w-1/3 text-sm text-gray-700 text-left sm:text-right">
      {isBanglaMode ? "পদবী:" : "Designation:"}
      <span className="text-red-500">*</span>
    </label>
    <Select
      name="designation"
      value={
        designations.find((d) => d.id === Number(newAdministrator.designation))
          ? {
              value: Number(newAdministrator.designation),
              label:
                designations.find(
                  (d) => d.id === Number(newAdministrator.designation)
                )?.name || "",
            }
          : null
      }
      onChange={handleDesignationChange}
      options={designations.map((d) => ({
        value: d.id,
        label: d.name,
      }))}
      styles={{
        control: (base) => ({
          ...base,
          height: "36px",
          minHeight: "36px",
          fontSize: "0.875rem",
          paddingLeft: "4px",
        }),
        indicatorsContainer: (base) => ({
          ...base,
          height: "36px",
        }),
        valueContainer: (base) => ({
          ...base,
          padding: "0 4px",
        }),
      }}
      className="w-full text-sm"
      placeholder={isBanglaMode ? "পদবী নির্বাচন করুন" : "Select Designation"}
      isClearable
    />
  </div>

  {/* Status */}
  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
    <label className="sm:w-1/3 text-sm text-gray-700 text-left sm:text-right">
      {isBanglaMode ? "স্ট্যাটাস:" : "Status:"}
    </label>
    <select
      name="is_active"
      value={newAdministrator.is_active}
      onChange={handleChange}
      className="border border-gray-300 rounded w-full h-9 px-2 text-sm"
    >
      <option value="">
        {isBanglaMode ? "স্ট্যাটাস নির্বাচন করুন" : "Status"}
      </option>
      <option value="1">{isBanglaMode ? "সক্রিয়" : "Active"}</option>
      <option value="0">{isBanglaMode ? "নিষ্ক্রিয়" : "Inactive"}</option>
    </select>
  </div>
</form>



            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveAdmin}
                className="bg-green-500 text-white px-4 py-2 rounded"
              >
                {isAdding ? "Save" : "Update"}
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

export default Administration;
