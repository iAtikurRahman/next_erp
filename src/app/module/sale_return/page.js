"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import { useModulePermissions } from "../../_components/PermissionsContext";

const SaleReturn = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("sale_return", "sale_return_view");
  const [userId, setUserId] = useState(null);

  const convertToBengaliNumbers = (text) => {
    if (!text) return text;
    const bengaliNumbers = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return text.toString().replace(/\d/g, (digit) => bengaliNumbers[parseInt(digit)]);
  };

  const formatReadableDate = (dateValue) => {
    if (!dateValue) return "N/A";
    const datePart = String(dateValue).split("T")[0].split(" ")[0];
    const [year, month, day] = datePart.split("-");
    if (!year || !month || !day) return datePart;
    const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
    if (Number.isNaN(parsedDate.getTime())) return datePart;
    const locale = isBanglaMode ? "bn-BD" : "en-GB";
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(parsedDate);
  };

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
  }, []);

  const [saleReturns, setSaleReturns] = useState([]);
  const [filters, setFilters] = useState({
    ownerNameName: "",
    organization_name: "",
    start_date: "",
    end_date: "",
  });
  const [newReturn, setNewReturn] = useState({
    sale_id: "",
    customer_id: "",
    return_date: "",
    return_reason: "",
    return_products: [],
    product_package_id: "",
    product_package: "",
    quantity: "",
    product_unit_price: "",
    product_total_price: 0,
    editIndex: null,
  });

  const [editReturnId, setEditReturnId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("sale_return_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("sale_return_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);

  // Sale search
  const [searchTermSale, setSearchTermSale] = useState("");
  const [showDropdownSale, setShowDropdownSale] = useState(false);
  const [sales, setSales] = useState([]);
  const [selectedSale, setSelectedSale] = useState(null);
  const [saleProducts, setSaleProducts] = useState([]);
  const [alreadyReturned, setAlreadyReturned] = useState(null);

  const dropdownRef = useRef(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("sale_return_page", currentPage);
    }
  }, [currentPage]);

  const handleBarModeChange = (mode) => setIsBarMode(mode);
  const handleLanguageChange = (lang) => setIsBanglaMode(lang);
  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  // Fetch token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data && response.data.token) setToken(response.data.token);
      } catch (error) {
        setFeedbackMessage(`Failed to retrieve token: ${error.message}`);
      }
    };
    fetchToken();
  }, []);

  // Fetch sale returns
  useEffect(() => {
    if (token && currentPage) fetchSaleReturns();
  }, [token, currentPage, filters.ownerNameName, filters.organization_name, filters.start_date, filters.end_date]);

  const fetchSaleReturns = async () => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/sale_return", {
        params: {
          page: currentPage,
          owner_name: filters.ownerNameName,
          organization_name: filters.organization_name,
          start_date: filters.start_date,
          end_date: filters.end_date,
        },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.sale_returns)) {
        setSaleReturns(response.data.sale_returns);
        setTotalPages(Math.ceil((response.data.total || 0) / 10));
      }
    } catch (error) {
      console.error("Error fetching sale returns:", error);
      setFeedbackMessage("Failed to fetch sale returns");
    } finally {
      setLoading(false);
    }
  };

  // Search sales by invoice
  const searchSales = async (term) => {
    if (!token || !term) { setSales([]); return; }
    try {
      const response = await axios.get("/api/auth/sale", {
        params: { invoice_number: term, page: 1 },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.sales)) {
        setSales(response.data.sales);
      }
    } catch (error) {
      console.error("Error searching sales:", error);
    }
  };

  const handleSelectSale = async (sale) => {
    setSelectedSale(sale);
    setSearchTermSale(sale.invoice_number);
    setShowDropdownSale(false);
    setAlreadyReturned(null);

    // Check if this sale already has a return
    if (isAdding) {
      try {
        const checkResponse = await axios.get("/api/auth/sale_return", {
          params: { sale_id: sale.id, page: 1 },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (checkResponse.data?.sale_returns?.length > 0) {
          const existingReturn = checkResponse.data.sale_returns[0];
          setAlreadyReturned(existingReturn.invoice_number);
          setSaleProducts([]);
          setNewReturn((prev) => ({ ...prev, sale_id: "", customer_id: "" }));
          return;
        }
      } catch (error) {
        console.error("Error checking existing return:", error);
      }
    }

    // Parse sale products
    let products = [];
    try {
      products = sale.sale_products_all ? JSON.parse(sale.sale_products_all) : [];
    } catch (e) {
      products = [];
    }
    setSaleProducts(products);

    setNewReturn((prev) => ({
      ...prev,
      sale_id: sale.id,
      customer_id: sale.customer_id,
    }));
  };

  // Add product to return list
  const handleAddProduct = () => {
    if (!newReturn.product_package_id || !newReturn.quantity) {
      alert(isBanglaMode ? "পণ্যের তথ্য পূরণ করুন" : "Please fill product details");
      return;
    }

    const qty = Number(newReturn.quantity);
    const unitPrice = Number(newReturn.product_unit_price || 0);
    const totalPrice = unitPrice * qty;

    const product = {
      product_package_id: newReturn.product_package_id,
      product_package: newReturn.product_package,
      quantity: qty,
      product_unit_price: unitPrice,
      product_total_price: totalPrice,
    };

    let updatedProducts;
    if (newReturn.editIndex !== null) {
      updatedProducts = [...newReturn.return_products];
      updatedProducts[newReturn.editIndex] = product;
    } else {
      updatedProducts = [...newReturn.return_products, product];
    }

    setNewReturn({
      ...newReturn,
      return_products: updatedProducts,
      product_package_id: "",
      product_package: "",
      quantity: "",
      product_unit_price: "",
      product_total_price: 0,
      editIndex: null,
    });
  };

  const handleEditProduct = (index) => {
    const product = newReturn.return_products[index];
    setNewReturn({
      ...newReturn,
      product_package_id: product.product_package_id,
      product_package: product.product_package,
      quantity: product.quantity,
      product_unit_price: product.product_unit_price,
      product_total_price: product.product_total_price,
      editIndex: index,
    });
  };

  const handleDeleteProduct = (index) => {
    const updatedProducts = newReturn.return_products.filter((_, i) => i !== index);
    setNewReturn({ ...newReturn, return_products: updatedProducts });
  };

  const handleSelectSaleProduct = (product) => {
    setNewReturn((prev) => ({
      ...prev,
      product_package_id: product.product_package_id,
      product_package: product.product_package,
      product_unit_price: product.product_unit_price,
    }));
  };

  // Add new return
  const handleAddReturn = () => {
    setIsAdding(true);
    setEditReturnId(null);
    setSelectedSale(null);
    setSearchTermSale("");
    setSaleProducts([]);
    setAlreadyReturned(null);
    setNewReturn({
      sale_id: "",
      customer_id: "",
      return_date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16),
      return_reason: "",
      return_products: [],
      product_package_id: "",
      product_package: "",
      quantity: "",
      product_unit_price: "",
      product_total_price: 0,
      editIndex: null,
    });
    setIsModalOpen(true);
  };

  // Edit existing return
  const handleEditReturn = (sr) => {
    let returnProducts = [];
    try {
      returnProducts = sr.return_products_all ? JSON.parse(sr.return_products_all) : [];
    } catch (e) {
      returnProducts = [];
    }

    setEditReturnId(sr.id);
    setIsAdding(false);
    setSearchTermSale(sr.sale_invoice_number || "");
    setSelectedSale({ id: sr.sale_id, customer_id: sr.customer_id });

    const returnDate = sr.return_date ? sr.return_date.replace(" ", "T").slice(0, 16) : "";
    setNewReturn({
      sale_id: sr.sale_id,
      customer_id: sr.customer_id,
      return_date: returnDate,
      return_reason: sr.return_reason || "",
      return_products: returnProducts.map((p) => ({
        product_package_id: p.product_package_id,
        product_package: p.product_package || "Unknown",
        quantity: Number(p.quantity),
        product_unit_price: Number(p.product_unit_price),
        product_total_price: Number(p.product_total_price),
      })),
      product_package_id: "",
      product_package: "",
      quantity: "",
      product_unit_price: "",
      product_total_price: 0,
      editIndex: null,
    });
    setIsModalOpen(true);
  };

  // Save return
  const handleSaveReturn = async () => {
    if (!newReturn.sale_id || !newReturn.customer_id) {
      setFeedbackMessage(isBanglaMode ? "বিক্রয় নির্বাচন করুন" : "Please select a sale");
      return;
    }
    if (newReturn.return_products.length === 0) {
      setFeedbackMessage(isBanglaMode ? "পণ্য যোগ করুন" : "Please add at least one product");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        sale_id: newReturn.sale_id,
        customer_id: newReturn.customer_id,
        return_date: newReturn.return_date,
        return_reason: newReturn.return_reason,
        return_products: newReturn.return_products,
        created_by: userId,
        updated_by: userId,
      };

      let response;
      if (isAdding) {
        response = await axios.post("/api/auth/sale_return", payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        response = await axios.put("/api/auth/sale_return", { ...payload, id: editReturnId }, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }

      if (response.data.success) {
        await fetchSaleReturns();
        setFeedbackMessage(isAdding ? "Sale return added!" : "Sale return updated!");
        setIsModalOpen(false);
      } else {
        setFeedbackMessage(response.data.message || "Failed to save");
      }
    } catch (error) {
      console.error("Error saving sale return:", error);
      setFeedbackMessage(`Error: ${error.response?.data?.message || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Delete return
  const handleDeleteReturn = async (id) => {
    if (!confirm(isBanglaMode ? "আপনি কি নিশ্চিত?" : "Are you sure you want to delete?")) return;
    try {
      const response = await axios.delete(`/api/auth/sale_return?id=${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data.success) {
        await fetchSaleReturns();
        setFeedbackMessage("Sale return deleted!");
      }
    } catch (error) {
      setFeedbackMessage("Failed to delete sale return");
    }
  };

  // View PDF
  const handleViewReturn = (sr) => {
    window.open(`/module/sale_return/view/${sr.id}`, "_blank");
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdownSale(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const totalReturnAmount = newReturn.return_products.reduce(
    (sum, p) => sum + Number(p.product_total_price || 0), 0
  );

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 min-h-[calc(100vh-72px)] bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "বিক্রয় ফেরত ব্যবস্থাপনা" : "Sale Return Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="text"
            name="ownerNameName"
            autoComplete="off"
            placeholder={isBanglaMode ? "মালিকের নামে ফিল্টার" : "Filter by Owner Name"}
            value={filters.ownerNameName}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="text"
            name="organization_name"
            autoComplete="off"
            placeholder={isBanglaMode ? "প্রতিষ্ঠানের নামে ফিল্টার" : "Filter by Organization"}
            value={filters.organization_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="date"
            name="start_date"
            value={filters.start_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="date"
            name="end_date"
            value={filters.end_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          {canAdd && <button
            onClick={handleAddReturn}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "ফেরত যোগ করুন" : "Add Sale Return"}
          </button>}
        </div>

        {/* Table */}
        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200 text-center">
                <tr>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "রিটার্ন তারিখ" : "Return Date"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "রিটার্ন ইনভয়েস" : "Return Invoice"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "মালিকের নাম" : "Owner Name"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিমাণ" : "Amount"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "তৈরি করেছেন" : "Created By"}</th>
                  <th className="py-2 px-4 text-right">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {saleReturns.map((sr, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">{formatReadableDate(sr.return_date)}</td>
                    <td className="py-2 px-4 text-center">{sr.invoice_number || "N/A"}</td>
                    <td className="py-2 px-4 text-center">{sr.owner_name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">{sr.customer_organization_name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">
                      {sr.total_return_amount
                        ? isBanglaMode
                          ? convertToBengaliNumbers(Number(sr.total_return_amount).toLocaleString())
                          : Number(sr.total_return_amount).toLocaleString()
                        : "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">{sr.created_by_name || "N/A"}</td>
                    <td className="py-2 px-4 text-right">
                      <div className="justify-center space-x-4">
                        {canEdit && <button
                          onClick={() => handleEditReturn(sr)}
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
                          onClick={() => handleDeleteReturn(sr.id)}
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
                        <button
                          onClick={() => handleViewReturn(sr)}
                          title="View"
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path
                              fillRule="evenodd"
                              d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {saleReturns.length === 0 && (
                  <tr>
                    <td colSpan="7" className="py-4 text-center text-gray-500">
                      {isBanglaMode ? "কোন ফেরত পাওয়া যায়নি" : "No sale returns found"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="mt-4 mb-2 flex justify-between items-center">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পেছনে" : "Previous"}
              </button>
              <div className="flex items-center gap-2">
                {Array.from({ length: totalPages || 1 }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === (totalPages || 1) || Math.abs(p - currentPage) <= 2)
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
                        onClick={() => setCurrentPage(item)}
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
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পরবর্তী" : "Next"}
              </button>
            </div>
          </div>
        )}

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl w-11/12 max-w-5xl max-h-[90vh] overflow-y-auto p-6">
              <h2 className="text-xl font-bold mb-4">
                {isAdding
                  ? isBanglaMode ? "নতুন বিক্রয় ফেরত" : "New Sale Return"
                  : isBanglaMode ? "বিক্রয় ফেরত সম্পাদনা" : "Edit Sale Return"}
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                {/* Sale Search */}
                <div className="relative" ref={dropdownRef}>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "বিক্রয় ইনভয়েস অনুসন্ধান" : "Search Sale Invoice"}
                  </label>
                  <input
                    type="text"
                    value={searchTermSale}
                    onChange={(e) => {
                      setSearchTermSale(e.target.value);
                      setShowDropdownSale(true);
                      searchSales(e.target.value);
                    }}
                    onFocus={() => setShowDropdownSale(true)}
                    placeholder={isBanglaMode ? "ইনভয়েস নম্বর লিখুন..." : "Type invoice number..."}
                    className="w-full border border-gray-300 rounded p-2"
                    autoComplete="off"
                  />
                  {showDropdownSale && sales.length > 0 && (
                    <div className="absolute z-10 w-full bg-white border border-gray-300 rounded mt-1 max-h-48 overflow-y-auto shadow-lg">
                      {sales.map((sale) => (
                        <div
                          key={sale.id}
                          className="p-2 hover:bg-gray-100 cursor-pointer border-b"
                          onClick={() => handleSelectSale(sale)}
                        >
                          <div className="font-medium">{sale.invoice_number}</div>
                          <div className="text-xs text-gray-500">
                            {sale.customer_organization_name || sale.owner_name} — ৳{sale.total_sale_amount}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Return Date */}
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "ফেরত তারিখ" : "Return Date"}
                  </label>
                  <input
                    type="datetime-local"
                    value={newReturn.return_date}
                    onChange={(e) => setNewReturn({ ...newReturn, return_date: e.target.value })}
                    className="w-full border border-gray-300 rounded p-2"
                  />
                </div>

                {/* Return Reason */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "ফেরতের কারণ" : "Return Reason"}
                  </label>
                  <textarea
                    value={newReturn.return_reason}
                    onChange={(e) => setNewReturn({ ...newReturn, return_reason: e.target.value })}
                    placeholder={isBanglaMode ? "ফেরতের কারণ লিখুন..." : "Enter return reason..."}
                    className="w-full border border-gray-300 rounded p-2"
                    rows={2}
                  />
                </div>

                {/* Selected Sale Info */}
                {selectedSale && !alreadyReturned && (
                  <div className="md:col-span-2 bg-gray-50 p-3 rounded">
                    <p className="text-sm leading-tight">
                      <strong>{isBanglaMode ? "প্রতিষ্ঠানের নাম:" : "Organization Name:"}</strong>{" "}
                      {selectedSale.customer_organization_name || selectedSale.owner_name || "N/A"}
                    </p>
                    <p className="text-sm leading-tight mt-1">
                      <strong>{isBanglaMode ? "মোট বিক্রয়:" : "Total Sale:"}</strong> ৳{selectedSale.total_sale_amount}
                    </p>
                  </div>
                )}

                {/* Already Returned Warning */}
                {alreadyReturned && (
                  <div className="md:col-span-2 bg-red-50 border border-red-300 rounded-lg p-4 flex items-start gap-3">
                    <div className="flex-shrink-0 mt-0.5">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-red-800 font-semibold text-sm">
                        {isBanglaMode
                          ? "⚠ এই ইনভয়েসে ইতোমধ্যে রিটার্ন করা হয়েছে!"
                          : "⚠ This invoice already has a return!"}
                      </p>
                      <p className="text-red-600 text-sm mt-1">
                        {isBanglaMode
                          ? `রিটার্ন ইনভয়েস নম্বর: ${alreadyReturned}। একই বিক্রয় ইনভয়েসে পুনরায় রিটার্ন করা যাবে না। অনুগ্রহ করে অন্য একটি ইনভয়েস নির্বাচন করুন।`
                          : `Return Invoice: ${alreadyReturned}. You cannot create another return for the same sale invoice. Please select a different invoice.`}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Product Selection from Sale */}
              {saleProducts.length > 0 && (
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2">
                    {isBanglaMode ? "বিক্রয় থেকে পণ্য নির্বাচন করুন" : "Select Product from Sale"}
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {saleProducts.map((p, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSelectSaleProduct(p)}
                        className={`p-2 border rounded text-sm text-left hover:bg-blue-50 ${
                          newReturn.product_package_id === p.product_package_id
                            ? "bg-blue-100 border-blue-500"
                            : "border-gray-300"
                        }`}
                      >
                        <div className="font-medium">{p.product_package || "Product"}</div>
                        <div className="text-xs text-gray-500">
                          {isBanglaMode ? "পরিমাণ" : "Quantity"}: {p.quantity} {isBanglaMode ? "ব্যাগ" : "bag"} {isBanglaMode ? "মূল্য" : "Amount"}: {p.product_unit_price} {isBanglaMode ? "টাকা" : "Taka"}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Product Input */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "পণ্য" : "Product"}
                  </label>
                  <input
                    type="text"
                    value={newReturn.product_package}
                    readOnly
                    className="w-full border border-gray-300 rounded p-2 bg-gray-50"
                    placeholder={isBanglaMode ? "উপরে থেকে নির্বাচন করুন" : "Select from above"}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "একক মূল্য" : "Unit Price"}
                  </label>
                  <input
                    type="number"
                    value={newReturn.product_unit_price}
                    onChange={(e) => setNewReturn({ ...newReturn, product_unit_price: e.target.value })}
                    className="w-full border border-gray-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {isBanglaMode ? "পরিমাণ" : "Quantity"}
                  </label>
                  <input
                    type="number"
                    value={newReturn.quantity}
                    onChange={(e) => setNewReturn({ ...newReturn, quantity: e.target.value })}
                    className="w-full border border-gray-300 rounded p-2"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    onClick={handleAddProduct}
                    className="w-full bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600"
                  >
                    {newReturn.editIndex !== null
                      ? isBanglaMode ? "আপডেট" : "Update"
                      : isBanglaMode ? "যোগ করুন" : "Add"}
                  </button>
                </div>
              </div>

              {/* Return Products Table */}
              {newReturn.return_products.length > 0 && (
                <table className="w-full bg-white border rounded mb-4">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="py-2 px-3 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                      <th className="py-2 px-3 text-center">{isBanglaMode ? "পণ্য" : "Product"}</th>
                      <th className="py-2 px-3 text-center">{isBanglaMode ? "পরিমাণ (ব্যাগ)" : "Quantity (Bag)"}</th>
                      <th className="py-2 px-3 text-center">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</th>
                      <th className="py-2 px-3 text-center">{isBanglaMode ? "মোট" : "Total"}</th>
                      <th className="py-2 px-3 text-right">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {newReturn.return_products.map((p, idx) => (
                      <tr key={idx} className="border-t">
                        <td className="py-2 px-3 text-left">{isBanglaMode ? convertToBengaliNumbers(idx + 1) : idx + 1}</td>
                        <td className="py-2 px-3 text-center">{p.product_package}</td>
                        <td className="py-2 px-3 text-center">{isBanglaMode ? convertToBengaliNumbers(p.quantity) : p.quantity}</td>
                        <td className="py-2 px-3 text-center">{isBanglaMode ? convertToBengaliNumbers(p.product_unit_price) : p.product_unit_price}</td>
                        <td className="py-2 px-3 text-center">{isBanglaMode ? convertToBengaliNumbers(p.product_total_price.toFixed(2)) : p.product_total_price.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right">
                          <div className="justify-center space-x-4">
                            <button
                              onClick={() => handleEditProduct(idx)}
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
                            <button
                              onClick={() => handleDeleteProduct(idx)}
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
                          </div>
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t bg-gray-50 font-bold">
                      <td colSpan={4} className="py-2 px-3 text-left">
                        {isBanglaMode ? "মোট ফেরত:" : "Total Return:"}
                      </td>
                      <td className="py-2 px-3 text-right">৳{totalReturnAmount.toFixed(2)}</td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              )}

              {/* Modal Actions */}
              <div className="flex justify-end space-x-4 mt-4">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                >
                  {isBanglaMode ? "বাতিল" : "Cancel"}
                </button>
                <button
                  onClick={handleSaveReturn}
                  disabled={loading}
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
                >
                  {loading
                    ? isBanglaMode ? "সংরক্ষণ হচ্ছে..." : "Saving..."
                    : isAdding
                      ? isBanglaMode ? "সংরক্ষণ করুন" : "Save"
                      : isBanglaMode ? "আপডেট করুন" : "Update"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default SaleReturn;
