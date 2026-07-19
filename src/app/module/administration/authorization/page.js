"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const Authorization = () => {
  const [erpUsers, setErpUsers] = useState([]);
  const [filters, setFilters] = useState({
    name: "",
    user_name: "",
    area_id: "",
    access_type_id: "",
  });
  const [newErpUser, setNewErpUser] = useState({
    user_id: "",
    access_type_id: "",
    user_name: "",
    password: "",
    status: "",
    updated_by: "",
    created_by: "",
  });
  const [editErpUserId, setEditErpUserId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [modalMessage, setModalMessage] = useState("");
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_authorization_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_authorization_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "authorization");
  const [userId, setUserId] = useState(null);
  // for dropdown users
  const [searchTerm, setSearchTerm] = useState("");
  const [showDropdownUser, setShowDropdownUser] = useState(false);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const saveUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(saveUserId);
  }, []);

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
      fetchAllUsers(token, currentPage);
    }
  }, [token, currentPage, filters]); // Add filters as a dependency

  const fetchAllUsers = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get(
        "/api/auth/administration/authorization",
        {
          params: {
            page: currentPage,
            // Include filter parameters
            name: filters.name,
            user_name: filters.user_name,
            access_type_id: filters.access_type_id,
          },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data && Array.isArray(response.data.users)) {
        if (selectedUser) {
        }
        setErpUsers(response.data.users);
        setTotalPages(Math.ceil(response.data.users[0]?.total / 10));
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

  const handleAddErpUser = () => {
    setNewErpUser({
      user_id: "",
      access_type_id: "",
      user_name: "",
      password: "",
      status: "active",
      updated_by: "",
      created_by: "",
    });
    setSearchTerm(""); // Clear the search term when adding new user
    setSelectedUser(null); // Clear selected user
    setModalMessage("");
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewErpUser((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleSaveErpUser = async () => {
    if (!newErpUser.user_id || !newErpUser.user_name) {
      setFeedbackMessage("User ID and User Name are required.");
      return;
    }

    setLoading(true);

    try {
      // Prepare the data payload
      const data = {
        user_id: newErpUser.user_id,
        access_type_id: newErpUser.access_type_id,
        user_name: newErpUser.user_name,
        password: newErpUser.password,
        status: newErpUser.status,
      };

      // Set created_by and updated_by
      if (isAdding) {
        data.created_by = userId;
        data.updated_by = userId;
      } else {
        data.updated_by = userId;
      }

      const url = isAdding
        ? "/api/auth/administration/authorization"
        : `/api/auth/administration/authorization?id=${editErpUserId}`;
      const method = isAdding ? "post" : "put";

      const resResult = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        data: data,
      });

      if (resResult.status === 200 && resResult.data.success === true) {
        // Refetch products and reset state
        await fetchAllUsers(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding ? "User added successfully!" : "User updated successfully!"
        );
        setIsModalOpen(false);
        setEditErpUserId(null);
        setIsAdding(false);
      } else {
        setModalMessage(resResult.data?.message || "Data not inserted successfully.");
      }
    } catch (error) {
      console.error("Error saving authorization:", error);
      setModalMessage(
        error.response?.data?.message || "Failed to save authorization."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteErpUser = async (id) => {
    if (!window.confirm("Are you sure you want to delete this user?")) return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/administration/authorization?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch data to ensure latest information
      await fetchAllUsers(token, currentPage);
      setFeedbackMessage("User deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete user: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditErpUser = (user) => {
    // Set the user name in the search term
    setSearchTerm(user.full_name || "");

    // Set the user data in the form
    setNewErpUser({
      user_id: user.id || "",
      access_type_id: user.access_type_id || "",
      user_name: user.user_name || "",
      password: user.password || "",
      status: user.status || "",
      updated_by: userId,
      created_by: user.created_by || userId,
    });

    // Store the selected user information
    setSelectedUser({
      id: user.id,
      name: user.full_name,
      owner_name: user.full_name,
    });

    setEditErpUserId(user.id);
    setIsAdding(false);
    setModalMessage("");
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredUsers = erpUsers.filter((erpUser) => {
    const { name, user_name, access_type_id } = filters;

    const normalizedName = String(name || "").trim().toLowerCase();
    const normalizedUserName = String(user_name || "").trim().toLowerCase();
    const normalizedAccessTypeId = String(access_type_id || "").trim();

    const fullName = String(erpUser?.full_name || "").toLowerCase();
    const loginUserName = String(erpUser?.user_name || "").toLowerCase();
    const accessTypeId = String(erpUser?.access_type_id || "");

    return (
      (!normalizedName || fullName.includes(normalizedName)) &&
      (!normalizedUserName || loginUserName.includes(normalizedUserName)) &&
      (!normalizedAccessTypeId || accessTypeId === normalizedAccessTypeId)
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_authorization_page", page);
    setCurrentPage(page);
    fetchAllUsers(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  //--------------------------------------------------------------------------
  // Fetch users (all or filtered by search term)
  const fetchUsers = async (name = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/user", {
          params: { page: 1, no_access: 1, name }, // Filter by search term if provided
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.members)) {
          setUsers(response.data.members);
        }
      } catch (error) {
        console.error("Error fetching users:", error.message);
      }
    }
  };
  // Update these state management functions
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    setShowDropdownUser(true);
    fetchUsers(value);
  };

  const handleSelectCustomer = (user) => {
    setSearchTerm(user.name); // Set the visible text in the input
    setNewErpUser((prevState) => ({
      ...prevState,
      user_id: user.id,
    }));
    setSelectedUser(user); // Store the full user object if needed
    setShowDropdownUser(false); // Close the dropdown
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".customer-dropdown")) {
        setShowDropdownUser(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (showDropdownUser && users.length === 0) {
      fetchUsers();
    }
  }, [showDropdownUser]);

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
          {isBanglaMode ? "অনুমোদন" : "Authorization"}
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
                isBanglaMode ? "নামের দ্বারা ফিল্টার করুন" : "Filter by Name"
              }
              value={filters.name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="user_name"
              placeholder={
                isBanglaMode
                  ? "ইউজার নেম দ্বারা ফিল্টার করুন"
                  : "Filter by User Name"
              }
              value={filters.user_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <select
              name="access_type_id"
              value={filters.access_type_id}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "ইউজার টাইপ দ্বারা ফিল্টার করুন"
                  : "Filter by User Type"}
              </option>
              <option value="" disabled>
                {isBanglaMode ? "একটি নির্বাচন করুন" : "Select One"}
              </option>
              <option value="1">
                {isBanglaMode ? "সুপার অ্যাডমিন" : "Super Admin"}
              </option>
              <option value="2">{isBanglaMode ? "অ্যাডমিন" : "Admin"}</option>
              <option value="3">
                {isBanglaMode ? "ডেস্ক ইউজার" : "Desk User"}
              </option>
              <option value="4">
                {isBanglaMode ? "ডাটা এন্ট্রি অপারেটর" : "Data Entry Operator"}
              </option>
              <option value="5">
                {isBanglaMode ? "ম্যানেজার" : "Manager"}
              </option>
              <option value="6">
                {isBanglaMode ? "অ্যাকাউন্টেন্ট" : "Accountant"}
              </option>
              <option value="7">
                {isBanglaMode ? "এক্সিকিউটিভ" : "Executive"}
              </option>
              <option value="8">
                {isBanglaMode ? "মার্কেটিং ম্যানেজার" : "Marketing Manager"}
              </option>
            </select>
          {canAdd && <button
            onClick={handleAddErpUser}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "ব্যবহারকারী যোগ" : "Add User"}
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
                    {isBanglaMode ? "পূর্ণ নাম" : "Full Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "অ্যাক্সেস" : "Access"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ইউজার নাম" : "User Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পাসওয়ার্ড" : "Password"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((all_users, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {all_users?.full_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">{all_users?.name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">{all_users?.user_name}</td>
                    <td className="py-2 px-4 text-center">{all_users?.password}</td>
                    {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditErpUser(all_users)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteErpUser(all_users.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "ডিলিট" : "Delete"}
                      </button>
                    </td> */}


                     <td className="py-2 px-4 space-x-1 text-right">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() =>handleEditErpUser(all_users)}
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
                          onClick={() => handleDeleteErpUser(all_users.id)}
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
          <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto transition-all duration-300 relative">
            {/* Close Button */}
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-2xl text-red-600 hover:text-gray-800 focus:outline-none"
            >
              &times;
            </button>

            <h2 className="text-3xl font-semibold mb-8 text-center text-gray-800">
              {isAdding
                ? isBanglaMode
                  ? "অনুমোদন যোগ করুন"
                  : "Add Authorization"
                : isBanglaMode
                ? "অনুমোদন সম্পাদনা করুন"
                : "Edit Authorization"}
            </h2>

            {modalMessage && (
              <div className="mb-4 p-3 bg-red-50 border border-red-300 text-red-700 rounded-lg text-sm">
                {modalMessage}
              </div>
            )}

            <form autoComplete="off" className="space-y-6">
              {/* Fixed User Dropdown to match other form fields */}
              <div className="flex items-center space-x-4 relative customer-dropdown">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "ব্যবহারকারী:" : "User:"}
                </label>
                <div className="w-full relative">
                  <input
                    type="text"
                    name="customer_search"
                    value={searchTerm}
                    onChange={handleSearchChange}
                    onFocus={() => setShowDropdownUser(true)}
                    className="w-full border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={
                      isBanglaMode ? "ব্যবহারকারী খোঁজুন..." : "Search users..."
                    }
                    readOnly={!isAdding} // Make read-only in edit mode
                  />
                  {showDropdownUser && isAdding && (
                    <ul className="absolute w-full border rounded-lg p-2 max-h-40 overflow-y-auto bg-white shadow-lg z-10 mt-1">
                      {users.map((customer) => (
                        <li
                          key={customer.id}
                          onClick={() => handleSelectCustomer(customer)}
                          className="p-2 hover:bg-gray-100 cursor-pointer rounded"
                        >
                          {customer.name}
                          {customer.employee_id && ` - ${customer.employee_id}`}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Access Type Dropdown */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "অ্যাক্সেস টাইপ:" : "Access Type:"}
                </label>
                <select
                  name="access_type_id"
                  value={newErpUser.access_type_id}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">
                    {isBanglaMode ? "একটি নির্বাচন করুন" : "Select One"}
                  </option>
                  <option value="1">
                    {isBanglaMode ? "সুপার অ্যাডমিন" : "Super Admin"}
                  </option>
                  <option value="2">
                    {isBanglaMode ? "অ্যাডমিন" : "Admin"}
                  </option>
                  <option value="3">
                    {isBanglaMode ? "ডেস্ক ব্যবহারকারী" : "Desk User"}
                  </option>
                  <option value="4">
                    {isBanglaMode
                      ? "ডেটা এন্ট্রি অপারেটর"
                      : "Data Entry Operator"}
                  </option>
                  <option value="5">
                    {isBanglaMode ? "ম্যানেজার" : "Manager"}
                  </option>
                  <option value="6">
                    {isBanglaMode ? "অ্যাকাউন্টেন্ট" : "Accountant"}
                  </option>
                  <option value="7">
                    {isBanglaMode ? "এক্সিকিউটিভ" : "Executive"}
                  </option>
                  <option value="8">
                    {isBanglaMode ? "মার্কেটিং ম্যানেজার" : "Marketing Manager"}
                  </option>
                </select>
              </div>

              {/* User Name */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "ব্যবহারকারীর নাম:" : "User Name:"}
                </label>
                <input
                  name="user_name"
                  value={newErpUser.user_name}
                  onChange={handleChange}
                  type="text"
                  placeholder={isBanglaMode ? "ব্যবহারকারীর নাম" : "User Name"}
                  className="w-full border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Password */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "পাসওয়ার্ড:" : "Password:"}
                </label>
                <input
                  name="password"
                  value={newErpUser.password}
                  onChange={handleChange}
                  type="text"
                  placeholder={isBanglaMode ? "পাসওয়ার্ড" : "Password"}
                  className="w-full border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Status Dropdown */}
              <div className="flex items-center space-x-4">
                <label className="w-1/3 text-right text-lg text-gray-700">
                  {isBanglaMode ? "স্ট্যাটাস:" : "Status:"}
                </label>
                <select
                  name="status"
                  value={newErpUser.status}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="active">
                    {isBanglaMode ? "অ্যাকটিভ" : "Active"}
                  </option>
                  <option value="inactive">
                    {isBanglaMode ? "নিষ্ক্রিয়" : "Inactive"}
                  </option>
                </select>
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-8 space-x-6">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-gray-500"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveErpUser}
                className="bg-green-500 hover:bg-green-600 text-white px-6 py-3 rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-green-500"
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

export default Authorization;
