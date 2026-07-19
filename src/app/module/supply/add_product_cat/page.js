"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const resolveImageUrl = (imagePath) => {
  if (!imagePath) return "";

  const normalized = String(imagePath).trim().replace(/\\/g, "/");

  if (
    normalized.startsWith("http://") ||
    normalized.startsWith("https://") ||
    normalized.startsWith("data:") ||
    normalized.startsWith("blob:")
  ) {
    return normalized;
  }

  if (normalized.startsWith("/")) return normalized;

  if (normalized.startsWith("public/")) {
    return `/${normalized.replace(/^public\//, "")}`;
  }

  if (normalized.startsWith("uploads/")) return `/${normalized}`;

  return `/uploads/${normalized}`;
};

const AddProductCategory = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [filters, setFilters] = useState({
    product_id: "",
    product_name: "",
  });
  const [newProductCat, setNewProductCat] = useState({
    supply_product_name: "",
    supply_product_image: "",
    updated_by: "",
    created_by: "",
  });
  // States for sidebar collapse and dark mode
  const [editSupplierId, setEditSupplierId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("supply_add_product_cat_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("supply_add_product_cat_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("supply", "add_product_cat");
  const [userId, setUserId] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const seveUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(seveUserId);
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
      fetchSuppliers(token, currentPage);
    }
  }, [token, currentPage]);

  const fetchSuppliers = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/supplier/product_cat", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.products)) {
        setSuppliers(response.data.products);
        setTotalPages(Math.ceil(response.data.products[0]?.total / 10));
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

  const handleAddSupplier = () => {
    setNewProductCat({
      supply_product_name: "",
      supply_product_image: "",
      updated_by: "",
      created_by: "",
    });
    setImagePreview(null);
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;

    if (name === "supply_product_image" && files && files[0]) {
      // Create preview URL for image
      const fileUrl = URL.createObjectURL(files[0]);
      setImagePreview(fileUrl);

      // Store file object in state
      setNewProductCat((prevState) => ({
        ...prevState,
        [name]: files[0],
      }));
    } else {
      // Handle other inputs normally
      setNewProductCat((prevState) => ({
        ...prevState,
        [name]: value,
      }));
    }
  };

  const handleSaveSupplier = async () => {
    if (!newProductCat.supply_product_name) {
      setFeedbackMessage("Product Name is required.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("supply_product_name", newProductCat.supply_product_name);

      // Check if an image is included (either new file object or existing image URL string)
      if (newProductCat.supply_product_image) {
        // If it's a file object, append it to formData
        if (typeof newProductCat.supply_product_image === "object") {
          formData.append(
            "supply_product_image",
            newProductCat.supply_product_image
          );
        }
        // If it's a string (existing URL), we might need to handle differently
        // depending on your backend implementation
      }

      const url = isAdding
        ? "/api/auth/supplier/product_cat"
        : `/api/auth/supplier/product_cat?id=${editSupplierId}`;
      const method = isAdding ? "post" : "put";

      if (method === "post") {
        formData.append("created_by", userId);
        formData.append("updated_by", userId);
      } else {
        formData.append("updated_by", userId);
      }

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
        // Refetch products and reset state
        await fetchSuppliers(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Product category added successfully!"
            : "Product category updated successfully!"
        );
        setIsModalOpen(false);
        setEditSupplierId(null);
        setIsAdding(false);
        setImagePreview(null);
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving product category:", error);
      setFeedbackMessage(
        `Failed to save product category: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSupplier = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/supplier/sup_product?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchSuppliers(token, currentPage);
      setFeedbackMessage("Product category deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete product category: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditSupplier = (product) => {
    setNewProductCat(product);
    setEditSupplierId(product.id);
    setIsAdding(false);

    // Set image preview if product has an image
    if (product.supply_product_image) {
      setImagePreview(resolveImageUrl(product.supply_product_image));
    } else {
      setImagePreview(null);
    }

    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredSupplier = suppliers.filter((supplier) => {
    const { product_id, product_name } = filters;
    const searchProductId = String(product_id || "").trim().toLowerCase();
    const candidateProductIds = [
      String(supplier?.supply_product_id || ""),
      String(supplier?.id || ""),
    ]
      .join(" ")
      .toLowerCase();

    return (
      (!searchProductId || candidateProductIds.includes(searchProductId)) &&
      (!product_name ||
        String(supplier?.supply_product_name || "")
          .toLowerCase()
          .includes(String(product_name).toLowerCase()))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("supply_add_product_cat_page", page);
    setCurrentPage(page);
    fetchSuppliers(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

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
          {isBanglaMode ? "পণ্য শ্রেণী" : "Product Category"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="text"
              name="product_name"
              placeholder={
                isBanglaMode
                  ? "পণ্যের নাম দ্বারা ফিল্টার করুন"
                  : "Filter by Product Name"
              }
              value={filters.product_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          {canAdd && (
          <button
            onClick={handleAddSupplier}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "পণ্য শ্রেণী যোগ করুন" : "Add Product Category"}
          </button>
          )}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 align-middle text-left">
                    {isBanglaMode ? "নাম" : "Name"}
                  </th>
                  <th className="py-2 px-4 align-middle text-center">
                    {isBanglaMode ? "ইমেজ" : "Image"}
                  </th>
                  <th className="py-2 px-4 align-middle text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSupplier.map((product) => (
                  <tr key={product?.id || product?.supply_product_id} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 align-middle text-left">
                      {product?.supply_product_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 align-middle text-center">
                      {product?.supply_product_image ? (
                        <img
                          src={resolveImageUrl(product?.supply_product_image)}
                          alt={
                            product?.supply_product_name ||
                            (isBanglaMode ? "কোনো ছবি নেই" : "No image")
                          }
                          className="w-10 h-10 object-cover rounded-full mx-auto"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "/asset/logo.jpg";
                          }}
                        />
                      ) : isBanglaMode ? (
                        "কোনো ছবি নেই"
                      ) : (
                        "No image"
                      )}
                    </td>
                    {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditSupplier(product)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteSupplier(product.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "মুছে ফেলুন" : "Delete"}
                      </button>
                    </td> */}
                    <td className="py-2 px-4 align-middle space-x-1 text-right">
                      <div className="flex justify-end space-x-4">
                        {canEdit && (
                        <button
                          onClick={() => handleEditSupplier(product)}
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
                        </button>
                        )}
                        {canDelete && (
                        <button
                        onClick={() => handleDeleteSupplier(product.id)}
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
                        </button>
                        )}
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
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode
                ? isAdding
                  ? "পণ্য শ্রেণী যোগ করুন"
                  : "পণ্য শ্রেণী সম্পাদনা করুন"
                : isAdding
                ? "Add Product Category"
                : "Edit Product Category"}
            </h2>
            <form autoComplete="off" className="grid grid-cols-1 gap-4">
              {/* Product Name */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {isBanglaMode ? "পণ্য নাম" : "Product Name"}
                </label>
                <input
                  type="text"
                  name="supply_product_name"
                  placeholder={
                    isBanglaMode ? "পণ্য নাম লিখুন" : "Supply Product Name"
                  }
                  value={newProductCat.supply_product_name || ""}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-full"
                />
              </div>

              {/* Product Image */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {isBanglaMode ? "পণ্য ছবি" : "Product Image"}
                </label>
                <input
                  type="file"
                  name="supply_product_image"
                  accept="image/*"
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 w-full"
                />

                {/* Image Preview */}
                {imagePreview && (
                  <div className="mt-2">
                    <p className="text-sm text-gray-600 mb-1">
                      {isBanglaMode ? "চিত্র পূর্বদর্শন:" : "Image Preview:"}
                    </p>
                    <img
                      src={imagePreview}
                      alt={isBanglaMode ? "পূর্বরূপ" : "Preview"}
                      className="w-32 h-32 object-cover border rounded"
                    />
                  </div>
                )}
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setImagePreview(null);
                }}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
              </button>
              <button
                onClick={handleSaveSupplier}
                className="bg-green-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "সংরক্ষণ করুন" : "Save"}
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

export default AddProductCategory;
