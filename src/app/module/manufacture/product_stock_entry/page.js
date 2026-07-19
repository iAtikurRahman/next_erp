"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import MultiLangNumberInput from "../../../_components/MultiLangNumberInput";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const ProductStock = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("manufacture", "product_stock_entry");
  const [userId, setUserId] = useState(null);
  const [totalCost, setTotalCost] = useState(0);

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const seveUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(seveUserId);
  }, []);

  // Translation function for Bengali numbers
  const convertToBengaliNumbers = (number) => {
    if (number === null || number === undefined || number === '') return '';
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return number.toString().replace(/\d/g, digit => bengaliDigits[digit]);
  };

  // Format date function
  const formatDate = (dateString) => {
    if (!dateString) return "";

    const datePart = String(dateString).split("T")[0].split(" ")[0];
    const [year, month, day] = datePart.split("-");
    if (!year || !month || !day) return datePart;

    const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
    if (Number.isNaN(parsedDate.getTime())) return datePart;

    return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parsedDate);
  };

  const parseStockProducts = (stockProducts) => {
    if (Array.isArray(stockProducts)) return stockProducts;
    if (typeof stockProducts === "string" && stockProducts.trim()) {
      try {
        const parsed = JSON.parse(stockProducts);
        return Array.isArray(parsed) ? parsed : [];
      } catch (error) {
        return [];
      }
    }
    return [];
  };

  const truncateProductName = (name, maxLength = 15) => {
    if (!name) return "N/A";
    const text = String(name).trim();
    return text.length > maxLength ? `${text.slice(0, maxLength)}..` : text;
  };

  const [allProductStockCategoryList, setAllProductStockCategoryList] =
    useState([]);
  const [filters, setFilters] = useState({
    production_chalan: "",
    production_date: "",
  });
  const [detailsViewMode, setDetailsViewMode] = useState("without_details");
  const [newSale, setNewSale] = useState({
    production_id: "",
    production_chalan: "",
    production_date: "",
    total_quantity: 0,
    product_cost: "",
    party_no: "",
    truck_id: "",
    remarks: "",
    stock_products_all: [],
    product_package_id: "",
    product_package_category: "",
    warehouse_id: "",
    quantity: "",
    manufacture_cost: "",
    general_cost: "",
    editIndex: null,
    product_date: "",
  });

  // States for sidebar collapse and dark mode production_date
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [editSaleId, setEditSaleId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("manufacture_product_stock_entry_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("manufacture_product_stock_entry_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchTermP, setSearchTermP] = useState("");
  const [productionChalanList, setProductionChalanList] = useState([]);
  const [products, setProducts] = useState([]);
  const [showDropdownCus, setShowDropdownCus] = useState(false);
  const [showDropdownPro, setShowDropdownPro] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [searchTermT, setSearchTermT] = useState(""); // New state for truck search
  const [trucks, setTrucks] = useState([]); // New state for trucks
  const [showDropdownTruck, setShowDropdownTruck] = useState(false); // New state for truck dropdown
  const dropdownRef = useRef(null); // Ref for dropdown container
  const [searchTermW, setSearchTermW] = useState(""); // New state for truck search
  const [warehouses, setWarehouses] = useState([]); // New state for trucks
  const [showDropdownWare, setShowDropdownWare] = useState(false); // New state for truck dropdown
  if (searchTermT && handleSearchChangeT && handleSelectTruck) {
  }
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
      fetchAllProductStockCategory(token, currentPage);
      fetchProductChalanList();
    }
  }, [token, currentPage]);

  if (selectedProduct && selectedCustomer && showDropdown) {
  }

  const fetchAllProductStockCategory = async (token, currentPage, customFilters = null) => {
    setLoading(true);
    try {
      const activeFilters = customFilters || filters;

      const params = {
        page: currentPage,
        production_done: 1,
        production_date: "",
        production_chalan: ""
      };

      if (activeFilters.production_chalan && activeFilters.production_chalan.trim() !== '') {
        params.production_chalan = activeFilters.production_chalan;
      }
      if (activeFilters.production_date && activeFilters.production_date.trim() !== '') {
        params.production_date = activeFilters.production_date;
      }


      const response = await axios.get("/api/auth/stock/product_stock", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.products)) {
        setAllProductStockCategoryList(response.data.products);
        const totalCount =
          response.data.products[0]?.total ?? response.data.products.length ?? 0;
        setTotalPages(Math.max(1, Math.ceil(totalCount / 10)));
        console.log(
          "setAllProductStockCategoryList",
          allProductStockCategoryList
        );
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

  const handleAddSale = () => {
    setNewSale({
      production_id: "",
      production_chalan: "",
      production_date: "",
      party_no: "",
      truck_id: "",
      remarks: "",
      total_quantity: 0,
      stock_products_all: [],
      product_package_id: "",
      product_package_category: "",
      warehouse_id: "",
      quantity: "",
      manufacture_cost: "",
      general_cost: "",
      editIndex: null,
      product_date: "",
    });
    setIsAdding(true);
    setIsModalOpen(true);

    // Clear all search terms
    setSearchTerm(""); // For production chalan
    setSearchTermP(""); // For product
    setSearchTermW(""); // Add this line to clear warehouse search
    setSearchTermT(""); // Clear truck search if needed

    setFeedbackMessage("");

    // Clear selected items
    setSelectedCustomer(null);
    setSelectedProduct(null);
    setSelectedChalan(null);
  };

  const handleDeletProductCategory = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/stock/product_stock?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      await fetchAllProductStockCategory(token, currentPage, filters);
      setFeedbackMessage("Product deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete product: ${error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchAllProductStockCategoryWithFilters = (token, currentPage, newFilters) => {
    return fetchAllProductStockCategory(token, currentPage, newFilters);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;

    const newFilters = { ...filters, [name]: value };

    setFilters(newFilters);

    if (token) {
      setCurrentPage(1);
      fetchAllProductStockCategory(token, 1, newFilters);
    }
  };

  const filteredProductStockCategoryList = allProductStockCategoryList;

  const handlePageChange = (page) => {
    sessionStorage.setItem("manufacture_product_stock_entry_page", page);
    setCurrentPage(page);
    fetchAllProductStockCategory(token, page, filters);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener("click", handleOutsideClick);

    return () => {
      document.removeEventListener("click", handleOutsideClick);
    };
  }, []);

  // Fetch customers (all or filtered by search term and date)
  const fetchProductChalanList = async (production_chalan = "", production_date = "") => {
    if (token) {
      try {
        const params = {
          page: 1,
          // Show only unused production chalans in add mode dropdown
          production_done: 0,
          production_date: ""
        };

        // Add date filter if provided (either from newSale.product_date or parameter)
        const dateToFilter = production_date || newSale.product_date;
        if (dateToFilter) {
          // For date filtering, send the date as production_chalan since the API handles date filtering through this parameter
          params.production_date = dateToFilter;
        } else if (production_chalan) {
          // For text search in chalan number
          params.production_chalan = production_chalan;
        }


        const response = await axios.get("/api/auth/stock/product_stock_chalan", {
          params,
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.products)) {
          console.log("Fetched production chalans:", response.data.products); // Debug log
          setProductionChalanList(response.data.products);
        }
      } catch (error) {
        console.error("Error fetching customers:", error.message);
      }
    }
  };

  // For add product
  const fetchProducts = async (searchTerm = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/product/products", {
          params: { name: searchTerm },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.products)) {
          setProducts(response.data.products);
          console.log("product list ", products);
        }
      } catch (error) {
        console.error("Error fetching products:", error);
        setFeedbackMessage("Failed to fetch products");
      }
    }
  };

  // Add product dropdown click outside handler
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".product-dropdown")) {
        setShowDropdownPro(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load products when dropdown is shown
  useEffect(() => {
    if (showDropdownPro && products.length === 0) {
      fetchProducts();
    }
  }, [showDropdownPro]);

  // Product search handler
  const handleSearchChangeP = (e) => {
    const value = e.target.value;
    setSearchTermP(value);
    setShowDropdownPro(true);
    fetchProducts(value);
  };

  // Product selection handler
  // Fix 4: Update handleSelectProduct to ensure consistent naming
  const handleSelectProduct = (product) => {
    setSearchTermP(product.product_name); // Use product_name for consistency
    setNewSale((prevState) => ({
      ...prevState,
      product_package_id: product.product_id || product.id, // Handle both possible field names
      product_package_category: product.product_category_name,
      supply_product_name: product.product_name, // Store the name as well
    }));
    setSelectedProduct(product);
    setShowDropdownPro(false);
  };

  // Fix 5: Update handleSaveSale to use the correct API endpoint
  const handleSaveSale = async () => {
    if (!newSale.production_id || newSale.stock_products_all.length === 0) {
      setFeedbackMessage(
        "Production ID and at least one product are required."
      );
      return;
    }

    setLoading(true);
    let allSuccess = true;
    let errorMsg = "";
    try {
      // Use the correct API endpoint that matches the fetch endpoint
      const formData = {
        remarks: newSale.remarks || "",
        created_by: userId,
        updated_by: userId,
        manufacture_cost: newSale.manufacture_cost || 0,
        stock_all_products: newSale.stock_products_all,
        production_id: newSale.production_id || editSaleId,
        product_stock_id: editSaleId || null,
        general_cost: newSale.general_cost || 0,
      };

      const request = editSaleId
        ? axios.put("/api/auth/stock/product_stock", formData, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        })
        : axios.post("/api/auth/stock/product_stock", formData, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

      const response = await request;

      if (response.data && response.data.success === true) {
        const resetFilters = {
          production_chalan: "",
          production_date: "",
        };
        setFilters(resetFilters);
        setCurrentPage(1);
        await fetchAllProductStockCategory(token, 1, resetFilters);
        setFeedbackMessage(
          editSaleId
            ? "Product stock updated successfully!"
            : "Product stock added successfully!"
        );
        setIsModalOpen(false);
        setEditSaleId(null);
        setIsAdding(false);
      } else {
        setFeedbackMessage(`Failed to save product stock: ${response.data?.message || "Unknown error"}`);
      }
    } catch (error) {
      setFeedbackMessage(
        `Failed to save product stock: ${error.response?.data?.message || error.message || "Unknown error"}`
      );
    } finally {
      setLoading(false);
    }
  };

  // Customer search handler
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    setShowDropdownCus(true);
    // Pass the current product_date to filter chalans by date
    fetchProductChalanList(value, newSale.product_date);
  };

  const [selectedChalan, setSelectedChalan] = useState(null);


  // Customer selection handler
  const handleSelectChalan = (customer) => {
    console.log("Selected chalan:", customer); // Debug log
    setSearchTerm(customer.production_chalan);
    setNewSale((prevState) => ({
      ...prevState,
      production_id: customer.id,
      production_chalan: customer.production_chalan,
    }));
    setSelectedCustomer(customer);
    setSelectedChalan(customer);

    setShowDropdownCus(false);
  };

  const [totals, setTotals] = useState({
    quantitySum: 0,
    totalQuantitySum: 0,
    bagsCountSum: 0,
    totalPriceSum: 0,
    weightPerBagSum: 0,
    lineTotalSum: 0,
  });

  useEffect(() => {
    if (selectedChalan?.stock_products_all?.length > 0) {
      const productLines = selectedChalan.stock_products_all.map(item => ({
        ...item,
        lineTotal: (Number(item.quantity) || 0) * (Number(item.unit_price_cal) || 0)
      }));

      const sums = productLines.reduce(
        (acc, item) => {
          acc.quantitySum += Number(item.quantity) || 0;
          acc.totalQuantitySum += Number(item.quantity) || 0;
          acc.bagsCountSum += Number(item.bags_count) || 0;
          acc.totalPriceSum += Number(item.total_price) || 0;
          acc.weightPerBagSum += Number(item.weight_per_bag) || 0;
          acc.lineTotalSum += item.lineTotal;
          return acc;
        },
        {
          quantitySum: 0,
          totalQuantitySum: 0,
          bagsCountSum: 0,
          totalPriceSum: 0,
          weightPerBagSum: 0,
          lineTotalSum: 0,
        }
      );

      setTotals(sums);
      setTotalCost(sums.lineTotalSum);
    }
  }, [selectedChalan]);


  // Handle outside clicks for customer dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".customer-dropdown")) {
        setShowDropdownCus(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load customers when dropdown is shown
  useEffect(() => {
    if (showDropdownCus && productionChalanList.length === 0) {
      // Fetch production chalan list filtered by current product_date if available
      fetchProductChalanList("", newSale.product_date);
    }
  }, [showDropdownCus, newSale.product_date]);

  // Handle editing a product in the list
  // Fix 1: Update handleEditSaleProduct function to correctly preserve product name
  const handleEditSaleProduct = (index) => {
    const productToEdit = newSale.stock_products_all[index];

    // Set the product search field with the correct product name
    setSearchTermP(productToEdit.supply_product_name || "");

    // Set the warehouse search field to the warehouse name if available
    setSearchTermW(
      productToEdit.warehouse_name ||
      `Warehouse ID: ${productToEdit.warehouse_id}`
    );

    setNewSale({
      ...newSale,
      product_package_id: productToEdit.product_package_id,
      product_package_category: productToEdit.product_package_category,
      warehouse_id: productToEdit.warehouse_id,
      quantity: productToEdit.quantity,
      editIndex: index,
      // Store product and warehouse names explicitly
      supply_product_name: productToEdit.supply_product_name,
      warehouse_name: productToEdit.warehouse_name,
      product_cost: productToEdit.product_cost,
    });

    // Find and set the selected product for reference
    if (productToEdit.product_package_id) {
      const matchingProduct = products.find(
        (p) => p.id === productToEdit.product_package_id
      );
      if (matchingProduct) {
        setSelectedProduct(matchingProduct);
      }
    }
  };

  // Handle form field changes
  const handleChangePro = (e) => {
    const { name, value } = e.target;
    setNewSale((prevState) => ({
      ...prevState,
      [name]: value,
    }));
    if (name === "product_date") {
      // Clear the current production chalan selection
      setSearchTerm("");
      setSelectedCustomer(null);
      setNewSale((prevState) => ({
        ...prevState,
        production_id: "",
        production_chalan: "",
        [name]: value,
      }));
      // Fetch production chalan list filtered by the selected date
      fetchProductChalanList("", value);
      setShowDropdownCus(true);
    }
  };

  // Handle adding a product to the list
  const handleAddProduct = () => {
    if (
      !newSale.product_package_id ||
      !newSale.warehouse_id ||
      !newSale.quantity
    ) {
      alert("Please fill in all product details before adding.");
      return;
    }

    const quantity = Number(newSale.quantity);
    const productCost = quantity * (Number(newSale.product_cost) || 0);

    // Find the product details to get the name
    const productDetails = products.find(
      (p) => p.product_id === newSale.product_package_id
    );

    // Fix: Use product_name instead of supply_product_name
    const productName = productDetails
      ? productDetails.product_name
      : `Product ID: ${newSale.product_package_id}`;

    // Find the warehouse details to get the name
    const warehouseDetails = warehouses.find(
      (w) => w.id === Number(newSale.warehouse_id)
    );
    const warehouseName = warehouseDetails
      ? warehouseDetails.warehouse_name
      : `Warehouse ID: ${newSale.warehouse_id}`;

    const product = {
      product_package_id: newSale.product_package_id,
      product_package_category: newSale.product_package_category,
      warehouse_id: Number(newSale.warehouse_id),
      quantity: quantity,
      product_cost: newSale.product_cost || 0,
      supply_product_name: productName, // This will now have the correct product name
      warehouse_name: warehouseName,
      calculated_cost: productCost, // Store the calculated cost for this product
    };

    let updatedProducts;
    if (newSale.editIndex !== null) {
      // If editing, subtract the old product cost and add the new one
      const oldProductCost = newSale.stock_products_all[newSale.editIndex].calculated_cost || 0;
      updatedProducts = [...newSale.stock_products_all];
      updatedProducts[newSale.editIndex] = product;
    } else {
      updatedProducts = [...newSale.stock_products_all, product];
    }

    const totalQuantity = updatedProducts.reduce(
      (total, product) => total + Number(product.quantity),
      0
    );

    setNewSale({
      ...newSale,
      stock_products_all: updatedProducts,
      total_quantity: totalQuantity,
      product_package_id: "",
      product_package_category: "",
      warehouse_id: "",
      quantity: "",
      product_cost: "",
      editIndex: null,
      supply_product_name: "", // Clear these fields as well
      warehouse_name: "",
    });

    // Clear the product search field
    setSearchTermP("");
    // Clear the warehouse search field
    setSearchTermW("");
    setSelectedProduct(null);
    setFeedbackMessage("");
  };

  // Handle deleting a product from the list
  const handleDeleteSaleProduct = (index) => {
    const updatedProducts = newSale.stock_products_all.filter(
      (_, i) => i !== index
    );
    const totalQuantity = updatedProducts.reduce(
      (total, product) => total + Number(product.quantity),
      0
    );

    setNewSale({
      ...newSale,
      stock_products_all: updatedProducts,
      total_quantity: totalQuantity,
    });
  };

  // Handle updating a product in the list
  // Fix 3: Update handleUpdateProduct function for consistent product naming
  const handleUpdateProduct = () => {
    if (newSale.editIndex === null) return;

    const quantity = Number(newSale.quantity);
    const productCost = quantity * (Number(newSale.product_cost) || 0);

    // Find the product details to get the correct name
    const productDetails = products.find(
      (p) => p.id === newSale.product_package_id
    );
    const productName = productDetails
      ? productDetails.product_name
      : searchTermP;

    // Find the warehouse details to get the name
    const warehouseDetails = warehouses.find(
      (w) => w.id === Number(newSale.warehouse_id)
    );
    const warehouseName = warehouseDetails
      ? warehouseDetails.warehouse_name
      : searchTermW;

    const updatedProducts = [...newSale.stock_products_all];
    updatedProducts[newSale.editIndex] = {
      product_package_id: newSale.product_package_id,
      product_package_category: newSale.product_package_category,
      warehouse_id: Number(newSale.warehouse_id),
      quantity: quantity,
      product_cost: newSale.product_cost || 0,
      // Use product name from productDetails if available, otherwise use the search field
      supply_product_name: productName,
      // Use warehouse name from warehouseDetails if available, otherwise use the search field
      warehouse_name: warehouseName,
      calculated_cost: productCost, // Store the calculated cost
    };

    const totalQuantity = updatedProducts.reduce(
      (total, product) => total + Number(product.quantity),
      0
    );

    setNewSale({
      ...newSale,
      stock_products_all: updatedProducts,
      total_quantity: totalQuantity,
      editIndex: null,
      product_package_id: "",
      product_package_category: "",
      warehouse_id: "",
      quantity: "",
      product_cost: "",
      supply_product_name: "",
      warehouse_name: "",
    });

    // Clear the product search field
    setSearchTermP("");
    setSearchTermW("");
    setSelectedProduct(null);
    setFeedbackMessage("");
  };

  // Create a function to calculate the total cost of all added products
  const calculateTotalProductsCost = () => {
    return newSale.stock_products_all.reduce((total, product) => {
      return total + (product.calculated_cost || 0);
    }, 0);
  };

  // Update the calculateRemainingCost function:
  const calculateRemainingCost = () => {
    const currentProductCost = (Number(newSale.quantity) || 0) * (Number(newSale.product_cost) || 0);
    const totalProductsCost = calculateTotalProductsCost();

    // If we're editing a product, don't count it twice
    const editingCost = newSale.editIndex !== null ?
      (newSale.stock_products_all[newSale.editIndex]?.calculated_cost || 0) : 0;

    return totalCost +
      Number(newSale.manufacture_cost || 0) +
      Number(newSale.general_cost || 0) -
      (totalProductsCost - editingCost + currentProductCost);
  };

  // Handle editing an existing product stock entry
  const handleEditProductStockCategory = async (product_stock_category) => {
    const resolvedProductionId =
      product_stock_category.production_id || product_stock_category.id;

    // Reset form state first
    setNewSale({
      production_id: resolvedProductionId,
      production_chalan: product_stock_category.production_chalan || "",
      manufacture_cost: product_stock_category.manufacture_cost || "",
      general_cost: product_stock_category.general_cost || "",
      party_no: product_stock_category.party_no || "",
      truck_id: product_stock_category.truck_id || "",
      remarks: product_stock_category.remarks || "",
      production_date: product_stock_category.production_date || "",
      total_quantity: product_stock_category.total_quantity || 0,
      stock_products_all: [], // Will be filled from fetchSaleDetails
      product_package_id: "",
      product_package_category: "",
      warehouse_id: "",
      quantity: "",
      editIndex: null,
    });

    // Set edit mode
    setEditSaleId(resolvedProductionId);
    setIsAdding(false);
    setIsModalOpen(true);

    // Update search term for customer display
    setSearchTerm(product_stock_category.production_chalan || "");
    setSearchTermP("");

    // Find the customer in the customers array to display properly
    const customer = productionChalanList.find(
      (c) => c.id === resolvedProductionId
    );
    if (customer) {
      setSelectedCustomer(customer);
    } else {
      // If not found, fetch the customer
      try {
        if (token) {
          const response = await axios.get(
            `/api/auth/stock/product_stock?id=${resolvedProductionId}`,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          if (
            response.data &&
            response.data.products &&
            response.data.products.length > 0
          ) {
            setSelectedCustomer(response.data.products[0]);
          }
        }
      } catch (error) {
        console.error("Error fetching customer details:", error);
      }
    }

    // Fetch details including stock products
    await fetchSaleDetails(resolvedProductionId);

    // Fetch production chalan data for calculation display
    try {
      const chalanResponse = await axios.get(
        `/api/auth/stock/product_stock_chalan?id=${resolvedProductionId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (chalanResponse.data?.products?.length > 0) {
        setSelectedChalan(chalanResponse.data.products[0]);
      }
    } catch (error) {
      console.error("Error fetching chalan for edit:", error);
    }
  };

  // Fetch detailed product stock data
  // Enhance the fetchSaleDetails function to ensure names are properly loaded:

  const fetchSaleDetails = async (id) => {
    try {
      const response = await axios.get(
        `/api/auth/stock/product_stock?id=${id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data && response.data.products) {
        const detailedProducts = response.data.products;

        // Check if we got an array of products or just one product with stock details
        if (Array.isArray(detailedProducts) && detailedProducts.length > 0) {
          // Try parsing stock_products_all if it's a string
          let stockProductsParsed = [];

          const stockRaw = detailedProducts[0].stock_products_all;
          if (typeof stockRaw === "string") {
            try {
              stockProductsParsed = JSON.parse(stockRaw);
            } catch (e) {
              console.error("Failed to parse stock_products_all:", e);
            }
          } else if (Array.isArray(stockRaw)) {
            stockProductsParsed = stockRaw;
          }

          if (Array.isArray(stockProductsParsed)) {
            // Pre-fetch all product data at once to improve performance
            const productIds = [
              ...new Set(stockProductsParsed.map((p) => p.product_package_id)),
            ];
            const warehouseIds = [
              ...new Set(stockProductsParsed.map((p) => p.warehouse_id)),
            ];

            // Fetch all products in one request if possible
            let productNameMap = {};
            try {
              const productResponse = await axios.get(
                `/api/auth/product/products`,
                {
                  params: { ids: productIds.join(",") },
                  headers: { Authorization: `Bearer ${token}` },
                }
              );
              if (
                productResponse.data &&
                Array.isArray(productResponse.data.products)
              ) {
                productNameMap = productResponse.data.products.reduce(
                  (map, product) => {
                    map[product.id] = product.product_name;
                    return map;
                  },
                  {}
                );
              }
            } catch (err) {
              console.error("Error fetching product names:", err);
            }

            // Fetch all warehouses in one request if possible
            let warehouseNameMap = {};
            try {
              const warehouseResponse = await axios.get(
                `/api/auth/administration/warehouse?action=warehouses`,
                {
                  params: { ids: warehouseIds.join(",") },
                  headers: { Authorization: `Bearer ${token}` },
                }
              );
              if (
                warehouseResponse.data &&
                Array.isArray(warehouseResponse.data.data)
              ) {
                warehouseNameMap = warehouseResponse.data.data.reduce(
                  (map, warehouse) => {
                    map[warehouse.id] = warehouse.warehouse_name;
                    return map;
                  },
                  {}
                );
              }
            } catch (err) {
              console.error("Error fetching warehouse names:", err);
            }

            // Map the products with names
            const productsList = await Promise.all(
              stockProductsParsed.map(async (product) => {
                // Get product name from map or fetch individually if not found
                let productName =
                  productNameMap[product.product_package_id] || null;
                if (!productName) {
                  try {
                    const productResponse = await axios.get(
                      `/api/auth/product/products?id=${product.product_package_id}`,
                      {
                        headers: { Authorization: `Bearer ${token}` },
                      }
                    );

                    if (productResponse.data && productResponse.data.products) {
                      productName =
                        productResponse.data.products[0].product_name;
                    }
                  } catch (err) {
                    console.error(
                      "Error fetching individual product name:",
                      err
                    );
                  }
                }

                // Get warehouse name from map or fetch individually if not found
                let warehouseName =
                  warehouseNameMap[product.warehouse_id] || null;
                if (!warehouseName) {
                  try {
                    const warehouseResponse = await axios.get(
                      `/api/auth/administration/warehouse?action=warehouses&id=${product.warehouse_id}`,
                      {
                        headers: { Authorization: `Bearer ${token}` },
                      }
                    );

                    if (
                      warehouseResponse.data &&
                      warehouseResponse.data.data &&
                      warehouseResponse.data.data.length > 0
                    ) {
                      warehouseName =
                        warehouseResponse.data.data[0].warehouse_name;
                    }
                  } catch (err) {
                    console.error(
                      "Error fetching individual warehouse name:",
                      err
                    );
                  }
                }

                return {
                  product_package_id: product.product_package_id,
                  product_package_category: product.product_package_category,
                  warehouse_id: product.warehouse_id,
                  quantity: product.quantity,
                  product_cost: product.product_cost,
                  calculated_cost: (Number(product.quantity) || 0) * (Number(product.product_cost) || 0),
                  supply_product_name:
                    productName || `Product ID: ${product.product_package_id}`,
                  warehouse_name:
                    warehouseName || `Warehouse ID: ${product.warehouse_id}`,
                };
              })
            );

            setNewSale((prev) => ({
              ...prev,
              stock_products_all: productsList,
              remarks: detailedProducts[0]?.remarks || "",
              party_no: detailedProducts[0]?.party_no || "",
              truck_id: detailedProducts[0]?.truck_id || "",
              production_date:
                detailedProducts[0]?.production_date?.split("T")[0] || "",
            }));
          }
        }
      }
    } catch (error) {
      console.error("Error fetching product details:", error);
      setFeedbackMessage("Failed to fetch product details");
    }
  };

  // Fetch trucks data
  const fetchTrucks = async (searchTerm = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/administration/transport", {
          params: { page: 1, name: searchTerm },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.data)) {
          setTrucks(response.data.data);
        }
      } catch (error) {
        console.error("Error fetching trucks:", error);
        setFeedbackMessage("Failed to fetch trucks");
      }
    }
  };

  // Load trucks when dropdown is shown
  useEffect(() => {
    if (showDropdownTruck && trucks.length === 0) {
      fetchTrucks();
    }
  }, [showDropdownTruck]);

  // Close truck dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".truck-dropdown")) {
        setShowDropdownTruck(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Truck search handler
  const handleSearchChangeT = (e) => {
    const value = e.target.value;
    setSearchTermT(value);
    setShowDropdownTruck(true);
    fetchTrucks(value);
  };

  // Truck selection handler
  const handleSelectTruck = (truck) => {
    setSearchTermT(truck.truck_number || truck.id.toString());
    setNewSale((prevState) => ({
      ...prevState,
      truck_id: truck.id,
      truck_number: truck.truck_number || truck.id.toString(),
    }));
    setShowDropdownTruck(false);
  };

  // Fetch warehouse data
  const fetchWarehouse = async (searchTerm = "") => {
    if (token) {
      try {
        const response = await axios.get(
          "/api/auth/administration/warehouse?action=warehouses",
          {
            params: { name: searchTerm },
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (response.data && Array.isArray(response.data.data)) {
          setWarehouses(response.data.data);
        }
      } catch (error) {
        console.error("Error fetching trucks:", error);
        setFeedbackMessage("Failed to fetch trucks");
      }
    }
  };

  // Pre-load warehouses when token is ready
  useEffect(() => {
    if (token && warehouses.length === 0) {
      fetchWarehouse();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Load warehouses when dropdown is shown
  useEffect(() => {
    if (showDropdownWare && warehouses.length === 0) {
      fetchWarehouse();
    }
  }, [showDropdownWare]);

  // Close truck dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".warehouse-dropdown")) {
        setShowDropdownWare(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Truck search handler
  const handleSearchChangeW = (e) => {
    const value = e.target.value;
    setSearchTermW(value);
    setShowDropdownWare(true);
    fetchWarehouse(value);
  };

  // warehouse selection handler
  const handleSelectW = (warehouse) => {
    setSearchTermW(warehouse.warehouse_name || warehouse.id.toString());
    setNewSale((prevState) => ({
      ...prevState,
      warehouse_id: warehouse.id, // Changed from truck_id to warehouse_id
      warehouse_name: warehouse.warehouse_name || warehouse.id.toString(),
    }));
    setShowDropdownWare(false);
  };

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${isBarMode ? "md:left-[50px]" : "md:left-[200px]"
          }`}
      >
        <h1 className="text-2xl font-bold mb-6 text-center">
          {isBanglaMode
            ? "পণ্য স্টক এন্ট্রি ব্যবস্থাপনা"
            : "Product Stock Entry Management"}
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
            name="production_chalan"
            placeholder={isBanglaMode ? "চালান নম্বর খুঁজুন" : "Search Chalan No"}
            value={filters.production_chalan}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow"
          />
          <input
            type="date"
            name="production_date"
            value={filters.production_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2"
          />
          {canAdd && (
            <button
              onClick={handleAddSale}
              className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors whitespace-nowrap"
            >
              {isBanglaMode ? "+ স্টক এন্ট্রি যোগ" : "+ Add Stock Entry"}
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
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "তারিখ" : "Date"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "চালান নম্বর" : "Chalan No"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "পরিমাণ (ব্যাগ)" : "Quantity (Bags)"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "পণ্য খরচ" : "Product Costing(Bag)"}</th>
                  {(canEdit || canDelete) && (
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredProductStockCategoryList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-gray-400">
                      {isBanglaMode ? "কোনো ডেটা পাওয়া যায়নি" : "No data found"}
                    </td>
                  </tr>
                ) : (
                  filteredProductStockCategoryList.map((item, index) => (
                    <tr key={item.id} className="border-t hover:bg-gray-100 transition-colors">
                      <td className="py-2 px-4 align-top">{item.ps_entry_date ? formatDate(item.ps_entry_date) : (item.created_at ? formatDate(item.created_at) : "N/A")}</td>
                      <td className="py-2 px-4 align-top">{item.production_chalan || "N/A"}</td>
                      <td className="py-2 px-4 align-top">
                        {item.stock_products_all && item.stock_products_all.length > 0
                          ? item.stock_products_all.map((p, i) => (
                              <div key={i}>{p.supply_product_name || `Product ${i + 1}`}</div>
                            ))
                          : "N/A"}
                      </td>
                      <td className="py-2 px-4 align-top">
                        {item.stock_products_all && item.stock_products_all.length > 0
                          ? item.stock_products_all.map((p, i) => (
                              <div key={i}>{Number(p.quantity) || 0}</div>
                            ))
                          : (item.total_quantity ?? "N/A")}
                      </td>
                      <td className="py-2 px-4 align-top">
                        {item.stock_products_all && item.stock_products_all.length > 0
                          ? item.stock_products_all.map((p, i) => (
                              <div key={i}>{Number(p.product_cost) || 0}</div>
                            ))
                          : "N/A"}
                      </td>
                      {(canEdit || canDelete) && (
                        <td className="py-2 px-4 text-center">
                          <div className="flex justify-center gap-2">
                            {canEdit && (
                              <button
                                onClick={() => handleEditProductStockCategory(item)}
                                className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                                title="Edit"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                  <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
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
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white rounded-lg shadow-lg w-full h-full max-h-screen overflow-y-auto flex flex-col pt-5 md:px-8 max-w-5xl mx-auto"
            style={{ overflowX: 'hidden' }}>
            {/* Header with Close button */}
            <div className="flex justify-between items-center mb-4 border-b pb-2 relative">
              <div className="w-8"></div>
              <h2 className="text-2xl font-bold text-gray-800 text-center flex-1">
                {isAdding ? "Product Stock Entry" : "Edit Product Stock"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-red-500 text-white px-2 py-0.5 rounded-full hover:bg-red-600 text-sm w-8"
              >
                ✕
              </button>
            </div>

            {/* Feedback message */}
            {feedbackMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded text-center">
                {feedbackMessage}
              </div>
            )}

            {/* Main Form Sections */}
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex-1 bg-gray-50 p-4 rounded-lg shadow-sm">
                <div className="flex flex-col gap-3">
                  {/* Product Date */}
                  <div className="flex items-center mb-2">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "পণ্যের তারিখ" : "Product Date"}
                    </label>
                    <input
                      type="date"
                      name="product_date"
                      value={newSale.product_date}
                      onChange={handleChangePro}
                      className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                    />
                  </div>
                  {/* Production Chalan */}
                  <div className="flex items-center mb-2 relative customer-dropdown">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "প্রোডাকশন চালান" : "Production Chalan"}
                    </label>
                    <div className="relative w-64">
                      <input
                        type="text"
                        autoComplete="off"
                        name="customer_search"
                        value={searchTerm}
                        onChange={handleSearchChange}
                        onFocus={() => setShowDropdownCus(true)}
                        className="border border-gray-300 p-2 rounded-md text-sm w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                        placeholder={isBanglaMode ? "প্রোডাকশন অনুসন্ধান করুন..." : "Search production..."}
                        disabled={!isAdding}
                      />
                      {showDropdownCus && (
                        <ul className="absolute left-0 top-full mt-1 border p-1 max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded w-full">
                          {productionChalanList.map((chalan) => (
                            <li
                              key={chalan.id}
                              onClick={() => handleSelectChalan(chalan)}
                              className="p-1 hover:bg-gray-100 cursor-pointer text-sm"
                            >
                              {chalan.production_chalan}
                              {chalan.factory_name && ` - ${chalan.factory_name}`}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  {selectedChalan && selectedChalan.stock_products_all?.length > 0 && (
                    <div className="p-4 border rounded-md bg-gray-50 text-xs text-gray-700 mt-1">
                      <ul>
                        {selectedChalan.stock_products_all.map((item, idx) => {
                          const lineTotal = (Number(item.quantity) || 0) * (Number(item.unit_price_cal) || 0);
                          return (
                            <li key={idx} className="mb-1">
                              <span className="font-semibold">{item.supply_product_name}:</span>{" "}
                              {item.quantity} kg x {Number(item.unit_price_cal).toFixed(2)} ৳ ={" "}
                              <span className="font-semibold">{lineTotal.toFixed(2)} ৳</span>
                            </li>
                          );
                        })}
                        <li className="border-t pt-1 mt-1 font-semibold">
                          {isBanglaMode ? "মোট পরিমাণ:" : "Total Quantity:"} {totals.totalQuantitySum} kg |{" "}
                          {isBanglaMode ? "সর্বমোট:" : "Grand Total:"} {totals.lineTotalSum.toFixed(2)} ৳
                        </li>
                      </ul>
                    </div>
                  )}


                  {/* Manufacture Cost */}
                  <div className="flex items-center mb-2">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "উৎপাদন খরচ" : "Manufacture Cost"}
                    </label>
                    <MultiLangNumberInput
                      name="manufacture_cost"
                      value={newSale.manufacture_cost}
                      onChange={handleChangePro}
                      parentClassName="w-max"
                      className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                      allowDecimals={false}
                      allowNegative={false}
                      enabledLanguages={['bn', 'en']}
                      preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                    />
                  </div>

                  {/* Additional Cost */}
                  <div className="flex items-center mb-2">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "সাধারণ খরচ" : "General Cost"}
                    </label>
                    <MultiLangNumberInput
                      name="general_cost"
                      value={newSale.general_cost}
                      onChange={handleChangePro}
                      parentClassName="w-max"
                      className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                      allowDecimals={false}
                      allowNegative={false}
                      enabledLanguages={['bn', 'en']}
                      preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                    />
                  </div>

                  {(selectedChalan && (newSale.manufacture_cost || newSale.general_cost)) && (
                    <div className="p-4 border rounded-md bg-gray-50 text-xs text-gray-700 mt-1">

                      <>

                        {selectedChalan.stock_products_all?.length > 0 && (
                          <div>
                            <ul className="">
                              <li>
                                <span className="font-semibold">
                                  {isBanglaMode ? "মোট মূল্য:" : "Total Cost:"}
                                </span>{" "}
                                {(
                                  totals.lineTotalSum +
                                  Number(newSale.manufacture_cost) +
                                  Number(newSale.general_cost)
                                ).toFixed(2)}

                              </li>

                            </ul>
                          </div>
                        )}
                      </>

                    </div>)}
                  {/* Remarks */}
                  <div className="flex items-center mb-2">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "মন্তব্য" : "Remarks"}
                    </label>
                    <textarea
                      name="remarks"
                      value={newSale.remarks}
                      onChange={handleChangePro}
                      className="border border-gray-300 p-2 rounded-md text-sm w-64 h-20 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200 resize-none"
                      placeholder={isBanglaMode ? "মন্তব্য লিখুন" : "Enter Remarks"}
                    />
                  </div>
                </div>
              </div>
              <div className="flex-1 bg-gray-50 p-4 rounded-lg shadow-sm">
                <div className="flex flex-col gap-3">
                  {selectedChalan &&
                    <div className="p-4 border rounded-md bg-gray-50 text-xs text-gray-700 mt-1">

                      <ul className="">

                        <li >

                          <span className="font-semibold">{isBanglaMode ? "বাকি খরচ: " : "Remaining Cost: "}
                            {calculateRemainingCost().toFixed(2)}</span>
                        </li>

                      </ul>
                    </div>
                  }
                  {/* Product Category */}
                  <div className="flex items-center mb-2 relative product-dropdown">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "পণ্যের বিভাগ" : "Product Category"}
                    </label>
                    <div className="relative w-64">
                      <input
                        type="text"
                        autoComplete="off"
                        name="product_search"
                        value={searchTermP}
                        onChange={handleSearchChangeP}
                        onFocus={() => setShowDropdownPro(true)}
                        className="border border-gray-300 p-2 rounded-md text-sm w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                        placeholder={isBanglaMode ? "পণ্য অনুসন্ধান করুন..." : "Search Product..."}
                      />
                      {showDropdownPro && (
                        <ul className="absolute left-0 top-full mt-1 border p-1 max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded w-full">
                          {products.map((product) => (
                            <li
                              key={product.id}
                              onClick={() => handleSelectProduct(product)}
                              className="p-1 hover:bg-gray-100 cursor-pointer text-sm"
                            >
                              {product.product_name}
                              {product.quantity_in_package && ` - ${product.quantity_in_package} Kg`}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Product Quantity */}
                  <div className="flex items-center mb-2">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "পণ্যের পরিমাণ (বস্তা)" : "Product Quantity (Bag)"}
                    </label>
                    <MultiLangNumberInput
                      name="quantity"
                      value={newSale.quantity}
                      onChange={handleChangePro}
                      parentClassName="w-max"
                      className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                      placeholder={isBanglaMode ? "পরিমাণ" : "Quantity"}
                      allowDecimals={false}
                      allowNegative={false}
                      enabledLanguages={['bn', 'en']}
                      preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                    />
                  </div>
                  {/* Product Cost */}
                  <div className="flex items-center mb-2">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "পণ্য খরচ" : "Product Costing(Bag)"}
                    </label>
                    <MultiLangNumberInput
                      name="product_cost"
                      value={newSale.product_cost}
                      onChange={handleChangePro}
                      parentClassName="w-max"
                      className="border border-gray-300 p-2 rounded-md text-sm w-64 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                      placeholder={isBanglaMode ? "পণ্যের খরচ" : "Product Cost"}
                      allowDecimals={false}
                      allowNegative={false}
                      enabledLanguages={['bn', 'en']}
                      preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                    />
                  </div>
                  {/* Warehouse */}
                  <div className="flex items-center mb-2 relative warehouse-dropdown">
                    <label className="w-40 text-sm font-medium text-gray-600 mr-2">
                      {isBanglaMode ? "গুদাম" : "Warehouse"}
                    </label>
                    <div className="relative w-64">
                      <input
                        type="text"
                        autoComplete="off"
                        name="warehouse_search"
                        value={searchTermW}
                        onChange={handleSearchChangeW}
                        onFocus={() => setShowDropdownWare(true)}
                        className="border border-gray-300 p-2 rounded-md text-sm w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                        placeholder={isBanglaMode ? "গুদাম অনুসন্ধান করুন..." : "Search Warehouse..."}
                      />
                      {showDropdownWare && (
                        <ul className="absolute left-0 top-full mt-1 border p-1 max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded w-full">
                          {warehouses.map((warehouse) => (
                            <li
                              key={warehouse.id}
                              onClick={() => handleSelectW(warehouse)}
                              className="p-1 hover:bg-gray-100 cursor-pointer text-sm"
                            >
                              {warehouse.warehouse_name}
                              {warehouse.warehouse_row_capacity && ` - ${warehouse.warehouse_row_capacity}`}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  {/* Add/Update Button */}
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        if (newSale.editIndex !== null) {
                          handleUpdateProduct();
                        } else {
                          handleAddProduct();
                        }


                      }}

                      className={`p-2 w-full text-sm mt-2 ${newSale.editIndex !== null ? "bg-green-500" : "bg-blue-500"
                        } text-white rounded hover:opacity-90`}
                    >
                      {isBanglaMode
                        ? newSale.editIndex !== null
                          ? "পণ্য আপডেট করুন"
                          : "পণ্য যুক্ত করুন"
                        : newSale.editIndex !== null
                          ? "Update Product"
                          : "Add Product"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Products Table */}
            <div className="mt-2 bg-white p-4 rounded-lg shadow-sm" style={{ marginTop: 8 }}>
              <h3 className="text-lg font-semibold mb-2 text-gray-700 pb-2">
                {isBanglaMode ? "নির্বাচিত পণ্যসমূহ" : "Selected Products"}
              </h3>
              <div className="overflow-x-auto md:overflow-x-visible">
                <table className="border w-full min-w-0">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="border p-2 text-left">
                        {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                      </th>
                      <th className="border p-2 text-center">
                        {isBanglaMode ? "গুদাম" : "Warehouse"}
                      </th>
                      <th className="border p-2 text-center">
                        {isBanglaMode ? "পরিমাণ" : "Quantity"}
                      </th>
                      <th className="border p-2 text-center">
                        {isBanglaMode ? "পণ্য খরচ" : "Product Costing(Bag)"}
                      </th>
                      <th className="border p-2 text-right">
                        {isBanglaMode ? "অ্যাকশন" : "Actions"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {newSale.stock_products_all.map((product, index) => (
                      <tr key={index}>
                        <td className="border p-2 text-left">
                          {product.supply_product_name ||
                            `${isBanglaMode ? "আইডি" : "ID"}: ${product.product_package_id
                            }`}
                        </td>
                        <td className="border p-2 text-center">
                          {product.warehouse_name ||
                            `${isBanglaMode ? "আইডি" : "ID"}: ${product.warehouse_id}`}
                        </td>
                        <td className="border p-2 text-center">{product.quantity}</td>
                        <td className="border p-2 text-center">{product.product_cost}</td>
                        <td className="border p-2 text-right">
                          <button
                            onClick={() => handleEditSaleProduct(index)}
                            className="bg-yellow-500 text-white p-1 mr-2 rounded hover:bg-yellow-600"
                          >
                            {isBanglaMode ? "এডিট করুন" : "Edit"}
                          </button>
                          <button
                            onClick={() => handleDeleteSaleProduct(index)}
                            className="bg-red-500 text-white p-1 rounded hover:bg-red-600"
                          >
                            {isBanglaMode ? "মুছুন" : "Delete"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-center mt-8 space-x-8 border-t pt-6">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-6 py-2 rounded hover:bg-gray-600"
              >
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
              </button>
              <button
                onClick={handleSaveSale}
                className="bg-green-500 text-white px-6 py-2 rounded hover:bg-green-600"
              >
                {isBanglaMode ? (isAdding ? "সেভ করুন" : "আপডেট করুন") : isAdding ? "Save" : "Update"}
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

export default ProductStock;