"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import Select from "react-select";
import MultiLangNumberInput from "../../../_components/MultiLangNumberInput";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const Products = () => {
  const [userId, setUserId] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [filters, setFilters] = useState({
    product_name: "",
    quantity_in_package: "",
    package_wise_unit_price: "",
    product_cat_name: "",
  });

  const [newProduct, setNewProduct] = useState({
    product_cat_id: "",
    product_name: "",
    product_image: "",
    package_variant: "",
    quantity_in_package: "",
    package_wise_unit_price: "",
    updated_by: userId,
    created_by: userId,
  });
  // States for sidebar collapse and dark mode
  const [editProductsId, setEditProductsId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("product_products_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("product_products_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("product", "products");
  const [productsCategoryList, setProductsCategoryList] = useState([]);
  const [requiredFildMessage, setRequiredFildMessage] = useState("");

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
  }, []);

  // Translation function for Bengali numbers
  const convertToBengaliNumbers = (number) => {
    if (number === null || number === undefined || number === '') return '';
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return number.toString().replace(/\d/g, digit => bengaliDigits[digit]);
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
      fetchAllProducts(token, currentPage);
      fetchProductsCategory(token);
    }
  }, [token, currentPage]);

  const fetchAllProducts = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      console.log("response", response);
      if (response.data && Array.isArray(response.data.products)) {
        setAllProducts(response.data.products); // Corrected setCustomers
        setTotalPages(Math.ceil(response.data.products[0]?.total / 10)); // Use response.data.total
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

  const handleAddProducts = () => {
    setNewProduct({
      product_cat_id: "",
      product_name: "",
      product_image: "",
      package_variant: "",
      quantity_in_package: "",
      package_wise_unit_price: "",
      updated_by: userId,
      created_by: userId,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };
  const handleChange = (e, fieldName) => {
    if (e && e.target) {
      // This handles regular input fields
      const { name, value } = e.target;
      setNewProduct((prevState) => ({
        ...prevState,
        [name]: value, // Use the file object if files exist
      }));
    } else if (e && e.value !== undefined) {
      // This handles react-select change event where e is the selected option object
      setNewProduct((prevState) => ({
        ...prevState,
        [fieldName]: e.value, // Use the value from react-select to update the field
      }));
      console.log("selected product", newProduct);
    }
  };

  const handleSaveProduct = async () => {
    if (
      !newProduct.product_cat_id ||
      !newProduct.product_name ||
      !newProduct.quantity_in_package
    ) {
      setRequiredFildMessage(
        "Product Category, Product Name, and Quantity in Package are required."
      );
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("product_cat_id", newProduct.product_cat_id);
      formData.append("product_name", newProduct.product_name);
      formData.append("package_variant", newProduct.package_variant);
      formData.append("quantity_in_package", newProduct.quantity_in_package);
      formData.append(
        "package_wise_unit_price",
        newProduct.package_wise_unit_price
      );
      // formData.append("updated_by", newProduct.updated_by);
      // formData.append("created_by", newProduct.created_by);

      // Check if an image is included
      if (newProduct.product_image) {
        formData.append("product_image", newProduct.product_image);
      }
      if (isAdding) {
        formData.append("created_by", userId); // Add created_by field for new customers
        formData.append("updated_by", userId); // Add updated_by for consistency
      } else {
        formData.append("updated_by", userId); // For updates, just updated_by
      }
      const url = isAdding
        ? "/api/auth/product/products"
        : `/api/auth/product/products?id=${editProductsId}`;
      const method = isAdding ? "post" : "put";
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
        await fetchAllProducts(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Product added successfully!"
            : "Product updated successfully!"
        );
        setIsModalOpen(false);
        setEditProductsId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving Product:", error);
      setFeedbackMessage(
        `Failed to save Product: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProducts = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/product/products?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchAllProducts(token, currentPage);
      setFeedbackMessage("Products deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Products: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProducts = (product) => {
    console.log("check product ...", product);
    setNewProduct(product);
    setEditProductsId(product.product_id);
    setIsAdding(false);
    setIsModalOpen(true);
    setRequiredFildMessage("");
  };
  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredProducts = allProducts.filter((products) => {
    const {
      product_name,
      quantity_in_package,
      package_wise_unit_price,
      product_cat_name,
    } = filters;

    return (
      (!product_name ||
        products.product_name
          .toLowerCase()
          .includes(product_name.toLowerCase())) &&
      (!quantity_in_package ||
        // Check if the quantity_in_package is a valid number
        (!isNaN(parseFloat(products.quantity_in_package)) &&
          parseFloat(products.quantity_in_package) ===
            parseFloat(quantity_in_package))) &&
      (!package_wise_unit_price ||
        products.package_wise_unit_price
          ?.toString()
          .includes(package_wise_unit_price.toLowerCase())) &&
      (!product_cat_name ||
        products.product_cat_name
          ?.toString()
          .toLowerCase()
          .includes(product_cat_name.toLowerCase())) // Fix: Ensure toLowerCase() is called
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("product_products_page", page);
    setCurrentPage(page);
    fetchAllProducts(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  //----------------------------------------------------------------------
  const fetchProductsCategory = async (token) => {
    if (token) {
      try {
        const response = await axios.get(
          "/api/auth/product/products/product_cat",
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (response.data && Array.isArray(response.data.products)) {
          setProductsCategoryList(response.data.products);
        }
      } catch (error) {
        console.error("Error fetching Products Category:", error.message);
      }
    }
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
          {isBanglaMode ? "পণ্য যোগ করুন" : "Add Product"}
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
                  ? "পণ্যের নাম দিয়ে Filter"
                  : "Filter by Product Name"
              }
              value={filters.product_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="quantity_in_package"
              placeholder={
                isBanglaMode
                  ? "প্যাকেজ পরিমাণ দিয়ে Filter"
                  : "Filter by Package"
              }
              value={filters.quantity_in_package}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="package_wise_unit_price"
              placeholder={
                isBanglaMode ? "মূল্য দিয়ে Filter" : "Filter by Price"
              }
              value={filters.package_wise_unit_price}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <select
              name="product_cat_name"
              value={filters.product_cat_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode ? "ক্যাটাগরি দিয়ে Filter" : "Filter by Category"}
              </option>
              {productsCategoryList.map((product_cat) => (
                <option
                  key={product_cat.product_cat_id}
                  value={product_cat.product_cat_name}
                >
                  {product_cat.product_cat_name}
                </option>
              ))}
            </select>
          {canAdd && <button
            onClick={handleAddProducts}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "পণ্য যোগ করুন" : "Add Product"}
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
                    {isBanglaMode ? "পণ্য ক্যাটাগরি" : "Product Category"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "প্যাকেজ(ব্যাগ)" : "Package(Bag)"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মূল্য" : "Price"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "ক্রিয়াকলাপ" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((products, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {products?.product_cat_name ||
                        (isBanglaMode ? "প্রযোজ্য নয়" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {products?.product_name ||
                        (isBanglaMode ? "প্রযোজ্য নয়" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {products?.quantity_in_package 
                        ? (isBanglaMode ? convertToBengaliNumbers(products.quantity_in_package) + " কেজি" : products.quantity_in_package + " KG")
                        : (isBanglaMode ? "প্রযোজ্য নয়" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {products?.package_wise_unit_price 
                        ? (isBanglaMode ? convertToBengaliNumbers(products.package_wise_unit_price) + " টাকা" : products.package_wise_unit_price + " Tk")
                        : (isBanglaMode ? "প্রযোজ্য নয়" : "N/A")}
                    </td>
                    {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleUpdateProducts(products)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট" : "Update"}
                      </button>
                      <button
                        onClick={() =>
                          handleDeleteProducts(products.product_id)
                        }
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "মুছুন" : "Delete"}
                      </button>
                    </td> */}

                    <td className="py-2 px-4 space-x-1 text-right">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() => handleUpdateProducts(products)}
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
                          onClick={() =>
                            handleDeleteProducts(products.product_id)
                          }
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
          <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-3xl max-h-[85vh] overflow-y-auto relative">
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
                  ? "পণ্য যোগ করুন"
                  : "Add Product"
                : isBanglaMode
                ? "পণ্য সম্পাদনা করুন"
                : "Edit Product"}
            </h2>

            {requiredFildMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-center text-blue-800 rounded-lg shadow-md transition-all duration-300 transform scale-100 hover:scale-105 text-sm w-full max-w-md mx-auto">
                {requiredFildMessage}
              </div>
            )}

            <form autoComplete="off" className="space-y-4">
              {/* Category */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700 w-36 shrink-0 text-right">
                  {isBanglaMode ? "ক্যাটাগরি" : "Category"}{" "}
                  <span className="text-red-500 ml-1">*</span>
                </label>
                <div className="flex-1">
                  <Select
                    value={
                      newProduct.product_cat_id
                        ? {
                            value: newProduct.product_cat_id,
                            label: productsCategoryList.find(
                              (cat) =>
                                cat.product_cat_id === newProduct.product_cat_id
                            )?.product_cat_name,
                          }
                        : null
                    }
                    onChange={(selectedOption) =>
                      handleChange(selectedOption, "product_cat_id")
                    }
                    options={productsCategoryList.map((cat) => ({
                      value: cat.product_cat_id,
                      label: cat.product_cat_name,
                    }))}
                    isSearchable
                    placeholder={
                      isBanglaMode
                        ? "ক্যাটাগরি খুঁজুন..."
                        : "Search category..."
                    }
                    className="w-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    classNamePrefix="select"
                  />
                </div>
              </div>

              {/* Product Name */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="product_name"
                  className="text-sm font-medium text-gray-700 w-36 shrink-0 text-right"
                >
                  {isBanglaMode ? "পণ্যের নাম" : "Product Name"}{" "}
                  <span className="text-red-500 ml-1">*</span>
                </label>
                <input
                  type="text"
                  name="product_name"
                  id="product_name"
                  placeholder={
                    isBanglaMode ? "পণ্যের নাম লিখুন" : "Enter product name"
                  }
                  value={newProduct.product_name}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 flex-1"
                />
              </div>

              {/* Package Category */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="quantity_in_package"
                  className="text-sm font-medium text-gray-700 w-36 shrink-0 text-right"
                >
                  {isBanglaMode ? "প্যাকেজ ক্যাটাগরি" : "Package Category"}{" "}
                  <span className="text-red-500 ml-1">*</span>
                </label>
                <select
                  name="quantity_in_package"
                  id="quantity_in_package"
                  value={newProduct.quantity_in_package}
                  onChange={handleChange}
                  className="border border-gray-300 rounded p-2 flex-1"
                >
                  <option value="" disabled>
                    {isBanglaMode
                      ? "প্যাকেজ ক্যাটাগরি নির্বাচন করুন"
                      : "Select Package Category"}
                  </option>
                  <option value="1">{isBanglaMode ? "১ কেজি" : "1 KG"}</option>
                  <option value="2">{isBanglaMode ? "২ কেজি" : "2 KG"}</option>
                  <option value="3">{isBanglaMode ? "৩ কেজি" : "3 KG"}</option>
                  <option value="5">{isBanglaMode ? "৫ কেজি" : "5 KG"}</option>
                  <option value="10">{isBanglaMode ? "১০ কেজি" : "10 KG"}</option>
                  <option value="15">{isBanglaMode ? "১৫ কেজি" : "15 KG"}</option>
                  <option value="20">{isBanglaMode ? "২০ কেজি" : "20 KG"}</option>
                  <option value="25">{isBanglaMode ? "২৫ কেজি" : "25 KG"}</option>
                  <option value="30">{isBanglaMode ? "৩০ কেজি" : "30 KG"}</option>
                  <option value="35">{isBanglaMode ? "৩৫ কেজি" : "35 KG"}</option>
                  <option value="40">{isBanglaMode ? "৪০ কেজি" : "40 KG"}</option>
                  <option value="45">{isBanglaMode ? "৪৫ কেজি" : "45 KG"}</option>
                  <option value="50">{isBanglaMode ? "৫০ কেজি" : "50 KG"}</option>
                  <option value="100">{isBanglaMode ? "১০০ কেজি" : "100 KG"}</option>
                </select>
              </div>

              {/* Price */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="package_wise_unit_price"
                  className="text-sm font-medium text-gray-700 w-36 shrink-0 text-right"
                >
                  {isBanglaMode ? "মূল্য" : "Price"}
                </label>
                <MultiLangNumberInput
                  name="package_wise_unit_price"
                  id="package_wise_unit_price"
                  placeholder={isBanglaMode ? "মূল্য লিখুন" : "Enter price"}
                  value={newProduct.package_wise_unit_price}
                  onChange={handleChange}
                  parentClassName="flex-1"
                  className="border border-gray-300 rounded p-2 w-full"
                  allowDecimals={true}
                  allowNegative={false}
                  enabledLanguages={['bn', 'en']}
                  preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                />
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-8 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-6 py-3 rounded hover:bg-gray-600 focus:outline-none"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveProduct}
                className="bg-green-500 text-white px-6 py-3 rounded hover:bg-green-600 focus:outline-none"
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

export default Products;

