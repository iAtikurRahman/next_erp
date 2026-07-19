"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import { createPrintableCompanyHeader } from "../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../_components/PermissionsContext";

const DamageProduct = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("damage_product", "damage_product_view");
  const [userId, setUserId] = useState(null);
  const [isClient, setIsClient] = useState(false);

  const convertToBengaliNumbers = (text) => {
    if (!text && text !== 0) return text;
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

  const getTodayDate = () => new Date().toISOString().split("T")[0];

  useEffect(() => {
    setIsClient(true);
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
  }, []);

  const [damageProducts, setDamageProducts] = useState([]);
  const [filters, setFilters] = useState({
    product_package: "",
    start_date: "",
    end_date: "",
  });
  const filtersRef = useRef(filters);
  useEffect(() => { filtersRef.current = filters; }, [filters]);

  const emptyForm = {
    id: null,
    loss_id: null,
    damage_date: getTodayDate(),
    product_package_id: "",
    product_package: "",
    warehouse_id: "",
    warehouse_name: "",
    quantity: "",
    unit_price: "",
    total_price: 0,
    reason: "",
  };
  const [form, setForm] = useState(emptyForm);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("inventory_loss_page") || "1", 10);
      if (saved > 1) { sessionStorage.removeItem("inventory_loss_page"); return saved; }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);

  // single-item edit state
  const [searchTermProduct, setSearchTermProduct] = useState("");
  const [showDropdownProduct, setShowDropdownProduct] = useState(false);
  const [products, setProducts] = useState([]);
  const dropdownRef = useRef(null);

  // warehouse state
  const [warehouses, setWarehouses] = useState([]);
  const [warehousesWithStock, setWarehousesWithStock] = useState([]);
  const [editWarehousesWithStock, setEditWarehousesWithStock] = useState([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);
  const [selectedProductPrice, setSelectedProductPrice] = useState(0);

  // multi-row add state
  const emptyRow = () => ({ id: null, product_package_id: "", product_package: "", warehouse_id: "", warehouse_name: "", searchTerm: "", quantity: "", unit_price: "", total_price: 0 });
  const [rows, setRows] = useState([]);
  const [editRows, setEditRows] = useState([]);
  const [inputRow, setInputRow] = useState(emptyRow());
  const [inputEditIndex, setInputEditIndex] = useState(null);
  const [showInputDropdown, setShowInputDropdown] = useState(false);
  const [rowProducts, setRowProducts] = useState([]);
  const rowDropdownRef = useRef(null);

  useEffect(() => {
    if (typeof window !== "undefined") sessionStorage.setItem("inventory_loss_page", currentPage);
  }, [currentPage]);

  const handleBarModeChange = (mode) => setIsBarMode(mode);
  const handleLanguageChange = (lang) => setIsBanglaMode(lang);

  const handleFilterChange = (e) => {
    setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setCurrentPage(1);
  };

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data?.token) setToken(response.data.token);
        else throw new Error("Token not found");
      } catch (error) {
        setFeedbackMessage(`Failed to retrieve token: ${error.message}`);
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (token) fetchDamageProducts();
  }, [token, currentPage, filters.product_package, filters.start_date, filters.end_date]);

  const fetchDamageProducts = async () => {
    setLoading(true);
    try {
      const f = filtersRef.current;
      const response = await axios.get("/api/auth/inventory_loss", {
        params: { page: currentPage, product_package: f.product_package, start_date: f.start_date, end_date: f.end_date },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.damage_products)) {
        setDamageProducts(response.data.damage_products);
        setTotalPages(Math.ceil((response.data.total || 0) / 10));
      }
    } catch (error) {
      console.error("Error fetching damage products:", error);
      setFeedbackMessage("Failed to fetch damage products");
    } finally {
      setLoading(false);
    }
  };

  const fetchAllForExport = async () => {
    const f = filtersRef.current;
    const response = await axios.get("/api/auth/inventory_loss", {
      params: { fetchAll: "true", product_package: f.product_package, start_date: f.start_date, end_date: f.end_date },
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data?.damage_products || [];
  };

  const fetchProducts = async (searchTerm = "") => {
    if (!token) return;
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { name: searchTerm },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.products)) setProducts(response.data.products);
    } catch (error) {
      console.error("Error fetching products:", error);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setShowDropdownProduct(false);
      if (rowDropdownRef.current && !rowDropdownRef.current.contains(event.target)) setShowInputDropdown(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (showDropdownProduct && products.length === 0) fetchProducts();
  }, [showDropdownProduct]);

  const handleSearchProductChange = (e) => {
    setSearchTermProduct(e.target.value);
    fetchProducts(e.target.value);
    setShowDropdownProduct(true);
    setForm((prev) => ({ ...prev, product_package_id: "", product_package: "" }));
  };

  const handleSelectProduct = (product) => {
    setSearchTermProduct(product.product_name);
    setForm((prev) => ({ ...prev, product_package_id: product.product_id, product_package: product.product_name, warehouse_id: "", warehouse_name: "" }));
    setShowDropdownProduct(false);
    fetchWarehousesWithStock(product.product_id, true);
  };

  // production-style input panel handlers
  const handleInputSearch = (value) => {
    setInputRow((prev) => ({ ...prev, searchTerm: value, product_package_id: "", product_package: "" }));
    setShowInputDropdown(true);
    fetchRowProducts(value);
  };

  const handleInputSelectProduct = (product) => {
    setSelectedProductPrice(product.package_wise_unit_price || 0);
    setInputRow((prev) => ({ ...prev, product_package_id: product.product_id, product_package: product.product_name, searchTerm: product.product_name, warehouse_id: "", warehouse_name: "", unit_price: "", total_price: 0 }));
    setShowInputDropdown(false);
    setRowProducts([]);
    fetchWarehousesWithStock(product.product_id, false);
  };

  const handleInputChange = (field, value) => {
    setInputRow((prev) => {
      const updated = { ...prev, [field]: value };
      updated.total_price = parseFloat(updated.quantity || 0) * parseFloat(updated.unit_price || 0);
      return updated;
    });
  };

  const addToList = () => {
    if (!inputRow.product_package || !inputRow.quantity) return;
    if (inputEditIndex !== null) {
      setRows((prev) => prev.map((r, i) => i === inputEditIndex ? { ...inputRow } : r));
      setInputEditIndex(null);
    } else {
      setRows((prev) => [...prev, { ...inputRow }]);
    }
    setInputRow(emptyRow());
    setRowProducts([]);
  };

  const editFromList = (index) => {
    setInputRow({ ...rows[index] });
    setInputEditIndex(index);
    setShowInputDropdown(false);
  };

  const deleteFromList = (index) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
    if (inputEditIndex === index) { setInputRow(emptyRow()); setInputEditIndex(null); }
  };

  const fetchWarehouses = async () => {
    if (!token) return;
    try {
      const response = await axios.get("/api/auth/administration/warehouse", {
        params: { action: "warehouses" },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.data)) setWarehouses(response.data.data);
    } catch (error) {
      console.error("Error fetching warehouses:", error);
    }
  };

  const fetchWarehousesWithStock = async (productId, isEdit = false) => {
    if (!token || !productId) {
      if (isEdit) setEditWarehousesWithStock([]);
      else setWarehousesWithStock([]);
      return;
    }
    setLoadingWarehouses(true);
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { action: "warehouses_with_stock", product_id: productId },
        headers: { Authorization: `Bearer ${token}` },
      });
      const list = response.data?.warehouses || [];
      if (isEdit) setEditWarehousesWithStock(list);
      else setWarehousesWithStock(list);
    } catch (error) {
      console.error("Error fetching warehouses with stock:", error);
      if (isEdit) setEditWarehousesWithStock([]);
      else setWarehousesWithStock([]);
    } finally {
      setLoadingWarehouses(false);
    }
  };

  const fetchRowProducts = async (searchTerm = "") => {
    if (!token) return;
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { name: searchTerm },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.products)) setRowProducts(response.data.products);
    } catch (error) {
      console.error("Error fetching products:", error);
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const updated = { ...prev, [name]: value };
      updated.total_price = parseFloat(updated.quantity || 0) * parseFloat(updated.unit_price || 0);
      return updated;
    });
  };

  const fetchItemsByLossId = async (lossId) => {
    if (!token || !lossId) return;
    try {
      const response = await axios.get("/api/auth/inventory_loss", {
        params: { loss_id: lossId, fetchAll: "true" },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.damage_products)) {
        setEditRows(response.data.damage_products.map((item) => ({
          id: item.id,
          loss_id: item.loss_id,
          product_package_id: item.product_package_id || "",
          product_package: item.product_package || "",
          warehouse_id: item.warehouse_id || "",
          warehouse_name: item.warehouse_name || "",
          searchTerm: item.product_package || "",
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_price: item.total_price,
        })));
      }
    } catch (error) {
      console.error("Error fetching items for loss:", error);
    }
  };

  const openAddModal = () => {
    setForm({ ...emptyForm, damage_date: getTodayDate() });
    setRows([]);
    setInputRow(emptyRow());
    setInputEditIndex(null);
    setShowInputDropdown(false);
    setRowProducts([]);
    setWarehousesWithStock([]);
    setIsEditing(false);
    setIsModalOpen(true);
    setFeedbackMessage("");
    fetchRowProducts("");
    if (warehouses.length === 0) fetchWarehouses();
  };

  const openEditModal = (item) => {
    setForm({
      ...emptyForm,
      loss_id: item.loss_id || null,
      damage_date: item.damage_date ? String(item.damage_date).split("T")[0].split(" ")[0] : getTodayDate(),
      reason: item.reason || "",
    });
    setEditRows([]);
    setInputRow(emptyRow());
    setInputEditIndex(null);
    setShowInputDropdown(false);
    setRowProducts([]);
    setWarehousesWithStock([]);
    setIsEditing(true);
    setIsModalOpen(true);
    setFeedbackMessage("");
    fetchItemsByLossId(item.loss_id);
    if (warehouses.length === 0) fetchWarehouses();
  };

  const editFromEditRows = (index) => {
    const row = editRows[index];
    setInputRow({
      id: row.id,
      product_package_id: row.product_package_id,
      product_package: row.product_package,
      warehouse_id: row.warehouse_id,
      warehouse_name: row.warehouse_name,
      searchTerm: row.product_package,
      quantity: row.quantity,
      unit_price: row.unit_price,
      total_price: row.total_price,
    });
    setInputEditIndex(index);
    setShowInputDropdown(false);
    setRowProducts([]);
    setWarehousesWithStock([]);
    setSelectedProductPrice(row.unit_price || 0);
    if (row.product_package_id) fetchWarehousesWithStock(row.product_package_id, false);
  };

  const handleUpdateItem = async () => {
    if (!inputRow.id || !inputRow.product_package_id || !inputRow.quantity) {
      setFeedbackMessage(isBanglaMode ? "পণ্য ও পরিমাণ দিন" : "Product and quantity are required");
      return;
    }
    try {
      await axios.put("/api/auth/inventory_loss", {
        id: inputRow.id,
        loss_id: form.loss_id,
        damage_date: form.damage_date,
        product_package_id: inputRow.product_package_id,
        warehouse_id: inputRow.warehouse_id || null,
        quantity: inputRow.quantity,
        unit_price: inputRow.unit_price,
        reason: form.reason,
        updated_by: userId,
      }, { headers: { Authorization: `Bearer ${token}` } });
      await fetchItemsByLossId(form.loss_id);
      setInputRow(emptyRow());
      setInputEditIndex(null);
      setRowProducts([]);
      setWarehousesWithStock([]);
      setFeedbackMessage(isBanglaMode ? "আপডেট সফল হয়েছে" : "Updated successfully");
      setTimeout(() => setFeedbackMessage(""), 2000);
    } catch (error) {
      setFeedbackMessage(isBanglaMode ? "আপডেট ব্যর্থ হয়েছে" : `Update failed: ${error.response?.data?.message || error.message}`);
    }
  };

  const handleAddItemToEdit = async () => {
    if (!inputRow.product_package_id || !inputRow.quantity) {
      setFeedbackMessage(isBanglaMode ? "পণ্য ও পরিমাণ দিন" : "Product and quantity are required");
      return;
    }
    try {
      await axios.post("/api/auth/inventory_loss", {
        loss_id: form.loss_id,
        damage_date: form.damage_date,
        product_package_id: inputRow.product_package_id,
        warehouse_id: inputRow.warehouse_id || null,
        quantity: inputRow.quantity,
        unit_price: inputRow.unit_price,
        total_price: inputRow.total_price,
        reason: form.reason,
        created_by: userId,
      }, { headers: { Authorization: `Bearer ${token}` } });
      await fetchItemsByLossId(form.loss_id);
      setInputRow(emptyRow());
      setRowProducts([]);
      setWarehousesWithStock([]);
      setFeedbackMessage(isBanglaMode ? "পণ্য যোগ সফল হয়েছে" : "Product added successfully");
      setTimeout(() => setFeedbackMessage(""), 2000);
    } catch (error) {
      setFeedbackMessage(isBanglaMode ? "পণ্য যোগ ব্যর্থ হয়েছে" : `Add failed: ${error.response?.data?.message || error.message}`);
    }
  };

  const handleSubmit = async () => {
    if (isEditing) {
      try {
        await axios.put("/api/auth/inventory_loss", {
          updateHeaderOnly: true,
          loss_id: form.loss_id,
          damage_date: form.damage_date,
          reason: form.reason,
          updated_by: userId,
        }, { headers: { Authorization: `Bearer ${token}` } });
        setIsModalOpen(false);
        fetchDamageProducts();
      } catch (error) {
        setFeedbackMessage(isBanglaMode ? "আপডেট ব্যর্থ হয়েছে" : `Update failed: ${error.response?.data?.message || error.message}`);
      }
    } else {
      if (rows.length === 0) {
        setFeedbackMessage(isBanglaMode ? "কমপক্ষে একটি পণ্য যুক্ত করুন" : "Add at least one product");
        return;
      }
      try {
        await axios.post("/api/auth/inventory_loss", {
          damage_date: form.damage_date,
          reason: form.reason,
          created_by: userId,
          items: rows.map((row) => ({
            product_package_id: row.product_package_id,
            warehouse_id: row.warehouse_id || null,
            quantity: row.quantity,
            unit_price: row.unit_price,
            total_price: row.total_price,
          })),
        }, { headers: { Authorization: `Bearer ${token}` } });
        setIsModalOpen(false);
        fetchDamageProducts();
      } catch (error) {
        setFeedbackMessage(isBanglaMode ? "সংরক্ষণ ব্যর্থ হয়েছে" : `Save failed: ${error.response?.data?.message || error.message}`);
      }
    }
  };

  const handleDelete = async (id, loss_id) => {
    if (!window.confirm(isBanglaMode ? "মুছে ফেলতে চান?" : "Are you sure you want to delete?")) return;
    try {
      await axios.delete("/api/auth/inventory_loss", { data: { id, loss_id }, headers: { Authorization: `Bearer ${token}` } });
      fetchDamageProducts();
    } catch (error) {
      console.error("Delete error:", error);
      setFeedbackMessage(isBanglaMode ? "মুছতে ব্যর্থ হয়েছে" : "Delete failed");
    }
  };

  const handleDeleteLoss = async (loss_id) => {
    if (!window.confirm(isBanglaMode ? "এই লস রেকর্ড সম্পূর্ণ মুছে ফেলতে চান?" : "Delete this entire loss record?")) return;
    try {
      await axios.delete("/api/auth/inventory_loss", { data: { loss_id }, headers: { Authorization: `Bearer ${token}` } });
      fetchDamageProducts();
    } catch (error) {
      console.error("Delete loss error:", error);
      setFeedbackMessage(isBanglaMode ? "মুছতে ব্যর্থ হয়েছে" : "Delete failed");
    }
  };

  const handleDeleteEditRow = async (row, index) => {
    if (!window.confirm(isBanglaMode ? "এই পণ্যটি মুছে ফেলতে চান?" : "Delete this product item?")) return;
    try {
      await axios.delete("/api/auth/inventory_loss", {
        data: { id: row.id, loss_id: form.loss_id },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (inputEditIndex === index) {
        setInputRow(emptyRow());
        setInputEditIndex(null);
      }
      await fetchItemsByLossId(form.loss_id);
      setFeedbackMessage(isBanglaMode ? "পণ্য মুছে ফেলা হয়েছে" : "Product deleted successfully");
      setTimeout(() => setFeedbackMessage(""), 2000);
    } catch (error) {
      console.error("Delete edit row error:", error);
      setFeedbackMessage(isBanglaMode ? "মুছতে ব্যর্থ হয়েছে" : `Delete failed: ${error.response?.data?.message || error.message}`);
    }
  };

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  };

  const handleDownloadPDF = async () => {
    if (!isClient || typeof window === "undefined") return;
    try {
      setFeedbackMessage(isBanglaMode ? "PDF প্রস্তুত হচ্ছে..." : "Preparing PDF...");
      const allData = await fetchAllForExport();
      if (!allData.length) { setFeedbackMessage(isBanglaMode ? "কোনো ডেটা নেই" : "No data available"); return; }

      const html2pdf = (await import("html2pdf.js")).default;
      const reportTitle = isBanglaMode ? "ইনভেন্টরি লস রিপোর্ট" : "Inventory Loss Report";
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const tableRows = allData.map((item, idx) => `
        <tr style="${idx % 2 === 0 ? "background:#fafafa" : "background:#fff"}">
          <td style="padding:6px 4px;border:1px solid #ddd;text-align:center;">${idx + 1}</td>
          <td style="padding:6px 4px;border:1px solid #ddd;">${formatReadableDate(item.damage_date)}</td>
          <td style="padding:6px 4px;border:1px solid #ddd;">${item.product_package || "N/A"}</td>
          <td style="padding:6px 4px;border:1px solid #ddd;text-align:right;">${Number(item.quantity).toLocaleString()}</td>
          <td style="padding:6px 4px;border:1px solid #ddd;text-align:right;">${Number(item.unit_price).toLocaleString()}</td>
          <td style="padding:6px 4px;border:1px solid #ddd;text-align:right;">${Number(item.total_price).toLocaleString()}</td>
          <td style="padding:6px 4px;border:1px solid #ddd;">${item.reason || ""}</td>
          <td style="padding:6px 4px;border:1px solid #ddd;">${item.created_by_name || "N/A"}</td>
        </tr>`).join("");

      const totalQty = allData.reduce((s, r) => s + Number(r.quantity || 0), 0);
      const totalPrice = allData.reduce((s, r) => s + Number(r.total_price || 0), 0);

      const pdfElement = document.createElement("div");
      pdfElement.style.cssText = "width:100%;max-width:260mm;padding:5px 20px 20px;font-family:Arial,sans-serif;background:white;box-sizing:border-box;margin:0 auto;";
      pdfElement.innerHTML = `
        <div style="margin-bottom:15px;">${companyHeaderHTML}</div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="background:#e5e7eb;">
              <th style="padding:8px 4px;border:1px solid #ddd;text-align:center;width:5%;">#</th>
              <th style="padding:8px 4px;border:1px solid #ddd;width:13%;">Date</th>
              <th style="padding:8px 4px;border:1px solid #ddd;width:22%;">Product Name</th>
              <th style="padding:8px 4px;border:1px solid #ddd;text-align:right;width:10%;">Quantity</th>
              <th style="padding:8px 4px;border:1px solid #ddd;text-align:right;width:12%;">Unit Price</th>
              <th style="padding:8px 4px;border:1px solid #ddd;text-align:right;width:13%;">Total Price</th>
              <th style="padding:8px 4px;border:1px solid #ddd;width:15%;">Reason</th>
              <th style="padding:8px 4px;border:1px solid #ddd;width:10%;">Created By</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
          <tfoot>
            <tr style="background:#f3f4f6;font-weight:bold;">
              <td colspan="3" style="padding:8px 4px;border:1px solid #ddd;text-align:right;">Total:</td>
              <td style="padding:8px 4px;border:1px solid #ddd;text-align:right;">${totalQty.toLocaleString()}</td>
              <td style="padding:8px 4px;border:1px solid #ddd;"></td>
              <td style="padding:8px 4px;border:1px solid #ddd;text-align:right;">${totalPrice.toLocaleString()}</td>
              <td colspan="2" style="padding:8px 4px;border:1px solid #ddd;"></td>
            </tr>
          </tfoot>
        </table>`;

      document.body.appendChild(pdfElement);
      const today = new Date();
      const filename = `damage-product-${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}.pdf`;
      await html2pdf().set({ margin: 10, filename, image: { type: "jpeg", quality: 0.98 }, html2canvas: { scale: 2, useCORS: true }, jsPDF: { unit: "mm", format: "a4", orientation: "landscape" } }).from(pdfElement).save();
      document.body.removeChild(pdfElement);
      setFeedbackMessage(isBanglaMode ? "PDF সফলভাবে ডাউনলোড হয়েছে" : "PDF downloaded successfully");
    } catch (error) {
      console.error("PDF error:", error);
      setFeedbackMessage(isBanglaMode ? "PDF তৈরি ব্যর্থ হয়েছে" : "Failed to generate PDF");
    }
  };

  const handleDownloadXLSX = async () => {
    try {
      setFeedbackMessage(isBanglaMode ? "XLSX প্রস্তুত হচ্ছে..." : "Preparing XLSX...");
      const allData = await fetchAllForExport();
      if (!allData.length) { setFeedbackMessage(isBanglaMode ? "কোনো ডেটা নেই" : "No data available"); return; }

      const rows = allData.map((item, index) => ({
        "SL": index + 1,
        "Date": formatReadableDate(item.damage_date),
        "Product Name": item.product_package || "N/A",
        "Quantity": Number(item.quantity || 0),
        "Unit Price": Number(item.unit_price || 0),
        "Total Price": Number(item.total_price || 0),
        "Reason": item.reason || "",
        "Created By": item.created_by_name || "N/A",
      }));

      rows.push({
        "SL": "", "Date": "", "Product Name": "TOTAL",
        "Quantity": allData.reduce((s, r) => s + Number(r.quantity || 0), 0),
        "Unit Price": "",
        "Total Price": allData.reduce((s, r) => s + Number(r.total_price || 0), 0),
        "Reason": "", "Created By": "",
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Inventory Loss");
      const today = new Date();
      const filename = `damage-product-${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}.xlsx`;
      XLSX.writeFile(workbook, filename);
      setFeedbackMessage(isBanglaMode ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে" : "XLSX exported successfully");
    } catch (error) {
      console.error("XLSX error:", error);
      setFeedbackMessage(isBanglaMode ? "XLSX এক্সপোর্ট ব্যর্থ হয়েছে" : "Failed to export XLSX");
    }
  };

  if (loaded && !canSee) return (
    <div className="flex items-center justify-center h-screen">
      <p className="text-red-500 text-2xl font-semibold">Access Denied</p>
    </div>
  );

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
         className={`absolute top-[72px] bottom-0 left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6 mt-4">
          {isBanglaMode ? "ইনভেন্টরি লস ব্যবস্থাপনা" : "Inventory Loss Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded w-11/12 max-w-7xl">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="text"
            name="product_package"
            autoComplete="off"
            placeholder={isBanglaMode ? "পণ্যের নাম দিয়ে খুঁজুন" : "Filter by Product Name"}
            value={filters.product_package}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[160px]"
          />
          <input
            type="date"
            name="start_date"
            autoComplete="off"
            value={filters.start_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[140px]"
          />
          <input
            type="date"
            name="end_date"
            autoComplete="off"
            value={filters.end_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[140px]"
          />
          <button
            onClick={handleDownloadPDF}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 hover:bg-blue-600 transition-colors whitespace-nowrap"
          >
            PDF
          </button>
          <button
            onClick={handleDownloadXLSX}
            className="bg-green-600 text-white px-4 py-2 rounded h-10 hover:bg-green-700 transition-colors whitespace-nowrap"
          >
            XLSX
          </button>
          {canAdd && (
            <button
              onClick={openAddModal}
              className="bg-blue-500 text-white px-4 py-2 rounded h-10 hover:bg-blue-600 transition-colors whitespace-nowrap"
            >
              {isBanglaMode ? "ইনভেন্টরি লস যোগ করুন" : "Add Inventory Loss"}
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200 text-center">
                <tr>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "তারিখ" : "Date"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "মোট মূল্য" : "Total Price"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "কারণ" : "Reason"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "তৈরি করেছেন" : "Created By"}</th>
                  <th className="py-2 px-4 text-right">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  // Group flat items by loss_id for rowSpan display
                  const groups = [];
                  const seen = {};
                  damageProducts.forEach((item) => {
                    if (!seen[item.loss_id]) {
                      const g = { loss_id: item.loss_id, loss_no: item.loss_no, damage_date: item.damage_date, reason: item.reason, created_by_name: item.created_by_name, items: [item] };
                      seen[item.loss_id] = g;
                      groups.push(g);
                    } else {
                      seen[item.loss_id].items.push(item);
                    }
                  });

                  if (groups.length === 0) {
                    return (
                      <tr>
                        <td colSpan="8" className="py-6 text-center text-gray-500">
                          {isBanglaMode ? "কোনো ইনভেন্টরি লস এন্ট্রি পাওয়া যায়নি" : "No inventory loss entries found"}
                        </td>
                      </tr>
                    );
                  }

                  return groups.map((group, groupIndex) => {
                    const items = group.items;
                    const serialNo = (currentPage - 1) * 10 + groupIndex + 1;
                    return (
                      <React.Fragment key={group.loss_id}>
                        {items.map((item, idx) => (
                          <tr key={item.id} className="border-t hover:bg-gray-50">
                            {idx === 0 && (
                              <td rowSpan={items.length} className="py-2 px-4 text-center align-middle border-r border-gray-200">
                                {formatReadableDate(group.damage_date)}
                              </td>
                            )}
                            <td className="py-2 px-4 text-left">{item.product_package || "N/A"}</td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode ? convertToBengaliNumbers(Number(item.quantity).toLocaleString()) : Number(item.quantity).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode ? convertToBengaliNumbers(Number(item.unit_price).toLocaleString()) : Number(item.unit_price).toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-center">
                              {isBanglaMode ? convertToBengaliNumbers(Number(item.total_price).toLocaleString()) : Number(item.total_price).toLocaleString()}
                            </td>
                            {idx === 0 && (
                              <td rowSpan={items.length} className="py-2 px-4 text-left align-middle border-l border-gray-200" title={group.reason || ""}>
                                {group.reason && group.reason.length > 25 ? group.reason.slice(0, 25) + ".." : (group.reason || "")}
                              </td>
                            )}
                            {idx === 0 && (
                              <td rowSpan={items.length} className="py-2 px-4 text-center align-middle border-l border-gray-200">
                                {group.created_by_name || "N/A"}
                              </td>
                            )}
                            {idx === 0 && (
                              <td rowSpan={items.length} className="py-2 px-4 text-right align-middle border-l border-gray-200">
                                <div className="flex justify-end space-x-1">
                                  {canEdit && (
                                    <button
                                      onClick={() => openEditModal(items[0])}
                                      title={isBanglaMode ? "সম্পাদনা" : "Edit"}
                                      className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                      </svg>
                                    </button>
                                  )}
                                  {canDelete && (
                                    <button
                                      onClick={() => handleDeleteLoss(group.loss_id)}
                                      title={isBanglaMode ? "মুছুন" : "Delete"}
                                      className="p-1 text-red-600 rounded hover:bg-red-100"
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
                        ))}
                      </React.Fragment>
                    );
                  });
                })()}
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
                        onClick={() => handlePageChange(item)}
                        className={`px-3 py-1 rounded font-medium ${
                          currentPage === item ? "bg-blue-600 text-white" : "bg-gray-200 hover:bg-gray-300 text-gray-700"
                        }`}
                      >
                        {isBanglaMode ? String(item).replace(/[0-9]/g, d => "০১২৩৪৫৬৭৮৯"[d]) : item}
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
          <div className="bg-white rounded-lg shadow-lg w-full h-full max-h-screen overflow-y-auto flex flex-col pt-5 md:px-8 max-w-5xl mx-auto" style={{ overflowX: "hidden" }}>

            {/* Header */}
            <div className="flex justify-between items-center mb-4 border-b pb-2 relative">
              <div className="w-8"></div>
              <h2 className="text-2xl font-bold text-gray-800 text-center flex-1">
                {isEditing
                  ? (isBanglaMode ? "ইনভেন্টরি লস সম্পাদনা" : "Edit Inventory Loss")
                  : (isBanglaMode ? "ইনভেন্টরি লস এন্ট্রি" : "Inventory Loss Entry")}
              </h2>
              <button
                onClick={() => { setIsModalOpen(false); setFeedbackMessage(""); }}
                className="bg-red-500 text-white px-2 py-0.5 rounded-full hover:bg-red-600 text-sm w-8"
              >
                ✕
              </button>
            </div>

            {/* Feedback */}
            {feedbackMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded text-center text-sm">
                {feedbackMessage}
              </div>
            )}

            {/* ===== EDIT MODE ===== */}
            {isEditing && (
              <>
                <div className="flex flex-col md:flex-row gap-6">
                  {/* Left: Date + Reason */}
                  <div className="flex-1 bg-gray-50 p-4 rounded-lg shadow-sm">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "তারিখ" : "Date"}</label>
                        <input type="date" name="damage_date" value={form.damage_date} onChange={handleFormChange}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                      </div>
                      <div className="flex items-start mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2 mt-2">{isBanglaMode ? "কারণ" : "Reason"}</label>
                        <textarea name="reason" value={form.reason} onChange={handleFormChange} rows={4}
                          placeholder={isBanglaMode ? "কারণ লিখুন..." : "Enter reason..."}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 resize-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>
                  </div>

                  {/* Right: Product input panel */}
                  <div className="flex-1 bg-gray-50 p-4 rounded-lg shadow-sm" ref={rowDropdownRef}>
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center mb-2 relative">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</label>
                        <div className="relative w-64">
                          <input type="text" autoComplete="off"
                            placeholder={isBanglaMode ? "পণ্য অনুসন্ধান করুন..." : "Search Product..."}
                            value={inputRow.searchTerm}
                            onChange={(e) => handleInputSearch(e.target.value)}
                            onFocus={() => { setShowInputDropdown(true); if (rowProducts.length === 0) fetchRowProducts(""); }}
                            className="border border-gray-300 p-2 rounded-md text-sm w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                          {showInputDropdown && rowProducts.length > 0 && (
                            <ul className="absolute left-0 top-full mt-1 border max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded w-full">
                              {rowProducts.map((p) => (
                                <li key={p.product_id} onMouseDown={() => handleInputSelectProduct(p)}
                                  className="p-2 hover:bg-gray-100 cursor-pointer text-sm">
                                  {p.product_name}{Number(p.balance) > 0 ? ` — Available: ${Number(p.balance)} bag` : ""}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "গুদামঘর" : "Warehouse"}</label>
                        <select
                          value={inputRow.warehouse_id}
                          onChange={(e) => {
                            const selected = warehousesWithStock.find((w) => String(w.id) === e.target.value);
                            setInputRow((prev) => {
                              const newUnitPrice = e.target.value && selectedProductPrice ? selectedProductPrice : prev.unit_price;
                              return {
                                ...prev,
                                warehouse_id: e.target.value,
                                warehouse_name: selected ? selected.warehouse_name : "",
                                unit_price: newUnitPrice,
                                total_price: parseFloat(prev.quantity || 0) * parseFloat(newUnitPrice || 0),
                              };
                            });
                          }}
                          disabled={!inputRow.product_package_id}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                        >
                          <option value="">
                            {!inputRow.product_package_id
                              ? (isBanglaMode ? "প্রথমে পণ্য নির্বাচন করুন" : "Select a product first")
                              : loadingWarehouses
                                ? (isBanglaMode ? "লোড হচ্ছে..." : "Loading...")
                                : warehousesWithStock.length === 0
                                  ? (isBanglaMode ? "কোনো স্টক নেই" : "No stock available")
                                  : (isBanglaMode ? "গুদাম নির্বাচন করুন" : "Select Warehouse")}
                          </option>
                          {warehousesWithStock.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.warehouse_name} — Available: {w.available_bags} bag
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "পরিমাণ" : "Quantity"}</label>
                        <input type="number" min="0" placeholder="0" value={inputRow.quantity}
                          onChange={(e) => handleInputChange("quantity", e.target.value)}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500" />
                      </div>

                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</label>
                        <input type="number" min="0" placeholder="0" value={inputRow.unit_price}
                          onChange={(e) => handleInputChange("unit_price", e.target.value)}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500" />
                      </div>

                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "মোট মূল্য" : "Total Price"}</label>
                        <input type="text" value={Number(inputRow.total_price || 0).toLocaleString()} readOnly
                          className="border border-gray-200 p-2 rounded-md text-sm w-64 bg-gray-100 text-gray-600 cursor-not-allowed" />
                      </div>

                      {inputEditIndex !== null && (
                        <button type="button" onClick={handleUpdateItem}
                          className="p-2 w-full text-sm mt-2 bg-green-500 hover:bg-green-600 text-white rounded">
                          {isBanglaMode ? "পণ্য আপডেট করুন" : "Update Product"}
                        </button>
                      )}
                      {inputEditIndex === null && (
                        <button type="button" onClick={handleAddItemToEdit}
                          className="p-2 w-full text-sm mt-2 bg-blue-500 hover:bg-blue-600 text-white rounded">
                          {isBanglaMode ? "পণ্য যুক্ত করুন" : "Add Product"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Edit Rows Table */}
                <div className="mt-4 bg-white p-4 rounded-lg shadow-sm">
                  <h3 className="text-lg font-semibold mb-2 text-gray-700 border-b pb-2">
                    {isBanglaMode ? "নির্বাচিত পণ্যসমূহ" : "Selected Products"}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="border w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="border p-2 text-left">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</th>
                          <th className="border p-2 text-center">{isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
                          <th className="border p-2 text-center">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</th>
                          <th className="border p-2 text-center">{isBanglaMode ? "মোট মূল্য" : "Total Price"}</th>
                          <th className="border p-2 text-right">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {editRows.length === 0 && (
                          <tr>
                            <td colSpan="5" className="border p-4 text-center text-gray-400 text-sm">
                              {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
                            </td>
                          </tr>
                        )}
                        {editRows.map((row, index) => (
                          <tr key={row.id || index} className={inputEditIndex === index ? "bg-yellow-50" : ""}>
                            <td className="border p-2 text-left">{row.product_package}</td>
                            <td className="border p-2 text-center">{row.quantity}</td>
                            <td className="border p-2 text-center">{Number(row.unit_price || 0).toLocaleString()}</td>
                            <td className="border p-2 text-center">{Number(row.total_price || 0).toLocaleString()}</td>
                            <td className="border p-2 text-right">
                              <button onClick={() => editFromEditRows(index)}
                                className="bg-yellow-500 text-white p-1 mr-2 rounded hover:bg-yellow-600 text-xs">
                                {isBanglaMode ? "এডিট" : "Edit"}
                              </button>
                              <button onClick={() => handleDeleteEditRow(row, index)}
                                className="bg-red-500 text-white p-1 rounded hover:bg-red-600 text-xs">
                                {isBanglaMode ? "মুছুন" : "Delete"}
                              </button>
                            </td>
                          </tr>
                        ))}
                        {editRows.length > 0 && (
                          <tr className="bg-gray-50 font-semibold">
                            <td colSpan="3" className="border p-2 text-right">{isBanglaMode ? "সর্বমোট:" : "Grand Total:"}</td>
                            <td className="border p-2 text-center">
                              {editRows.reduce((s, r) => s + Number(r.total_price || 0), 0).toLocaleString()}
                            </td>
                            <td className="border p-2"></td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* ===== ADD MODE ===== */}
            {!isEditing && (
              <>
                <div className="flex flex-col md:flex-row gap-6">
                  {/* Left: Date + Reason */}
                  <div className="flex-1 bg-gray-50 p-4 rounded-lg shadow-sm">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "তারিখ" : "Date"}</label>
                        <input type="date" name="damage_date" value={form.damage_date} onChange={handleFormChange}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                      </div>
                      <div className="flex items-start mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2 mt-2">{isBanglaMode ? "কারণ" : "Reason"}</label>
                        <textarea name="reason" value={form.reason} onChange={handleFormChange} rows={4}
                          placeholder={isBanglaMode ? "ক্ষতির কারণ লিখুন..." : "Enter reason for loss..."}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 resize-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>
                  </div>

                  {/* Right: Product input panel */}
                  <div className="flex-1 bg-gray-50 p-4 rounded-lg shadow-sm" ref={rowDropdownRef}>
                    <div className="flex flex-col gap-3">
                      {/* Product search */}
                      <div className="flex items-center mb-2 relative">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</label>
                        <div className="relative w-64">
                          <input type="text" autoComplete="off"
                            placeholder={isBanglaMode ? "পণ্য অনুসন্ধান করুন..." : "Search Product..."}
                            value={inputRow.searchTerm}
                            onChange={(e) => handleInputSearch(e.target.value)}
                            onFocus={() => { setShowInputDropdown(true); if (rowProducts.length === 0) fetchRowProducts(""); }}
                            className="border border-gray-300 p-2 rounded-md text-sm w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                          {showInputDropdown && rowProducts.length > 0 && (
                            <ul className="absolute left-0 top-full mt-1 border max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded w-full">
                              {rowProducts.map((p) => (
                                <li key={p.product_id} onMouseDown={() => handleInputSelectProduct(p)}
                                  className="p-2 hover:bg-gray-100 cursor-pointer text-sm">
                                  {p.product_name}{Number(p.balance) > 0 ? ` — Available: ${Number(p.balance)} bag` : ""}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>

                      {/* Warehouse dropdown */}
                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "গুদামঘর" : "Warehouse"}</label>
                        <select
                          value={inputRow.warehouse_id}
                          onChange={(e) => {
                            const selected = warehousesWithStock.find((w) => String(w.id) === e.target.value);
                            setInputRow((prev) => {
                              const newUnitPrice = e.target.value && selectedProductPrice ? selectedProductPrice : prev.unit_price;
                              return {
                                ...prev,
                                warehouse_id: e.target.value,
                                warehouse_name: selected ? selected.warehouse_name : "",
                                unit_price: newUnitPrice,
                                total_price: parseFloat(prev.quantity || 0) * parseFloat(newUnitPrice || 0),
                              };
                            });
                          }}
                          disabled={!inputRow.product_package_id}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                        >
                          <option value="">
                            {!inputRow.product_package_id
                              ? (isBanglaMode ? "প্রথমে পণ্য নির্বাচন করুন" : "Select a product first")
                              : loadingWarehouses
                                ? (isBanglaMode ? "লোড হচ্ছে..." : "Loading...")
                                : warehousesWithStock.length === 0
                                  ? (isBanglaMode ? "কোনো স্টক নেই" : "No stock available")
                                  : (isBanglaMode ? "গুদাম নির্বাচন করুন" : "Select Warehouse")}
                          </option>
                          {warehousesWithStock.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.warehouse_name} — Available: {w.available_bags} bag
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Quantity */}
                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "পরিমাণ" : "Quantity"}</label>
                        <input type="number" min="0" placeholder="0" value={inputRow.quantity}
                          onChange={(e) => handleInputChange("quantity", e.target.value)}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500" />
                      </div>

                      {/* Unit Price */}
                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</label>
                        <input type="number" min="0" placeholder="0" value={inputRow.unit_price}
                          onChange={(e) => handleInputChange("unit_price", e.target.value)}
                          className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500" />
                      </div>

                      {/* Total (readonly) */}
                      <div className="flex items-center mb-2">
                        <label className="w-40 text-sm font-medium text-gray-600 mr-2">{isBanglaMode ? "মোট মূল্য" : "Total Price"}</label>
                        <input type="text" value={Number(inputRow.total_price || 0).toLocaleString()} readOnly
                          className="border border-gray-200 p-2 rounded-md text-sm w-64 bg-gray-100 text-gray-600 cursor-not-allowed" />
                      </div>

                      {/* Add / Update button */}
                      <button type="button" onClick={addToList}
                        className={`p-2 w-full text-sm mt-2 ${inputEditIndex !== null ? "bg-green-500 hover:bg-green-600" : "bg-blue-500 hover:bg-blue-600"} text-white rounded`}>
                        {inputEditIndex !== null
                          ? (isBanglaMode ? "পণ্য আপডেট করুন" : "Update Product")
                          : (isBanglaMode ? "পণ্য যুক্ত করুন" : "Add Product")}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Selected Products Table */}
                <div className="mt-4 bg-white p-4 rounded-lg shadow-sm">
                  <h3 className="text-lg font-semibold mb-2 text-gray-700 border-b pb-2">
                    {isBanglaMode ? "নির্বাচিত পণ্যসমূহ" : "Selected Products"}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="border w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="border p-2 text-left">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</th>
                          <th className="border p-2 text-center">{isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
                          <th className="border p-2 text-center">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</th>
                          <th className="border p-2 text-center">{isBanglaMode ? "মোট মূল্য" : "Total Price"}</th>
                          <th className="border p-2 text-right">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.length === 0 && (
                          <tr>
                            <td colSpan="5" className="border p-4 text-center text-gray-400 text-sm">
                              {isBanglaMode ? "কোনো পণ্য যোগ হয়নি" : "No products added yet"}
                            </td>
                          </tr>
                        )}
                        {rows.map((row, index) => (
                          <tr key={index} className={inputEditIndex === index ? "bg-yellow-50" : ""}>
                            <td className="border p-2 text-left">{row.product_package}</td>
                            <td className="border p-2 text-center">{row.quantity}</td>
                            <td className="border p-2 text-center">{Number(row.unit_price || 0).toLocaleString()}</td>
                            <td className="border p-2 text-center">{Number(row.total_price || 0).toLocaleString()}</td>
                            <td className="border p-2 text-right">
                              <button onClick={() => editFromList(index)}
                                className="bg-yellow-500 text-white p-1 mr-2 rounded hover:bg-yellow-600 text-xs">
                                {isBanglaMode ? "এডিট" : "Edit"}
                              </button>
                              <button onClick={() => deleteFromList(index)}
                                className="bg-red-500 text-white p-1 rounded hover:bg-red-600 text-xs">
                                {isBanglaMode ? "মুছুন" : "Delete"}
                              </button>
                            </td>
                          </tr>
                        ))}
                        {rows.length > 0 && (
                          <tr className="bg-gray-50 font-semibold">
                            <td colSpan="3" className="border p-2 text-right">{isBanglaMode ? "সর্বমোট:" : "Grand Total:"}</td>
                            <td className="border p-2 text-center">
                              {rows.reduce((s, r) => s + Number(r.total_price || 0), 0).toLocaleString()}
                            </td>
                            <td className="border p-2"></td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* Footer Buttons */}
            <div className="flex justify-center mt-8 space-x-8 border-t pt-6 pb-6">
              <button
                onClick={() => { setIsModalOpen(false); setFeedbackMessage(""); }}
                className="bg-gray-500 text-white px-6 py-2 rounded hover:bg-gray-600"
              >
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
              </button>
              <button
                onClick={handleSubmit}
                className="bg-green-500 text-white px-6 py-2 rounded hover:bg-green-600"
              >
                {isEditing ? (isBanglaMode ? "আপডেট করুন" : "Update") : (isBanglaMode ? "সেভ করুন" : "Save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default DamageProduct;