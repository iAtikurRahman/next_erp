"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const Designation = () => {
  const [token, setToken] = useState(null);
  const [products, setProducts] = useState([]);
  const [filters, setFilters] = useState({
    product: "",
  });

  const [editProductId, setEditProductId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_designation_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_designation_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [userId, setUserId] = useState(1);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const [requiredFildMessage, setRequiredFildMessage] = useState("");
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "designation");

  const [newProduct, setNewProduct] = useState({
    product_category: "",
    payroll_serial_no: "",
  });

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

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const savedBarMode = localStorage.getItem("isBarMode") === "true";
        const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
        const savedUserId = localStorage.getItem("user_id");
        setIsBarMode(savedBarMode);
        setIsBanglaMode(savedBanglaMode);
        setUserId(savedUserId);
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
      fetchProducts(token, currentPage);
    }
  }, [token, currentPage]);

  const fetchProducts = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/administration/designation", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.products)) {
        setProducts(response.data.products);
        setTotalPages(Math.ceil(response.data.total / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching products:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  };

  const handleAddProduct = () => {
    setNewProduct({
      product_category: "",
      payroll_serial_no: "",
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewProduct((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };
  const handleSaveProduct = async () => {
    if (!newProduct.product_category) {
      setRequiredFildMessage("Product Category Name is required.");
      return;
    }

    setLoading(true);

    try {
      const formData = {
        product: newProduct.product_category,
        payroll_serial_no: newProduct.payroll_serial_no,
        created_by: userId,
        updated_by: userId,
      };

      const url = isAdding
        ? "/api/auth/administration/designation"
        : `/api/auth/administration/designation?id=${editProductId}`;
      const method = isAdding ? "post" : "put";
      // src/app/api/auth/product/package_category

      const response = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        data: formData,
      });

      if (response.status === 200 && response.data.success === true) {
        await fetchProducts(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Designation added successfully!"
            : "Designation updated successfully!"
        );
        setIsModalOpen(false);
        setEditProductId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving Designation:", error);
      setFeedbackMessage(
        `Failed to save Designation: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Are you sure you want to delete this Designation?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/administration/designation?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      await fetchProducts(token, currentPage);
      setFeedbackMessage("Designation deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Designation: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
      // This only for removing filter problem
      handleFilterChange({});
    } finally {
      setLoading(false);
    }
  };

  const handleEditProduct = (product) => {
    setNewProduct({
      product_category: product.product_category,
      payroll_serial_no: product.payroll_serial_no || "",
    });
    setEditProductId(product.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredProducts = products.filter((product) => {
    return (
      !filters.product ||
      product.product.toLowerCase().includes(filters.product.toLowerCase())
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("administration_designation_page", page);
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
          {isBanglaMode ? "পদবী" : "Designation"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filters & Add Button */}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="text"
            name="product"
            placeholder={isBanglaMode ? "পদবী খুঁজুন" : "Search Designation"}
            value={filters.product}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow"
          />
          {canAdd && (
            <button
              onClick={handleAddProduct}
              className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors whitespace-nowrap"
            >
              {isBanglaMode ? "+ পদবী যোগ করুন" : "+ Add Designation"}
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "পদবীর নাম" : "Designation Name"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "পেরোল সিরিয়াল" : "Payroll Serial No"}</th>
                  {(canEdit || canDelete) && (
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-gray-400">
                      {isBanglaMode ? "কোনো ডেটা পাওয়া যায়নি" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product, index) => (
                    <tr key={product.id} className="border-t hover:bg-gray-100 transition-colors">
                      <td className="py-2 px-4">
                        {isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1}
                      </td>
                      <td className="py-2 px-4">{product.product_category || "N/A"}</td>
                      <td className="py-2 px-4">{product.payroll_serial_no || "N/A"}</td>
                      {(canEdit || canDelete) && (
                        <td className="py-2 px-4 text-center">
                          <div className="flex justify-center gap-2">
                            {canEdit && (
                              <button
                                onClick={() => handleEditProduct(product)}
                                className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                                title="Edit"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                  <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                </svg>
                              </button>
                            )}
                            {canDelete && (
                              <button
                                onClick={() => handleDeleteProduct(product.id)}
                                className="p-1 text-red-600 rounded hover:bg-red-100"
                                title="Delete"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Pagination */}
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
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-70 z-50">
          <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md max-h-[85vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 focus:outline-none"
              aria-label="Close Modal"
            >
              ✖
            </button>
            <h2 className="text-3xl font-bold mb-4 text-center text-gray-800">
              {isAdding
                ? isBanglaMode
                  ? "পদবী যোগ করুন"
                  : "Add Designation"
                : isBanglaMode
                ? "পদবী আপডেট করুন"
                : "Update Designation"}
            </h2>

            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            <form autoComplete="off" className="space-y-6">
              <div className="relative">
                <label
                  htmlFor="product_category"
                  className="block text-gray-600 font-medium mb-2"
                >
                  {isBanglaMode ? "পদবী নাম" : "Designation Name"}
                </label>
                <input
                  id="product_category"
                  type="text"
                  name="product_category"
                  value={newProduct.product_category}
                  onChange={handleChange}
                  placeholder={
                    isBanglaMode ? "পদবী নাম লিখুন" : "Designation Name"
                  }
                  className="w-full border border-gray-300 rounded-lg p-3 text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition duration-300"
                />
              </div>
              <div className="relative">
                <label
                  htmlFor="payroll_serial_no"
                  className="block text-gray-600 font-medium mb-2"
                >
                  {isBanglaMode ? "পেরোল সিরিয়াল নম্বর" : "Payroll Serial No"}
                </label>
                <input
                  id="payroll_serial_no"
                  type="text"
                  name="payroll_serial_no"
                  value={newProduct.payroll_serial_no}
                  onChange={handleChange}
                  placeholder={
                    isBanglaMode ? "পেরোল সিরিয়াল নম্বর লিখুন" : "Payroll Serial No"
                  }
                  className="w-full border border-gray-300 rounded-lg p-3 text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition duration-300"
                />
              </div>
            </form>

            <div className="flex justify-end mt-8 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-6 py-3 rounded-lg hover:bg-gray-600 focus:outline-none transition duration-300"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveProduct}
                className="bg-green-500 text-white px-6 py-3 rounded-lg hover:bg-green-600 focus:outline-none transition duration-300"
              >
                {isBanglaMode
                  ? isAdding
                    ? "সংরক্ষণ"
                    : "আপডেট"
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

export default Designation;
