"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const Department = () => {
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({ name: "" });
  const [editDepartmentId, setEditDepartmentId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_department_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_department_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "department");
  const [requiredFildMessage, setRequiredFildMessage] = useState("");

  const [newDepartment, setNewDepartment] = useState({ name: "", payroll_serial_no: "" });

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUser = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUser);
  }, []);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data && response.data.token) {
          setToken(response.data.token);
        }
      } catch (error) {
        setFeedbackMessage(`Failed to retrieve authentication token: ${error.message}`);
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (token && currentPage) {
      fetchDepartments(token, currentPage);
    }
  }, [token, currentPage]);

  const fetchDepartments = async (token, page) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/administration/department", {
        params: { page },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && Array.isArray(response.data.data)) {
        console.log("Department data:", response.data.data);
        setDepartments(response.data.data);
        setTotalPages(Math.ceil((response.data.data[0]?.total || 0) / 10));
      } else {
        console.log("Unexpected response:", response.data);
      }
    } catch (error) {
      console.error("Error fetching departments:", error);
      setFeedbackMessage("Failed to fetch departments");
    } finally {
      setLoading(false);
    }
  };

  const handleAddDepartment = () => {
    setNewDepartment({ name: "", payroll_serial_no: "" });
    setIsAdding(true);
    setIsModalOpen(true);
    setRequiredFildMessage("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewDepartment((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveOrUpdate = async () => {
    if (!newDepartment.name.trim()) {
      setRequiredFildMessage("Department Name is required.");
      return;
    }

    setLoading(true);
    try {
      const requestData = {
        name: newDepartment.name,
        payroll_serial_no: newDepartment.payroll_serial_no || null,
        updated_by: userId,
        created_by: userId,
      };

      const url = isAdding
        ? "/api/auth/administration/department"
        : `/api/auth/administration/department?id=${editDepartmentId}`;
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
        await fetchDepartments(token, isAdding ? 1 : currentPage);
        if (isAdding) setCurrentPage(1);
        setFeedbackMessage(
          isAdding ? "Department added successfully!" : "Department updated successfully!"
        );
        setIsModalOpen(false);
        setEditDepartmentId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert("Data not saved successfully.");
      }
    } catch (error) {
      console.error("Error saving department:", error);
      setFeedbackMessage(
        `Failed to save department: ${error.response?.data?.message || "Unknown error"}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDepartment = async (id) => {
    if (!window.confirm(isBanglaMode ? "আপনি কি এই বিভাগটি মুছতে চান?" : "Are you sure you want to delete this department?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/administration/department?id=${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchDepartments(token, currentPage);
      setFeedbackMessage("Department deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete department: ${error.response?.data?.message || "Unknown error"}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditDepartment = (dept) => {
    setNewDepartment({ name: dept.name, payroll_serial_no: dept.payroll_serial_no || "" });
    setEditDepartmentId(dept.id);
    setIsAdding(false);
    setIsModalOpen(true);
    setRequiredFildMessage("");
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredDepartments = departments.filter((dept) => {
    const { name } = filters;
    return !name || dept.name.toLowerCase().includes(name.toLowerCase());
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_department_page", page);
    setCurrentPage(page);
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
          {isBanglaMode ? "বিভাগ ব্যবস্থাপনা" : "Department Management"}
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
            placeholder={isBanglaMode ? "বিভাগের নাম দিয়ে ফিল্টার করুন" : "Filter by Department Name"}
            value={filters.name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          {canAdd && <button
            onClick={handleAddDepartment}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "বিভাগ যোগ করুন" : "Add Department"}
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
                    {isBanglaMode ? "বিভাগের নাম" : "Department Name"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-center">
                    {isBanglaMode ? "পে-রোল সিরিয়াল নং" : "Payroll Serial No"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-right">
                    {isBanglaMode ? "ক্রিয়া" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredDepartments.map((dept, index) => (
                  <tr
                    key={dept.id}
                    className={`border-t hover:bg-gray-50 ${
                      index % 2 === 0 ? "bg-gray-100" : "bg-white"
                    }`}
                  >
                    <td className="py-2 px-6 text-left">
                      {dept?.name || "N/A"}
                    </td>
                    <td className="py-2 px-6 text-center">
                      {dept?.payroll_serial_no || "-"}
                    </td>
                    <td className="py-2 px-4 text-right space-x-1">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() => handleEditDepartment(dept)}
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
                          onClick={() => handleDeleteDepartment(dept.id)}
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
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-md relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-red-500 text-xl font-bold"
            >
              ✖
            </button>
            <h2 className="text-2xl font-bold mb-4 text-center">
              {isBanglaMode
                ? isAdding
                  ? "বিভাগ যোগ করুন"
                  : "বিভাগ সম্পাদনা করুন"
                : isAdding
                ? "Add Department"
                : "Edit Department"}
            </h2>

            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            <form autoComplete="off">
              <div className="flex items-center mb-4">
                <label className="w-1/3 text-right pr-2 whitespace-nowrap">
                  {isBanglaMode ? "বিভাগের নাম:" : "Department Name:"}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  placeholder={isBanglaMode ? "বিভাগের নাম" : "Department Name"}
                  value={newDepartment.name}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-2/3"
                />
              </div>
              <div className="flex items-center mb-4">
                <label className="w-1/3 text-right pr-2 whitespace-nowrap">
                  {isBanglaMode ? "পে-রোল সিরিয়াল নং:" : "Payroll Serial No:"}
                </label>
                <input
                  type="number"
                  name="payroll_serial_no"
                  placeholder={isBanglaMode ? "পে-রোল সিরিয়াল নং" : "Payroll Serial No"}
                  value={newDepartment.payroll_serial_no}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-2/3"
                />
              </div>
            </form>

            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveOrUpdate}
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

export const dynamic = "force-dynamic";

export default Department;
