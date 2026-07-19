"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const Office = () => {
  const [officeInfoList, setOfficeInfoList] = useState([]);
  const [filters, setFilters] = useState({
    name: "",
    address: "",
  });
  const [editOfficeId, setEditOfficeId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_office_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_office_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "office");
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
  const [officeInfo, setOfficeInfo] = useState({
    name: "",
    website: "", // Nullable
    picture: "", // Nullable
    phone: "",
    address: "",
    is_main_branch: 0, // Default to 0 (not a main branch)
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
      fetchOffices(token, currentPage);
    }
  }, [token, currentPage]);

  const fetchOffices = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/administration/office", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setOfficeInfoList(response.data.data); // Corrected set offices
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10)); // Use response.data.total
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error("Error fetching Offices:", error.response || error.message);
      setFeedbackMessage("Failed to fetch Offices");
    } finally {
      setLoading(false);
    }
  };

  const handleAddWarehouse = () => {
    setOfficeInfo({
      name: "",
      website: "", // Nullable
      picture: "", // Nullable
      phone: "",
      address: "",
      is_main_branch: 0, // Default to 0 (not a main branch)
      updated_by: userId,
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };
  const handleChange = (e) => {
    const { name, type, checked, value, files } = e.target;

    setOfficeInfo((prevState) => ({
      ...prevState,
      [name]: type === "checkbox" ? Number(checked) : files ? files[0] : value,
    }));
  };

  const handleOfficeSaveOrUpdate = async () => {
    if (!officeInfo.name || !officeInfo.address || !officeInfo.phone) {
      setRequiredFildMessage("Office Name, Address, and Phone are required.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();

      // Append required fields
      formData.append("name", officeInfo.name);
      formData.append("phone", officeInfo.phone);
      formData.append("address", officeInfo.address);
      formData.append("is_main_branch", officeInfo.is_main_branch ? 1 : 0);
      formData.append("updated_by", userId); // Always needed
      formData.append("created_by", userId); // Always needed

      // Append optional fields if they are provided
      if (officeInfo.website) formData.append("website", officeInfo.website);
      if (officeInfo.picture) formData.append("picture", officeInfo.picture);

      // Set request URL and method
      const url = isAdding
        ? "/api/auth/administration/office"
        : `/api/auth/administration/office?id=${editOfficeId}`;

      const method = isAdding ? "post" : "patch"; // Use PATCH for updates

      const resResult = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
        data: formData,
      });

      if (resResult.status === 200 && resResult.data.success) {
        await fetchOffices(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Office added successfully!"
            : "Office updated successfully!"
        );
        setIsModalOpen(false);
        setEditOfficeId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else if (resResult.status === 401) {
        window.alert(`Data not inserted due to token.`);
      } else if (resResult.status === 400) {
        window.alert("Data not iserted due to fild missing");
      } else {
        window.alert("Failde to insert data ", resResult.status);
      }
    } catch (error) {
      console.error("Error saving office:", error);
      setFeedbackMessage(
        `Failed to save office: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteOffice = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/administration/office?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchOffices(token, currentPage);
      setFeedbackMessage("Office deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete office: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOfficeEdited = (office) => {
    setOfficeInfo(office);
    setEditOfficeId(office.id);
    setIsAdding(false);
    setIsModalOpen(true);
    setRequiredFildMessage("");
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredOffice = officeInfoList.filter((office) => {
    const { name, address } = filters;

    return (
      (!name || office.name?.toLowerCase().includes(name.toLowerCase())) &&
      (!address ||
        office.address?.toLowerCase().includes(address.toLowerCase()))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_office_page", page);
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
          {isBanglaMode ? "অফিস তথ্য" : "Office Information"}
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
              value={filters.name}
              onChange={handleFilterChange}
              placeholder={
                isBanglaMode ? "নামের দ্বারা ফিল্টার করুন" : "Filter by Name"
              }
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

            <input
              type="text"
              name="address"
              placeholder={
                isBanglaMode
                  ? "ঠিকানার দ্বারা ফিল্টার করুন"
                  : "Filter by Address"
              }
              value={filters.address}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          {canAdd && <button
            onClick={handleAddWarehouse}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "অফিস যোগ" : "Add Office"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl mx-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-left">
                    {isBanglaMode ? "নাম" : "Name"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-center">
                    {isBanglaMode ? "ঠিকানা" : "Address"}
                  </th>
                  <th className="py-2 px-6 font-semibold text-gray-700 text-right">
                    {isBanglaMode ? "ক্রিয়া" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredOffice.map((office, index) => (
                  <tr
                    key={index}
                    className={`border-t hover:bg-gray-50 ${
                      index % 2 === 0 ? "bg-gray-100" : "bg-white"
                    }`}
                  >
                    <td className="py-2 px-6 text-left text-gray-700">
                      {office?.name || (isBanglaMode ? "অনুপস্থিত" : "N/A")}
                    </td>
                    <td className="py-2 px-6 text-center text-gray-700">
                      {office?.address || (isBanglaMode ? "অনুপস্থিত" : "N/A")}
                    </td>
                    {/* <td className="py-2 px-6 text-center">
                      <div className="flex justify-center gap-x-2">
                        <button
                          onClick={() => handleOfficeEdited(office)}
                          className="bg-yellow-500 hover:bg-yellow-600 text-white text-xs px-3 py-1 rounded-md transition duration-300"
                        >
                          {isBanglaMode ? "আপডেট করুন" : "Update"}
                        </button>
                        <button
                          onClick={() => handleDeleteOffice(office.id)}
                          className="bg-red-500 hover:bg-red-600 text-white text-xs px-3 py-1 rounded-md transition duration-300"
                        >
                          {isBanglaMode ? "মুছে ফেলুন" : "Delete"}
                        </button>
                      </div>
                    </td> */}

                     <td className="py-2 px-4 text-right space-x-1">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() => handleOfficeEdited(office)}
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
                          onClick={() =>  handleDeleteOffice(office.id)}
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

            {/* Pagination Controls */}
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
                  ? "অফিস যোগ করুন"
                  : "Add Office"
                : isBanglaMode
                ? "অফিস আপডেট করুন"
                : "Edit Office"}
            </h2>
            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}
            <form autoComplete="off" className="grid grid-cols-1 gap-6">
              {/* Office Name */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-gray-700 text-right pr-4">
                  {isBanglaMode ? "অফিসের নাম" : "Office Name"}
                </label>
                <input
                  type="text"
                  name="name"
                  placeholder={isBanglaMode ? "অফিসের নাম" : "Office Name"}
                  value={officeInfo.name}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-full"
                />
              </div>

              {/* Picture */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-gray-700 text-right pr-4">
                  {isBanglaMode ? "ছবি" : "Picture"}
                </label>
                <input
                  type="file"
                  name="picture"
                  className="border border-gray-300 rounded p-2 w-full"
                />
              </div>

              {/* Website */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-gray-700 text-right pr-4">
                  {isBanglaMode ? "ওয়েবসাইট" : "Website"}
                </label>
                <input
                  type="url"
                  name="website"
                  placeholder={
                    isBanglaMode ? "https://example.com" : "https://example.com"
                  }
                  value={officeInfo.website}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-full"
                />
              </div>

              {/* Phone */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-gray-700 text-right pr-4">
                  {isBanglaMode ? "ফোন" : "Phone"}
                </label>
                <input
                  type="tel"
                  name="phone"
                  placeholder={isBanglaMode ? "ফোন নম্বর" : "Phone Number"}
                  value={officeInfo.phone}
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
                  placeholder={isBanglaMode ? "ঠিকানা" : "Address"}
                  value={officeInfo.address}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-full"
                />
              </div>

              {/* Is This Main Office */}
              <div className="col-span-1 flex items-center">
                <label className="w-1/3 text-gray-700 text-right pr-4">
                  {isBanglaMode
                    ? "এটি প্রধান অফিস কি?"
                    : "Is This Main Office?"}
                </label>
                <input
                  type="checkbox"
                  name="is_main_branch"
                  checked={officeInfo.is_main_branch === 1} // Ensures it’s treated as boolean
                  onChange={handleChange}
                  className="rounded"
                />
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
              </button>
              <button
                onClick={handleOfficeSaveOrUpdate}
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

export default Office;
