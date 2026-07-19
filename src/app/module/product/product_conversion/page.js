"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const ProductConversion = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("product", "product_conversion");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [editId, setEditId] = useState(null);
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [conversionList, setConversionList] = useState([]);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("product_product_conversion_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("product_product_conversion_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(1);

  // Form state
  const [form, setForm] = useState({
    conversion_date: "",
    remarks: "",
  });

  // Multi-product lists
  const [fromProductsList, setFromProductsList] = useState([]);
  const [toProductsList, setToProductsList] = useState([]);

  // Current input row states
  const [fromInput, setFromInput] = useState({ product_id: "", product_name: "", quantity: "", quantity_in_package: "", warehouse_id: "", warehouse_name: "" });
  const [toInput, setToInput] = useState({ product_id: "", product_name: "", quantity: "", quantity_in_package: "", warehouse_id: "", warehouse_name: "" });

  // Edit index states for inline editing
  const [editFromIndex, setEditFromIndex] = useState(null);
  const [editToIndex, setEditToIndex] = useState(null);

  // Available bags for selected From product
  const [fromAvailableBags, setFromAvailableBags] = useState(null);

  // Warehouse data
  const [warehouses, setWarehouses] = useState([]);
  const [fromWarehouses, setFromWarehouses] = useState([]);
  const [fromWarehouseSearch, setFromWarehouseSearch] = useState("");
  const [toWarehouseSearch, setToWarehouseSearch] = useState("");
  const [showFromWarehouseDropdown, setShowFromWarehouseDropdown] = useState(false);
  const [showToWarehouseDropdown, setShowToWarehouseDropdown] = useState(false);
  const fromWarehouseRef = useRef(null);
  const toWarehouseRef = useRef(null);

  // Dropdown states
  const [fromProductSearch, setFromProductSearch] = useState("");
  const [toProductSearch, setToProductSearch] = useState("");
  const [showFromDropdown, setShowFromDropdown] = useState(false);
  const [showToDropdown, setShowToDropdown] = useState(false);

  // Product data
  const [token, setToken] = useState(null);
  const [fromProducts, setFromProducts] = useState([]);
  const [toProducts, setToProducts] = useState([]);

  const fromDropdownRef = useRef(null);
  const toDropdownRef = useRef(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("product_product_conversion_page", currentPage);
    }
  }, [currentPage]);

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(localStorage.getItem("user_id"));
  }, []);

  // Fetch token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data && response.data.token) {
          setToken(response.data.token);
        }
      } catch (error) {
        console.error("Error fetching token:", error);
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (token) fetchConversions(1, filterStartDate, filterEndDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (fromDropdownRef.current && !fromDropdownRef.current.contains(e.target)) {
        setShowFromDropdown(false);
      }
      if (toDropdownRef.current && !toDropdownRef.current.contains(e.target)) {
        setShowToDropdown(false);
      }
      if (fromWarehouseRef.current && !fromWarehouseRef.current.contains(e.target)) {
        setShowFromWarehouseDropdown(false);
      }
      if (toWarehouseRef.current && !toWarehouseRef.current.contains(e.target)) {
        setShowToWarehouseDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchFromProducts = async (searchTerm = "") => {
    if (!token) return;
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { name: searchTerm },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.products)) {
        setFromProducts(response.data.products);
      }
    } catch (error) {
      console.error("Error fetching from-products:", error);
    }
  };

  const fetchToProducts = async (searchTerm = "") => {
    if (!token) return;
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { name: searchTerm },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.products)) {
        setToProducts(response.data.products);
      }
    } catch (error) {
      console.error("Error fetching to-products:", error);
    }
  };

  const fetchWarehouses = async () => {
    if (!token) return;
    try {
      const response = await axios.get("/api/auth/administration/warehouse", {
        params: { action: "warehouses" },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.data)) {
        setWarehouses(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching warehouses:", error);
    }
  };

  const fetchFromWarehouseStock = async (productId, warehouseId) => {
    if (!token || !productId || !warehouseId) return;
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { action: "warehouse_stock", product_id: productId, warehouse_id: warehouseId },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && response.data.success) {
        setFromAvailableBags(response.data.available_bags);
        setFromInput((prev) => ({ ...prev, available_bags: response.data.available_bags }));
      }
    } catch (error) {
      console.error("Error fetching warehouse stock:", error);
    }
  };

  const fetchWarehousesWithStock = async (productId) => {
    if (!token || !productId) return;
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { action: "warehouses_with_stock", product_id: productId },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && response.data.success) {
        setFromWarehouses(response.data.warehouses || []);
      }
    } catch (error) {
      console.error("Error fetching warehouses with stock:", error);
    }
  };

  useEffect(() => {
    if (token) fetchWarehouses();
  }, [token]);

  const handleSelectFromProduct = (product) => {
    const displayName = product.quantity_in_package
      ? `${product.product_name} - ${product.quantity_in_package} Kg`
      : product.product_name;
    setFromProductSearch(displayName);
    setFromInput((prev) => ({ ...prev, product_id: product.product_id, product_name: displayName, quantity_in_package: product.quantity_in_package || "", available_bags: null, warehouse_id: "", warehouse_name: "" }));
    setFromAvailableBags(null);
    setFromWarehouseSearch("");
    setFromWarehouses([]);
    fetchWarehousesWithStock(product.product_id);
    setShowFromDropdown(false);
  };

  const handleSelectToProduct = (product) => {
    const displayName = product.quantity_in_package
      ? `${product.product_name} - ${product.quantity_in_package} Kg`
      : product.product_name;
    setToProductSearch(displayName);
    setToInput((prev) => ({ ...prev, product_id: product.product_id, product_name: displayName, quantity_in_package: product.quantity_in_package || "", warehouse_id: "", warehouse_name: "" }));
    setToWarehouseSearch("");
    setShowToDropdown(false);
  };

  const handleAddFromProduct = () => {
    if (!fromInput.product_id || !fromInput.quantity) return;
    if (!fromInput.warehouse_id) {
      alert(isBanglaMode ? "অনুগ্রহ করে ওয়্যারহাউস নির্বাচন করুন।" : "Please select a warehouse.");
      return;
    }
    if (fromAvailableBags !== null && Number(fromInput.quantity) > Number(fromAvailableBags)) {
      alert(isBanglaMode
        ? `স্টকে পর্যাপ্ত পণ্য নেই। উপলব্ধ: ${fromAvailableBags} বস্তা।`
        : `Insufficient stock! Available: ${fromAvailableBags} bags.`);
      return;
    }
    if (editFromIndex !== null) {
      setFromProductsList((prev) => {
        const updated = [...prev];
        updated[editFromIndex] = { ...fromInput };
        return updated;
      });
      setEditFromIndex(null);
    } else {
      const alreadyExists = fromProductsList.some(
        (item) => item.product_id === fromInput.product_id && String(item.warehouse_id) === String(fromInput.warehouse_id)
      );
      if (alreadyExists) {
        alert(isBanglaMode
          ? "এই পণ্য একই ওয়্যারহাউসে ইতিমধ্যে যোগ করা হয়েছে। সম্পাদনা করতে এডিট ব্যবহার করুন।"
          : "This product in the same warehouse has already been added. Use Edit to modify it.");
        return;
      }
      setFromProductsList((prev) => [...prev, { ...fromInput }]);
    }
    setFromInput({ product_id: "", product_name: "", quantity: "", quantity_in_package: "", available_bags: null, warehouse_id: "", warehouse_name: "" });
    setFromProductSearch("");
    setFromWarehouseSearch("");
    setFromWarehouses([]);
    setFromAvailableBags(null);
  };

  const handleAddToProduct = () => {
    if (!toInput.product_id || !toInput.quantity) return;
    if (!toInput.warehouse_id) {
      alert(isBanglaMode ? "অনুগ্রহ করে ওয়্যারহাউস নির্বাচন করুন।" : "Please select a warehouse.");
      return;
    }
    if (editToIndex !== null) {
      setToProductsList((prev) => {
        const updated = [...prev];
        updated[editToIndex] = { ...toInput };
        return updated;
      });
      setEditToIndex(null);
    } else {
      const alreadyExists = toProductsList.some(
        (item) => item.product_id === toInput.product_id && String(item.warehouse_id) === String(toInput.warehouse_id)
      );
      if (alreadyExists) {
        alert(isBanglaMode
          ? "এই পণ্য একই ওয়্যারহাউসে ইতিমধ্যে যোগ করা হয়েছে। সম্পাদনা করতে এডিট ব্যবহার করুন।"
          : "This product in the same warehouse has already been added. Use Edit to modify it.");
        return;
      }
      setToProductsList((prev) => [...prev, { ...toInput }]);
    }
    setToInput({ product_id: "", product_name: "", quantity: "", quantity_in_package: "", warehouse_id: "", warehouse_name: "" });
    setToProductSearch("");
    setToWarehouseSearch("");
  };

  const handleEditFromProduct = (index) => {
    const item = fromProductsList[index];
    setFromProductSearch(item.product_name);
    setFromWarehouseSearch(item.warehouse_name || "");
    setFromInput({ product_id: item.product_id, product_name: item.product_name, quantity: item.quantity, quantity_in_package: item.quantity_in_package || "", available_bags: item.available_bags ?? null, warehouse_id: item.warehouse_id || "", warehouse_name: item.warehouse_name || "" });
    setFromAvailableBags(item.available_bags ?? null);
    setFromWarehouses([]);
    if (item.product_id) fetchWarehousesWithStock(item.product_id);
    setEditFromIndex(index);
  };

  const handleEditToProduct = (index) => {
    const item = toProductsList[index];
    setToProductSearch(item.product_name);
    setToWarehouseSearch(item.warehouse_name || "");
    setToInput({ product_id: item.product_id, product_name: item.product_name, quantity: item.quantity, quantity_in_package: item.quantity_in_package || "", warehouse_id: item.warehouse_id || "", warehouse_name: item.warehouse_name || "" });
    setEditToIndex(index);
  };

  const handleRemoveFromProduct = (index) => {
    setFromProductsList((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRemoveToProduct = (index) => {
    setToProductsList((prev) => prev.filter((_, i) => i !== index));
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const datePart = String(dateString).split("T")[0].split(" ")[0];
    const [year, month, day] = datePart.split("-");
    if (!year || !month || !day) return datePart;
    const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
    if (Number.isNaN(parsedDate.getTime())) return datePart;
    return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
      day: "numeric", month: "long", year: "numeric",
    }).format(parsedDate);
  };

  const fetchConversions = async (page = 1, startDate = filterStartDate, endDate = filterEndDate) => {
    if (!token) return;
    setLoading(true);
    try {
      const params = { page };
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      const response = await axios.get("/api/auth/product/product_conversion", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data?.success) {
        setConversionList(response.data.conversions || []);
        setTotalPages(Math.max(1, Math.ceil((response.data.total || 0) / 10)));
        setCurrentPage(page);
      }
    } catch (error) {
      setFeedbackMessage("Failed to fetch conversions.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!form.conversion_date) {
      setFeedbackMessage("Please select a conversion date.");
      return;
    }
    if (fromProductsList.length === 0) {
      setFeedbackMessage(isBanglaMode ? "অন্তত একটি উৎস পণ্য যোগ করুন।" : "Please add at least one source product.");
      return;
    }
    if (toProductsList.length === 0) {
      setFeedbackMessage(isBanglaMode ? "অন্তত একটি রূপান্তরিত পণ্য যোগ করুন।" : "Please add at least one converted product.");
      return;
    }
    setLoading(true);
    setFeedbackMessage("");
    try {
      const payload = {
        conversion_date: form.conversion_date,
        remarks: form.remarks,
        created_by: userId,
        updated_by: userId,
        source_products: fromProductsList.map((p) => ({
          product_id: p.product_id,
          warehouse_id: p.warehouse_id,
          quantity: p.quantity,
          quantity_in_package: p.quantity_in_package || 0,
        })),
        converted_products: toProductsList.map((p) => ({
          product_id: p.product_id,
          warehouse_id: p.warehouse_id,
          quantity: p.quantity,
          quantity_in_package: p.quantity_in_package || 0,
        })),
      };
      let response;
      if (editId) {
        response = await axios.put(
          "/api/auth/product/product_conversion",
          { ...payload, id: editId },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } else {
        response = await axios.post(
          "/api/auth/product/product_conversion",
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
      if (response.data?.success) {
        setIsModalOpen(false);
        setFeedbackMessage(editId ? "Conversion updated successfully!" : "Conversion saved successfully!");
        fetchConversions(1, filterStartDate, filterEndDate);
      } else {
        setFeedbackMessage(response.data?.message || "Failed to save conversion.");
      }
    } catch (error) {
      setFeedbackMessage(error.response?.data?.message || "Failed to save conversion.");
    } finally {
      setLoading(false);
    }
  };

  const handleEditRecord = async (conv) => {
    setLoading(true);
    setFeedbackMessage("");
    try {
      const response = await axios.get(
        `/api/auth/product/product_conversion?id=${conv.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data?.success) {
        const data = response.data.conversion;
        setForm({
          conversion_date: data.conversion_date
            ? String(data.conversion_date).split("T")[0].split(" ")[0]
            : "",
          remarks: data.remarks || "",
        });
        setFromProductsList(
          data.sources.map((s) => ({
            product_id: s.product_package_id,
            product_name: s.product_name || `ID: ${s.product_package_id}`,
            quantity: s.quantity_bag,
            quantity_in_package: s.quantity_in_package || "",
            warehouse_id: s.warehouse_id,
            warehouse_name: s.warehouse_name || `ID: ${s.warehouse_id}`,
            available_bags: null,
          }))
        );
        setToProductsList(
          data.converted.map((c) => ({
            product_id: c.product_package_id,
            product_name: c.product_name || `ID: ${c.product_package_id}`,
            quantity: c.quantity_bag,
            quantity_in_package: c.quantity_in_package || "",
            warehouse_id: c.warehouse_id,
            warehouse_name: c.warehouse_name || `ID: ${c.warehouse_id}`,
          }))
        );
        setFromProductSearch("");
        setToProductSearch("");
        setFromWarehouseSearch("");
        setToWarehouseSearch("");
        setFromAvailableBags(null);
        setFromInput({ product_id: "", product_name: "", quantity: "", quantity_in_package: "", available_bags: null, warehouse_id: "", warehouse_name: "" });
        setToInput({ product_id: "", product_name: "", quantity: "", quantity_in_package: "", warehouse_id: "", warehouse_name: "" });
        setEditFromIndex(null);
        setEditToIndex(null);
        setEditId(conv.id);
        setIsAdding(false);
        setIsModalOpen(true);
      }
    } catch (error) {
      setFeedbackMessage("Failed to load conversion details.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRecord = async (id) => {
    if (!window.confirm("Are you sure you want to delete this conversion?")) return;
    setLoading(true);
    setFeedbackMessage("");
    try {
      const response = await axios.delete(
        `/api/auth/product/product_conversion?id=${id}&deleted_by=${userId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data?.success) {
        setFeedbackMessage("Conversion deleted successfully.");
        fetchConversions(currentPage, filterStartDate, filterEndDate);
      } else {
        setFeedbackMessage(response.data?.message || "Failed to delete conversion.");
      }
    } catch (error) {
      setFeedbackMessage("Failed to delete conversion.");
    } finally {
      setLoading(false);
    }
  };

  const handleViewConversion = (conv) => {
    window.open(`/module/product/product_conversion/view/${conv.id}`, "_blank");
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  const handleAddNew = () => {
    const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
    setForm({ conversion_date: today, remarks: "" });
    setFromProductsList([]);
    setToProductsList([]);
    setFromInput({ product_id: "", product_name: "", quantity: "", quantity_in_package: "", available_bags: null, warehouse_id: "", warehouse_name: "" });
    setToInput({ product_id: "", product_name: "", quantity: "", quantity_in_package: "", warehouse_id: "", warehouse_name: "" });
    setFromAvailableBags(null);
    setFromProductSearch("");
    setToProductSearch("");
    setFromWarehouseSearch("");
    setToWarehouseSearch("");
    setFromWarehouses([]);
    setEditFromIndex(null);
    setEditToIndex(null);
    setEditId(null);
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  if (loaded && !canSee)
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500 text-2xl font-semibold">Access Denied</p>
      </div>
    );

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6 text-center mt-4">
          {isBanglaMode ? "পণ্য রূপান্তর ব্যবস্থাপনা" : "Product Conversion Management"}
        </h1>

        {/* Filter + Add Button */}
        <div className="flex justify-between items-center mb-6 w-11/12 max-w-7xl gap-2">
          <div className="flex flex-wrap gap-2 flex-1 items-center">
            <input
              type="date"
              value={filterStartDate}
              onChange={(e) => {
                setFilterStartDate(e.target.value);
                fetchConversions(1, e.target.value, filterEndDate);
              }}
              className="border border-gray-300 rounded p-2 h-10 flex-1"
            />
            <input
              type="date"
              value={filterEndDate}
              onChange={(e) => {
                setFilterEndDate(e.target.value);
                fetchConversions(1, filterStartDate, e.target.value);
              }}
              className="border border-gray-300 rounded p-2 h-10 flex-1"
            />
          </div>
          {canAdd && (
            <button
              onClick={handleAddNew}
              className="bg-blue-500 text-white px-4 py-2 rounded ml-2 h-10 whitespace-nowrap"
            >
              {isBanglaMode ? "রূপান্তর যোগ করুন" : "Add Conversion"}
            </button>
          )}
        </div>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded w-11/12 max-w-7xl text-center">
            {feedbackMessage}
          </div>
        )}

        {/* Table */}
        <div className="w-11/12 max-w-7xl overflow-x-auto">
          <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
            <thead className="bg-gray-200 text-center">
              <tr>
                <th className="py-2 px-4 text-left">{isBanglaMode ? "তারিখ" : "Date"}</th>
                <th className="py-2 px-4 text-center">{isBanglaMode ? "উৎস পণ্য" : "Source Products"}</th>
                <th className="py-2 px-4 text-center">{isBanglaMode ? "উৎস পরিমাণ" : "Source Quantity"}</th>
                <th className="py-2 px-4 text-center">{isBanglaMode ? "রূপান্তরিত পণ্য" : "Converted Products"}</th>
                <th className="py-2 px-4 text-center">{isBanglaMode ? "রূপান্তরিত পরিমাণ" : "Converted Quantity"}</th>
                <th className="py-2 px-4 text-center">{isBanglaMode ? "তৈরি করেছেন" : "Created By"}</th>
                <th className="py-2 px-4 text-right">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">Loading...</td>
                </tr>
              ) : conversionList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">
                    {isBanglaMode ? "কোনো রূপান্তর পাওয়া যায়নি।" : "No conversions found."}
                  </td>
                </tr>
              ) : (
                conversionList.map((conv, index) => {
                  const sourceProducts = (() => {
                    try { return Array.isArray(conv.source_products_detail) ? conv.source_products_detail : JSON.parse(conv.source_products_detail || "[]"); }
                    catch { return []; }
                  })();
                  const convertedProducts = (() => {
                    try { return Array.isArray(conv.converted_products_detail) ? conv.converted_products_detail : JSON.parse(conv.converted_products_detail || "[]"); }
                    catch { return []; }
                  })();
                  return (
                  <tr key={conv.id} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left align-middle">{formatDate(conv.conversion_date)}</td>
                    <td className="py-2 px-4 text-center align-middle">
                      {sourceProducts.length > 0 ? (
                        <ul className="list-none inline-block">
                          {sourceProducts.map((p, i) => (
                            <li key={i} className="h-6 flex items-center justify-center whitespace-nowrap">
                              {p.name}
                            </li>
                          ))}
                        </ul>
                      ) : "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center align-middle">
                      {sourceProducts.length > 0 ? (
                        <ul className="list-none inline-block">
                          {sourceProducts.map((p, i) => (
                            <li key={i} className="h-6 flex items-center justify-center">{isBanglaMode ? Number(p.qty).toLocaleString('bn-BD') : p.qty} {isBanglaMode ? "বস্তা" : "Bag"}</li>
                          ))}
                        </ul>
                      ) : "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center align-middle">
                      {convertedProducts.length > 0 ? (
                        <ul className="list-none inline-block">
                          {convertedProducts.map((p, i) => (
                            <li key={i} className="h-6 flex items-center justify-center whitespace-nowrap">
                              {p.name}
                            </li>
                          ))}
                        </ul>
                      ) : "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center align-middle">
                      {convertedProducts.length > 0 ? (
                        <ul className="list-none inline-block">
                          {convertedProducts.map((p, i) => (
                            <li key={i} className="h-6 flex items-center justify-center">{isBanglaMode ? Number(p.qty).toLocaleString('bn-BD') : p.qty} {isBanglaMode ? "বস্তা" : "Bag"}</li>
                          ))}
                        </ul>
                      ) : "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center align-middle">{conv.created_by_name || "N/A"}</td>
                    <td className="py-2 px-4 text-right">
                      <div className="flex justify-end space-x-1">
                        {canEdit && (
                          <button
                            onClick={() => handleEditRecord(conv)}
                            title="Edit"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDeleteRecord(conv.id)}
                            title="Delete"
                            className="p-1 text-red-600 rounded hover:bg-red-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>
                        )}
                        <button
                          onClick={() => handleViewConversion(conv)}
                          title="View"
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Pagination */}
          <div className="mt-4 mb-2 flex justify-between items-center">
            <button
              onClick={() => fetchConversions(currentPage - 1, filterStartDate, filterEndDate)}
              disabled={currentPage === 1 || loading}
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
                      onClick={() => fetchConversions(item, filterStartDate, filterEndDate)}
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
              onClick={() => fetchConversions(currentPage + 1, filterStartDate, filterEndDate)}
              disabled={currentPage === totalPages || loading}
              className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
            >
              {isBanglaMode ? "পরবর্তী" : "Next"}
            </button>
          </div>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-2 rounded-lg shadow-lg w-full h-full max-h-screen overflow-y-auto flex flex-col relative">
            {/* Close button */}
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-2 bg-red-500 text-white px-3 py-1 rounded"
            >
              x
            </button>

            {/* Title */}
            <h2 className="text-md font-bold mb-2 text-center">
              {isAdding
                ? isBanglaMode ? "নতুন রূপান্তর যোগ করুন" : "Add Product Conversion"
                : isBanglaMode ? "রূপান্তর সম্পাদনা করুন" : "Edit Product Conversion"}
            </h2>

            {feedbackMessage && (
              <div className="mx-1 mb-2 p-2 bg-blue-100 text-blue-800 rounded text-center text-sm">
                {feedbackMessage}
              </div>
            )}

            {/* Conversion Date - top bar */}
            <div className="mb-3 px-1">
              <div className="bg-gray-50 p-3 rounded-lg flex flex-wrap items-center gap-3">
                <label className="font-medium text-sm whitespace-nowrap">
                  {isBanglaMode ? "রূপান্তরের তারিখ" : "Conversion Date"} <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="conversion_date"
                  value={form.conversion_date}
                  onChange={handleFormChange}
                  className="border p-1.5 rounded text-sm h-8 w-48"
                />
              </div>
            </div>

            {/* 2-column: FROM (left) | TO (right) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 px-1">

              {/* LEFT: Source Product */}
              <div className="flex flex-col gap-3 bg-gray-50 p-3 rounded-lg">
                <h3 className="font-semibold text-sm text-gray-600 uppercase tracking-wide border-b pb-2">
                  {isBanglaMode ? "উৎস পণ্য" : "Source Product"}
                </h3>

                {/* Input row */}
                <div className="flex gap-2 items-end flex-wrap">
                  {/* Product */}
                  <div className="flex-1 min-w-[160px]" ref={fromDropdownRef}>
                    <div className="flex items-center gap-2 mb-1">
                      <label className="font-medium text-sm">
                        {isBanglaMode ? "পণ্য" : "Product"}
                      </label>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        autoComplete="off"
                        value={fromProductSearch}
                        onChange={(e) => {
                          setFromProductSearch(e.target.value);
                          setFromInput((prev) => ({ ...prev, product_id: "", product_name: "", available_bags: null, warehouse_id: "", warehouse_name: "" }));
                          setFromAvailableBags(null);
                          setFromWarehouseSearch("");
                          setShowFromDropdown(true);
                          fetchFromProducts(e.target.value);
                        }}
                        onFocus={() => {
                          setShowFromDropdown(true);
                          fetchFromProducts(fromProductSearch);
                        }}
                        placeholder={isBanglaMode ? "পণ্য খুঁজুন..." : "Search product..."}
                        className="border p-1.5 w-full rounded text-sm h-8"
                      />
                      {showFromDropdown && (
                        <ul className="absolute w-full border bg-white shadow-lg z-10 rounded mt-1 max-h-40 overflow-y-auto">
                          {fromProducts.length > 0 ? (
                            fromProducts.map((product) => (
                              <li
                                key={product.product_id}
                                onClick={() => handleSelectFromProduct(product)}
                                className="p-1.5 hover:bg-gray-100 cursor-pointer text-sm"
                              >
                                {product.product_name}
                                {product.quantity_in_package ? ` - ${product.quantity_in_package} Kg` : ""}
                              </li>
                            ))
                          ) : (
                            <li className="p-1.5 text-sm text-gray-400 italic">
                              {isBanglaMode ? "কোনো পণ্য পাওয়া যায়নি" : "No products found"}
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                  </div>
                  {/* Warehouse */}
                  <div className="flex-1 min-w-[160px]" ref={fromWarehouseRef}>
                    <div className="flex items-center gap-2 mb-1">
                      <label className="font-medium text-sm">
                        {isBanglaMode ? "ওয়্যারহাউস" : "Warehouse"}
                      </label>
                      {fromAvailableBags !== null && (
                        <span className="text-xs text-green-700 font-semibold">
                          ({isBanglaMode ? `উপলব্ধ: ${fromAvailableBags} বস্তা` : `Available: ${fromAvailableBags} bags`})
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        autoComplete="off"
                        value={fromWarehouseSearch}
                        onChange={(e) => {
                          setFromWarehouseSearch(e.target.value);
                          setFromInput((prev) => ({ ...prev, warehouse_id: "", warehouse_name: "" }));
                          setFromAvailableBags(null);
                          setShowFromWarehouseDropdown(true);
                        }}
                        onFocus={() => setShowFromWarehouseDropdown(true)}
                        disabled={!fromInput.product_id}
                        placeholder={fromInput.product_id ? (isBanglaMode ? "ওয়্যারহাউস খুঁজুন..." : "Search warehouse...") : (isBanglaMode ? "আগে পণ্য বাছুন" : "Select product first")}
                        className="border p-1.5 w-full rounded text-sm h-8 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      />
                      {showFromWarehouseDropdown && fromInput.product_id && (
                        <ul className="absolute w-full border bg-white shadow-lg z-10 rounded mt-1 max-h-40 overflow-y-auto">
                          {fromWarehouses.filter(w => !fromWarehouseSearch || w.warehouse_name.toLowerCase().includes(fromWarehouseSearch.toLowerCase())).length > 0 ? (
                            fromWarehouses
                              .filter(w => !fromWarehouseSearch || w.warehouse_name.toLowerCase().includes(fromWarehouseSearch.toLowerCase()))
                              .map((w) => (
                                <li
                                  key={w.id}
                                  onClick={() => {
                                    setFromWarehouseSearch(w.warehouse_name);
                                    setFromInput((prev) => ({ ...prev, warehouse_id: w.id, warehouse_name: w.warehouse_name }));
                                    setShowFromWarehouseDropdown(false);
                                    fetchFromWarehouseStock(fromInput.product_id, w.id);
                                  }}
                                  className="p-1.5 hover:bg-gray-100 cursor-pointer text-sm"
                                >
                                  {w.warehouse_name}
                                </li>
                              ))
                          ) : (
                            <li className="p-1.5 text-sm text-gray-400 italic">
                              {isBanglaMode ? "কোনো ওয়্যারহাউস পাওয়া যায়নি" : "No warehouses found"}
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                  </div>
                  {/* Quantity */}
                  <div className="w-24">
                    <label className="font-medium text-sm block mb-1">
                      {isBanglaMode ? "পরিমাণ" : "Quantity (Bag)"}
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={fromInput.quantity}
                      onChange={(e) => setFromInput((prev) => ({ ...prev, quantity: Math.floor(Number(e.target.value)) || "" }))}
                      onKeyDown={(e) => [".", ",", "-", "e", "E"].includes(e.key) && e.preventDefault()}
                      placeholder="Qty"
                      className="border p-1.5 w-full rounded text-sm h-8"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddFromProduct}
                    className={`${editFromIndex !== null ? "bg-green-500" : "bg-blue-500"} text-white px-3 h-8 rounded text-sm whitespace-nowrap self-end`}
                  >
                    {editFromIndex !== null
                      ? isBanglaMode ? "আপডেট" : "Update"
                      : `+ ${isBanglaMode ? "যোগ" : "Add"}`}
                  </button>
                </div>

                {/* From list table */}
                <div className="overflow-x-auto">
                  <table className="w-full border text-sm">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="border p-2 text-left text-sm font-medium">#</th>
                        <th className="border p-2 text-left text-sm font-medium">{isBanglaMode ? "পণ্য" : "Product"}</th>
                        <th className="border p-2 text-left text-sm font-medium">{isBanglaMode ? "ওয়্যারহাউস" : "Warehouse"}</th>
                        <th className="border p-2 text-center text-sm font-medium">{isBanglaMode ? "পরিমাণ (বস্তা)" : "Quantity (Bag)"}</th>
                        <th className="border p-2 text-center text-sm font-medium">{isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (Kg)"}</th>
                        <th className="border p-2 text-center text-sm font-medium">{isBanglaMode ? "অ্যাকশন" : "Action"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fromProductsList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="border p-2 text-center text-gray-400 text-sm italic">
                            {isBanglaMode ? "কোনো পণ্য যোগ হয়নি" : "No products added"}
                          </td>
                        </tr>
                      ) : (
                        fromProductsList.map((item, idx) => (
                          <tr key={idx}>
                            <td className="border p-2 text-sm">{idx + 1}</td>
                            <td className="border p-2 text-sm">{item.product_name}</td>
                            <td className="border p-2 text-sm">{item.warehouse_name || "-"}</td>
                            <td className="border p-2 text-center text-sm">{item.quantity}</td>
                            <td className="border p-2 text-center text-sm">
                              {item.quantity_in_package && item.quantity
                                ? Number(item.quantity_in_package) * Number(item.quantity)
                                : "-"}
                            </td>
                            <td className="border p-2 text-center">
                              <div className="flex justify-center space-x-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditFromProduct(idx)}
                                  title={isBanglaMode ? "এডিট করুন" : "Edit"}
                                  className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFromProduct(idx)}
                                  title={isBanglaMode ? "মুছুন" : "Delete"}
                                  className="p-1 text-red-600 rounded hover:bg-red-100"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                  </svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                      {fromProductsList.length > 0 && (
                        <tr className="bg-blue-50">
                          <td colSpan={3} className="border p-2 text-sm font-semibold text-right">{isBanglaMode ? "মোট:" : "Total:"}</td>
                          <td className="border p-2 text-center text-sm font-bold">
                            {fromProductsList.reduce((s, i) => s + Number(i.quantity || 0), 0)}
                          </td>
                          <td className="border p-2 text-center text-sm font-bold">
                            {fromProductsList.reduce((s, i) => s + (Number(i.quantity_in_package || 0) * Number(i.quantity || 0)), 0)} Kg
                          </td>
                          <td className="border p-2"></td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* RIGHT: Converted Product */}
              <div className="flex flex-col gap-3 bg-gray-50 p-3 rounded-lg">
                <h3 className="font-semibold text-sm text-gray-600 uppercase tracking-wide border-b pb-2">
                  {isBanglaMode ? "রূপান্তরিত পণ্য" : "Converted Product"}
                </h3>

                {/* Input row */}
                <div className="flex gap-2 items-end flex-wrap">
                  {/* Product */}
                  <div className="flex-1 min-w-[160px]" ref={toDropdownRef}>
                    <label className="font-medium text-sm block mb-1">
                      {isBanglaMode ? "পণ্য" : "Product"}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        autoComplete="off"
                        value={toProductSearch}
                        onChange={(e) => {
                          setToProductSearch(e.target.value);
                          setToInput((prev) => ({ ...prev, product_id: "", product_name: "", warehouse_id: "", warehouse_name: "" }));
                          setToWarehouseSearch("");
                          setShowToDropdown(true);
                          fetchToProducts(e.target.value);
                        }}
                        onFocus={() => {
                          setShowToDropdown(true);
                          fetchToProducts(toProductSearch);
                        }}
                        placeholder={isBanglaMode ? "পণ্য খুঁজুন..." : "Search product..."}
                        className="border p-1.5 w-full rounded text-sm h-8"
                      />
                      {showToDropdown && (
                        <ul className="absolute w-full border bg-white shadow-lg z-10 rounded mt-1 max-h-40 overflow-y-auto">
                          {toProducts.length > 0 ? (
                            toProducts.map((product) => (
                              <li
                                key={product.product_id}
                                onClick={() => handleSelectToProduct(product)}
                                className="p-1.5 hover:bg-gray-100 cursor-pointer text-sm"
                              >
                                {product.product_name}
                                {product.quantity_in_package ? ` - ${product.quantity_in_package} Kg` : ""}
                              </li>
                            ))
                          ) : (
                            <li className="p-1.5 text-sm text-gray-400 italic">
                              {isBanglaMode ? "কোনো পণ্য পাওয়া যায়নি" : "No products found"}
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                  </div>
                  {/* Warehouse */}
                  <div className="flex-1 min-w-[160px]" ref={toWarehouseRef}>
                    <label className="font-medium text-sm block mb-1">
                      {isBanglaMode ? "ওয়্যারহাউস" : "Warehouse"}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        autoComplete="off"
                        value={toWarehouseSearch}
                        onChange={(e) => {
                          setToWarehouseSearch(e.target.value);
                          setToInput((prev) => ({ ...prev, warehouse_id: "", warehouse_name: "" }));
                          setShowToWarehouseDropdown(true);
                        }}
                        onFocus={() => setShowToWarehouseDropdown(true)}
                        disabled={!toInput.product_id}
                        placeholder={toInput.product_id ? (isBanglaMode ? "ওয়্যারহাউস খুঁজুন..." : "Search warehouse...") : (isBanglaMode ? "আগে পণ্য বাছুন" : "Select product first")}
                        className="border p-1.5 w-full rounded text-sm h-8 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      />
                      {showToWarehouseDropdown && toInput.product_id && (
                        <ul className="absolute w-full border bg-white shadow-lg z-10 rounded mt-1 max-h-40 overflow-y-auto">
                          {warehouses.filter(w => !toWarehouseSearch || w.warehouse_name.toLowerCase().includes(toWarehouseSearch.toLowerCase())).length > 0 ? (
                            warehouses
                              .filter(w => !toWarehouseSearch || w.warehouse_name.toLowerCase().includes(toWarehouseSearch.toLowerCase()))
                              .map((w) => (
                                <li
                                  key={w.id}
                                  onClick={() => {
                                    setToWarehouseSearch(w.warehouse_name);
                                    setToInput((prev) => ({ ...prev, warehouse_id: w.id, warehouse_name: w.warehouse_name }));
                                    setShowToWarehouseDropdown(false);
                                  }}
                                  className="p-1.5 hover:bg-gray-100 cursor-pointer text-sm"
                                >
                                  {w.warehouse_name}
                                </li>
                              ))
                          ) : (
                            <li className="p-1.5 text-sm text-gray-400 italic">
                              {isBanglaMode ? "কোনো ওয়্যারহাউস পাওয়া যায়নি" : "No warehouses found"}
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                  </div>
                  {/* Quantity */}
                  <div className="w-24">
                    <label className="font-medium text-sm block mb-1">
                      {isBanglaMode ? "পরিমাণ" : "Quantity (Bag)"}
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={toInput.quantity}
                      onChange={(e) => setToInput((prev) => ({ ...prev, quantity: Math.floor(Number(e.target.value)) || "" }))}
                      onKeyDown={(e) => [".", ",", "-", "e", "E"].includes(e.key) && e.preventDefault()}
                      placeholder="Qty"
                      className="border p-1.5 w-full rounded text-sm h-8"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddToProduct}
                    className={`${editToIndex !== null ? "bg-green-500" : "bg-blue-500"} text-white px-3 h-8 rounded text-sm whitespace-nowrap self-end`}
                  >
                    {editToIndex !== null
                      ? isBanglaMode ? "আপডেট" : "Update"
                      : `+ ${isBanglaMode ? "যোগ" : "Add"}`}
                  </button>
                </div>

                {/* To list table - fixed to use toInput */}
                <div className="overflow-x-auto">
                  <table className="w-full border text-sm">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="border p-2 text-left text-sm font-medium">#</th>
                        <th className="border p-2 text-left text-sm font-medium">{isBanglaMode ? "পণ্য" : "Product"}</th>
                        <th className="border p-2 text-left text-sm font-medium">{isBanglaMode ? "ওয়্যারহাউস" : "Warehouse"}</th>
                        <th className="border p-2 text-center text-sm font-medium">{isBanglaMode ? "পরিমাণ (বস্তা)" : "Quantity (Bag)"}</th>
                        <th className="border p-2 text-center text-sm font-medium">{isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (Kg)"}</th>
                        <th className="border p-2 text-center text-sm font-medium">{isBanglaMode ? "অ্যাকশন" : "Action"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {toProductsList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="border p-2 text-center text-gray-400 text-sm italic">
                            {isBanglaMode ? "কোনো পণ্য যোগ হয়নি" : "No products added"}
                          </td>
                        </tr>
                      ) : (
                        toProductsList.map((item, idx) => (
                          <tr key={idx}>
                            <td className="border p-2 text-sm">{idx + 1}</td>
                            <td className="border p-2 text-sm">{item.product_name}</td>
                            <td className="border p-2 text-sm">{item.warehouse_name || "-"}</td>
                            <td className="border p-2 text-center text-sm">{item.quantity}</td>
                            <td className="border p-2 text-center text-sm">
                              {item.quantity_in_package && item.quantity
                                ? Number(item.quantity_in_package) * Number(item.quantity)
                                : "-"}
                            </td>
                            <td className="border p-2 text-center">
                              <div className="flex justify-center space-x-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditToProduct(idx)}
                                  title={isBanglaMode ? "এডিট করুন" : "Edit"}
                                  className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveToProduct(idx)}
                                  title={isBanglaMode ? "মুছুন" : "Delete"}
                                  className="p-1 text-red-600 rounded hover:bg-red-100"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                  </svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                      {toProductsList.length > 0 && (
                        <tr className="bg-blue-50">
                          <td colSpan={3} className="border p-2 text-sm font-semibold text-right">{isBanglaMode ? "মোট:" : "Total:"}</td>
                          <td className="border p-2 text-center text-sm font-bold">
                            {toProductsList.reduce((s, i) => s + Number(i.quantity || 0), 0)}
                          </td>
                          <td className="border p-2 text-center text-sm font-bold">
                            {toProductsList.reduce((s, i) => s + (Number(i.quantity_in_package || 0) * Number(i.quantity || 0)), 0)} Kg
                          </td>
                          <td className="border p-2"></td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Remarks - full width */}
            <div className="mt-3 px-1">
              <div className="bg-gray-50 p-3 rounded-lg">
                <div>
                  <label className="font-medium text-sm block mb-1">
                    {isBanglaMode ? "মন্তব্য" : "Remarks"}
                  </label>
                  <textarea
                    name="remarks"
                    value={form.remarks}
                    onChange={handleFormChange}
                    rows={2}
                    placeholder={isBanglaMode ? "মন্তব্য লিখুন..." : "Enter remarks..."}
                    className="border p-1.5 w-full rounded text-sm resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-center p-3 space-x-6 border-t bg-gray-50 mt-3">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
              </button>
              <button
                onClick={handleSave}
                disabled={loading}
                className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 disabled:opacity-50"
              >
                {loading ? "Saving..." : isAdding
                  ? isBanglaMode ? "সেভ করুন" : "Save"
                  : isBanglaMode ? "আপডেট করুন" : "Update"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const dynamic = "force-dynamic";
export default ProductConversion;
