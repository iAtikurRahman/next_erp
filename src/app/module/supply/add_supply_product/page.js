"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import MultiLangNumberInput from "@/app/_components/MultiLangNumberInput";
import { useModulePermissions } from "../../../_components/PermissionsContext";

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

/**
 * Convert Bengali numbers to English numbers
 * @param {string|number} text - Text containing Bengali numbers
 * @returns {string} - Text with English numbers
 */
const convertToEnglishNumbers = (text) => {
  const bengaliToEnglish = {
    "০": "0",
    "১": "1",
    "২": "2",
    "৩": "3",
    "৪": "4",
    "৫": "5",
    "৬": "6",
    "৭": "7",
    "৮": "8",
    "৯": "9",
  };
  return String(text).replace(
    /[০-৯]/g,
    (digit) => bengaliToEnglish[digit] || digit
  );
};

/**
 * Format date for display in Bengali or English
 * @param {string} dateString - Date string
 * @param {boolean} isBanglaMode - Whether to format in Bengali
 * @returns {string} - Formatted date
 */
const formatDate = (dateString, isBanglaMode) => {
  if (!dateString) return "N/A";
  try {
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
  } catch (error) {
    return "N/A";
  }
};

const truncateProductName = (name, maxLength = 15) => {
  if (!name) return "N/A";
  const text = String(name).trim();
  return text.length > maxLength ? `${text.slice(0, maxLength)}..` : text;
};

const SupplierProduct = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("supply", "add_supply_product");
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const seveUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(seveUserId);
  }, []);

  const [supproducts, setSupproducts] = useState([]);
  const [allSupproducts, setAllSupproducts] = useState([]); // Store all fetched products
  const [filters, setFilters] = useState({
    supplier_name: "",
    product_name: "",
    sale_from: "",
  });
  const [newSupproduct, setNewSupproduct] = useState({
    chalan_no: "",
    serial_no: "",
    party_no: "",
    truck_id: "",
    sale_type: "",
    customer_id: "",
    customer: "",
    sale_from: "",
    sale_date: "",
    discount: 0,
    additional_cost: 0,
    transportion_cost: 0,
    transportation_cost_display: "",
    warehouse_id: "",
    total_quantity: 0,
    total_sale_amount: 0,
    sale_all_products: [],
    product_package_id: "",
    quantity: "",
    product_unit_price: "",
    product_total_price: 0,
    totalAmount: 0,
    payment_amount: 0,
    editIndex: null,
    total_payable_amount: "", //it will be
    bags_count: "",
    weight_per_bag: "",
    mon: "",
    remarks: "",
  });
  // States for sidebar collapse and dark mode sale_date
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [editSaleId, setEditSaleId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("supply_add_supply_product_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("supply_add_supply_product_page");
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
  const [searchTermW, setSearchTermW] = useState(""); // For warehouse search
  const [searchTermT, setSearchTermT] = useState(""); // For truck search
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]); // For warehouses
  const [trucks, setTrucks] = useState([]); // For trucks
  const [showDropdownCus, setShowDropdownCus] = useState(false);
  const [showDropdownPro, setShowDropdownPro] = useState(false);
  const [showDropdownWarehouse, setShowDropdownWarehouse] = useState(false);
  const [showDropdownTruck, setShowDropdownTruck] = useState(false); // For truck dropdown
  const [showDropdownFilterProduct, setShowDropdownFilterProduct] =
    useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedWarehouse, setSelectedWarehouse] = useState(null);
  const [selectedTruck, setSelectedTruck] = useState(null); // For selected truck
  const dropdownRef = useRef(null); // Ref for dropdown container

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
    if (token) {
      fetchAllSupProducts(token); // Fetch all products once on mount
      fetchSuppliers(); // Fetch suppliers on component mount
    }
  }, [token]);

  const fetchSupProducts = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/supplier/sup_product", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.products)) {
        console.log("Fetched products:", response.data.products);
        // Log the sale_products_all for the first product to debug
        if (response.data.products.length > 0) {
          console.log("First product sale_products_all:", response.data.products[0].sale_products_all);
          try {
            const parsed = JSON.parse(response.data.products[0].sale_products_all || "[]");
            console.log("Parsed sale_products_all:", parsed);
          } catch (e) {
            console.error("Error parsing sale_products_all:", e);
          }
        }
        setSupproducts(response.data.products);
        setTotalPages(Math.ceil(response.data.products[0]?.total / 10));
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

  // Fetch all products at once for client-side filtering and pagination
  const fetchAllSupProducts = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/supplier/sup_product", {
        params: { per_page: 10000 },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const allProducts = response.data?.products || response.data?.data || [];
      
      setAllSupproducts(allProducts);
      setSupproducts(allProducts);
      setTotalPages(Math.ceil(allProducts.length / 10));
    } catch (error) {
      console.error("Error fetching all products:", error);
      setFeedbackMessage("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  };

  // Function to fetch trucks
  const fetchTrucks = async (searchTerm = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/administration/transport", {
          params: { page: 1, name: searchTerm },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && response.data.data) {
          // If it's an array, use it directly; otherwise, convert to array
          const trucksData = Array.isArray(response.data.data)
            ? response.data.data
            : [response.data.data];
          setTrucks(trucksData);
        }
      } catch (error) {
        console.error("Error fetching trucks:", error);
        setFeedbackMessage("Failed to fetch trucks");
      }
    }
  };

  // Modify fetchWarehouse to return data
  const fetchWarehouse = useCallback(
    async (searchTerm = "") => {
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
            return response.data.data;
          }
          return [];
        } catch (error) {
          console.error("Error fetching warehouses:", error);
          setFeedbackMessage("Failed to fetch warehouses");
          return [];
        }
      }
      return [];
    },
    [token, setFeedbackMessage]
  );

  const handleAddSale = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const currentDateTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
    // Reset all form fields to default values
    setNewSupproduct({
      chalan_no: "", // Set from API data
      serial_no: "", // Set from API data
      party_no: "",
      truck_id: "",
      sale_type: "",
      customer_id: "",
      customer: "",
      sale_from: "",
      sales_by: "",
      sale_date: "",
      chalan_date: currentDateTime,
      total_quantity: 0,
      total_sale_amount: 0,
      sale_all_products: [],
      product_package_id: "",
      quantity: "",
      product_unit_price: "",
      product_total_price: 0,
      totalAmount: 0,
      payment_amount: 0,
      editIndex: null,
      discount: 0,
      additional_cost: 0,
      transportion_cost: 0,
      transportation_cost_display: "",
      warehouse_id: "",
      total_payable_amount: "",
      bags_count: "",
      weight_per_bag: "",
      mon: "",
      remarks: "",
    });

    // Reset search terms
    setSearchTerm("");
    setSearchTermP("");
    setSearchTermW("");
    setSearchTermT("");

    // Reset selected items
    setSelectedProduct(null);
    setSelectedCustomer(null);
    setSelectedWarehouse(null);
    setSelectedTruck(null);

    // Set mode and open modal
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleEditSupproduct = (sale) => {
    // First, map any supplier data
    const supplierName =
      customers.find((c) => c.id === sale.supplier_id)
        ?.supplier_organization_name ||
      sale.supplier_organization_name ||
      "";

    // Parse the sale_products_all JSON string
    let saleProducts = [];
    try {
      saleProducts = sale.sale_products_all
        ? JSON.parse(sale.sale_products_all)
        : [];
    } catch (error) {
      console.error("Error parsing sale_products_all:", error);
    }

    // Create a properly structured sale object that matches your form's state model
    const mappedSale = {
      id: sale.id,
      chalan_no: sale.chalan_no || "",
      chalan_date: sale.chalan_date
        ? new Date(sale.chalan_date).toISOString().slice(0, 16)
        : "",
      serial_no: sale.serial_no || "",
      party_no: sale.party_no || "",
      truck_id: sale.truck_id || "",
      sale_type: sale.sale_type || "",
      customer_id: sale.supplier_id || "",
      customer: supplierName,
      sale_from: sale.sale_from || "",
      sale_date: sale.sale_date || "",
      total_quantity: sale.total_quantity || 0,
      total_sale_amount: sale.total_amount || sale.total_sale_amount || 0,
      // Add these three fields
      additional_cost: sale.additional_cost || 0,
      transportion_cost: sale.transportion_cost || 0,
      transportation_cost_display: sale.transportion_cost || "",
      discount: sale.discount || 0,
      total_payable_amount: sale.total_payable_amount || 0,
      warehouse_id: sale.warehouse_id || "",
      remarks: sale.remarks || "",
      sale_all_products: Array.isArray(saleProducts)
        ? saleProducts.map((product) => ({
            product_name: product.product_name,
            product_package_id: product.product_package_id,
            product_unit_price: product.product_unit_price,
            quantity: product.quantity,
            warehouse_id: product.warehouse_id,
            bags_count: product.bags_count || null,
            weight_per_bag: product.weight_per_bag || null,
            product_total_price:
              product.product_total_price ||
              product.product_unit_price * product.quantity,
          }))
        : [],
      product_package_id: "",
      quantity: "",
      product_unit_price: "",
      warehouse_id: "",
      product_total_price: 0,
      totalAmount: sale.total_sale_amount || 0,
      payment_amount: sale.payment_amount || 0,
      editIndex: null,
    };

    // Update search term for supplier display
    setSearchTerm(supplierName);

    // Set selected supplier if supplier data exists
    if (sale.supplier_id) {
      const supplier = customers.find((c) => c.id === sale.supplier_id);
      if (supplier) {
        setSelectedCustomer(supplier);
      } else {
        // If supplier not found in current list, fetch suppliers to ensure we have the data
        fetchSuppliers();
      }
    }

    // If warehouse exists, set the warehouse name
    if (sale.warehouse_id) {
      fetchWarehouse();
      // Set warehouse search term when data is available
      const warehouse = warehouses.find((w) => w.id === sale.warehouse_id);
      if (warehouse) {
        setSearchTermW(warehouse.warehouse_name);
      }
    }

    // If truck exists, set the truck name
    if (sale.truck_id) {
      fetchTrucks();
      // Handle truck data when available
      fetchTruckDetails(sale.truck_id);
    } else if (sale.other_truck_number) {
      setSearchTermT(sale.other_truck_number);
    }

    // Set the mapped sale data to the form state
    setNewSupproduct(mappedSale);

    // Set the edit mode
    setEditSaleId(sale.id);
    setIsAdding(false);
    setIsModalOpen(true);

    // If you need to fetch the detailed sale data including products
    fetchSupproductDetails(sale.id);
  };

  // Fetch truck details by ID
  const fetchTruckDetails = async (truckId) => {
    if (!token || !truckId) return;

    try {
      const response = await axios.get(
        `/api/auth/administration/transport?id=${truckId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data && response.data.data) {
        const truck = Array.isArray(response.data.data)
          ? response.data.data.find((t) => t.id === truckId)
          : response.data.data;

        if (truck) {
          setSearchTermT(
            truck.truck_number || truck.name || `Truck #${truckId}`
          );
          setSelectedTruck(truck);
        }
      }
    } catch (error) {
      console.error("Error fetching truck details:", error);
    }
  };

  // Update the handleSaveSale function to properly handle product data
  const handleSaveSale = async () => {
    console.log("Save button clicked");
    console.log("Current newSupproduct:", newSupproduct);

    if (!newSupproduct.sale_all_products.length) {
      setFeedbackMessage("At least one product is required.");
      setTimeout(() => setFeedbackMessage(""), 5000);
      return;
    }

    // Check if supplier is selected
    if (!newSupproduct.customer_id) {
      setFeedbackMessage("Supplier selection is required.");
      setTimeout(() => setFeedbackMessage(""), 5000);
      return;
    }

    // Check if all products have warehouse_id
    const hasIncompleteProducts = newSupproduct.sale_all_products.some(
      (product) => !product.warehouse_id
    );

    if (hasIncompleteProducts) {
      setFeedbackMessage("All products must have a warehouse selected.");
      setTimeout(() => setFeedbackMessage(""), 5000);
      return;
    }

    setLoading(true);

    try {
      // Format the data according to API requirements
      let saleData = {
        serial_no: newSupproduct.serial_no,
        party_no: newSupproduct.party_no,
        chalan_no: newSupproduct.chalan_no,
        chalan_date: newSupproduct.chalan_date,
        truck_id: newSupproduct.truck_id || null,
        other_truck_number: !newSupproduct.truck_id && searchTermT ? searchTermT : null,
        supplier_id: newSupproduct.customer_id, // Renamed from customer_id to supplier_id
        total_quantity: newSupproduct.total_quantity,
        total_amount: newSupproduct.total_sale_amount,
        is_deleted: 0,
        updated_by: userId,
        created_by: userId,
        additional_cost: Number(newSupproduct.additional_cost) || 0,
        transportion_cost: Number(newSupproduct.transportation_cost_display) || 0,
        discount: Number(newSupproduct.discount) || 0,
        total_payable_amount: Number(newSupproduct.total_payable_amount),
        remarks: newSupproduct.remarks || "",
        // Format products according to API requirements
        all_products: newSupproduct.sale_all_products.map((product) => ({
          supply_product_id: product.product_package_id, // Renamed from product_package_id
          package_variant: 1, // Add appropriate value
          quantity: Number(product.quantity),
          unit_price: Number(product.product_unit_price),
          total_price: Number(product.product_total_price),
          warehouse_id: product.warehouse_id, // Using the selected warehouse_id
          bags_count: product.bags_count && product.bags_count !== "" ? Number(product.bags_count) : null,
          weight_per_bag: product.weight_per_bag && product.weight_per_bag !== ""
            ? Number(product.weight_per_bag)
            : null,
        })),
      };

      // If editing, add stock_id
      if (!isAdding) {
        saleData.stock_id = editSaleId;
      }

      const url = isAdding
        ? "/api/auth/supplier/sup_product"
        : `/api/auth/supplier/sup_product?id=${editSaleId}`;
      const method = isAdding ? "post" : "put";

      const response = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        data: saleData,
      });

      if (response.data.success) {
        fetchAllSupProducts(token); // Refresh all data (non-blocking)
        setFeedbackMessage(
          isAdding
            ? "Product added successfully!"
            : "Product updated successfully!"
        );
        setIsModalOpen(false);
        setEditSaleId(null);
        setIsAdding(false);
      } else {
        setFeedbackMessage(
          response.data.message || "Failed to save sale. Please try again."
        );
      }
    } catch (error) {
      console.error("Error saving sale:", error);
      setFeedbackMessage(
        `Failed to save sale: ${error.response?.data?.message || error.message}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSale = async (id) => {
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
      fetchAllSupProducts(token);
      setFeedbackMessage("Product deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete product: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  // Add this new function to fetch detailed sale data if needed
  const fetchSupproductDetails = async (saleId) => {
    try {
      const response = await axios.get(
        `/api/auth/supplier/sup_product?id=${saleId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data && response.data.sale) {
        const detailedSale = response.data.sale;
        setNewSupproduct((prev) => ({
          ...prev,
          sale_all_products: detailedSale.sale_all_products || [],
        }));
      }
    } catch (error) {
      console.error("Error fetching sale details:", error);
      setFeedbackMessage("Failed to fetch sale details");
    }
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setCurrentPage(1); // Reset to first page when filter changes
  };

  const getSupplierOrganizationName = (sale) => {
    const directName =
      sale?.supplier_organization_name ||
      sale?.organization_name ||
      sale?.customer_organization_name ||
      "";
    if (directName) return directName;

    const supplierId = Number(sale?.supplier_id || sale?.customer_id || 0);
    if (!supplierId) return "";

    const matchedSupplier = customers.find(
      (customer) => Number(customer?.id) === supplierId
    );

    return (
      matchedSupplier?.supplier_organization_name ||
      matchedSupplier?.organization_name ||
      matchedSupplier?.customer_organization_name ||
      ""
    );
  };

  const filteredSales = allSupproducts.filter((sale) => {
    const supplierName = getSupplierOrganizationName(sale).toLowerCase();
    const saleFrom = String(sale?.sale_from || "").toLowerCase();
    let productNames = "";

    try {
      const saleProducts = JSON.parse(sale?.sale_products_all || "[]");
      productNames = Array.isArray(saleProducts)
        ? saleProducts
            .map((p) => String(p?.product_name || "").toLowerCase())
            .join(" ")
        : "";
    } catch (error) {
      productNames = "";
    }

    return (
      (!filters.supplier_name ||
        supplierName.includes(filters.supplier_name.toLowerCase())) &&
      (!filters.product_name ||
        productNames.includes(String(filters.product_name).toLowerCase())) &&
      (!filters.sale_from ||
        saleFrom.includes(String(filters.sale_from).toLowerCase()))
    );
  });

  // Calculate pagination based on filtered results
  const itemsPerPage = 10;
  const calculatedTotalPages = Math.ceil(filteredSales.length / itemsPerPage);
  
  // Adjust currentPage if it exceeds calculated total pages
  const adjustedCurrentPage = currentPage > calculatedTotalPages ? calculatedTotalPages : currentPage;
  
  // Get paginated data from filtered sales
  const paginatedFilteredSales = filteredSales.slice(
    (adjustedCurrentPage - 1) * itemsPerPage,
    adjustedCurrentPage * itemsPerPage
  );

  const handlePageChange = (page) => {
    sessionStorage.setItem("supply_add_supply_product_page", page);
    setCurrentPage(page);
    // No need to fetch - we have all data already loaded
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  //for customer
  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false); // Close dropdown
      }
    };

    document.addEventListener("click", handleOutsideClick);

    return () => {
      document.removeEventListener("click", handleOutsideClick);
    };
  }, []);

  // Fetch customers (all or filtered by search term)
  const fetchSuppliers = async (name = "") => {
    if (token) {
      try {
        // Try different approaches to get all suppliers
        const response = await axios.get("/api/auth/supplier", {
          params: {
            orgOrName: name,
            limit: 1000, // Try limit parameter
            per_page: 1000, // Try per_page parameter
            page_size: 1000, // Try page_size parameter
            all: true, // Try all parameter
          },
          headers: { Authorization: `Bearer ${token}` },
        });

        console.log("Full Suppliers API response:", response.data); // Debug log
        console.log("Response keys:", Object.keys(response.data)); // Show all keys in response

        // Try different possible response structures
        let suppliers = [];
        if (response.data.suppliers && Array.isArray(response.data.suppliers)) {
          suppliers = response.data.suppliers;
        } else if (response.data.data && Array.isArray(response.data.data)) {
          suppliers = response.data.data;
        } else if (Array.isArray(response.data)) {
          suppliers = response.data;
        }

        console.log("Extracted suppliers count:", suppliers.length); // Debug log
        console.log("First few suppliers:", suppliers.slice(0, 3)); // Show first 3 suppliers structure

        if (suppliers.length === 0) {
          console.warn(
            "No suppliers found in response. Full response:",
            response.data
          );
        }

        setCustomers(suppliers);
      } catch (error) {
        console.error("Error fetching suppliers:", error.message);
        console.error("Full error response:", error.response?.data); // API error details
        console.error("Full error:", error); // More detailed error logging
      }
    }
  };

  //---------------------------------------------------- for add product
  // Modify fetchProductCats to return data
  const fetchProductCats = async (searchTerm = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/supplier/product_cat/", {
          params: { name: searchTerm },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.products)) {
          setProducts(response.data.products);
          return response.data.products;
        }
        return [];
      } catch (error) {
        console.error("Error fetching products:", error);
        setFeedbackMessage("Failed to fetch products");
        return [];
      }
    }
    return [];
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

  // Add warehouse dropdown click outside handler
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".warehouse-dropdown")) {
        setShowDropdownWarehouse(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Add truck dropdown click outside handler
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".truck-dropdown")) {
        setShowDropdownTruck(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".product-filter-dropdown")) {
        setShowDropdownFilterProduct(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load products when dropdown is shown
  useEffect(() => {
    if (showDropdownPro && products.length === 0) {
      fetchProductCats();
    }
  }, [showDropdownPro]);

  useEffect(() => {
    if (token && products.length === 0) {
      fetchProductCats();
    }
  }, [token]);

  // Pre-load warehouses when token is ready (like products)
  useEffect(() => {
    if (token && warehouses.length === 0) {
      fetchWarehouse();
    }
  }, [token]);

  // Load warehouses when dropdown is shown
  useEffect(() => {
    if (showDropdownWarehouse && warehouses.length === 0) {
      fetchWarehouse();
    }
  }, [showDropdownWarehouse, warehouses.length, fetchWarehouse]);

  // Load trucks when dropdown is shown
  useEffect(() => {
    if (showDropdownTruck && trucks.length === 0) {
      fetchTrucks();
    }
  }, [showDropdownTruck]);

  // Updated product search handler
  const handleSearchChangeP = (e) => {
    const value = e.target.value;
    setSearchTermP(value);
    setShowDropdownPro(true);
    fetchProductCats(value);
  };

  // Warehouse search handler
  const handleSearchChangeW = (e) => {
    const value = e.target.value;
    setSearchTermW(value);
    setShowDropdownWarehouse(true);
    fetchWarehouse(value);
  };

  // Truck search handler
  const handleSearchChangeT = (e) => {
    const value = e.target.value;
    setSearchTermT(value);
    setShowDropdownTruck(true);
    // Clear truck_id — user is typing manually, not selecting from dropdown
    setNewSupproduct((prevState) => ({
      ...prevState,
      truck_id: "",
    }));
    setSelectedTruck(null);
  };

  const handleFilterProductChange = (e) => {
    const value = e.target.value;
    setFilters((prev) => ({ ...prev, product_name: value }));
    setShowDropdownFilterProduct(true);
    fetchProductCats(value);
  };

  const handleSelectFilterProduct = (productName) => {
    setFilters((prev) => ({ ...prev, product_name: productName }));
    setShowDropdownFilterProduct(false);
  };

  // Updated product selection handler
  const handleSelectProduct = (product) => {
    setSearchTermP(product.supply_product_name);
    setNewSupproduct((prevState) => ({
      ...prevState,
      product_package_id: product.id,
      product_unit_price: product.unit_price || 0,
    }));
    setSelectedProduct(product);
    setShowDropdownPro(false);
  };

  // Warehouse selection handler
  const handleSelectWarehouse = (warehouse) => {
    setSearchTermW(warehouse.warehouse_name); // Assuming 'warehouse_name' is the field for warehouse name
    setNewSupproduct((prevState) => ({
      ...prevState,
      warehouse_id: warehouse.id,
    }));
    setSelectedWarehouse(warehouse);
    setShowDropdownWarehouse(false);
  };

  // Truck selection handler
  const handleSelectTruck = (truck) => {
    setSearchTermT(truck.truck_number); // Use appropriate field for truck name
    setNewSupproduct((prevState) => ({
      ...prevState,
      truck_id: truck.id,
    }));
    setSelectedTruck(truck);
    setShowDropdownTruck(false);
  };

  // Update these state management functions
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    setShowDropdownCus(true);
    fetchSuppliers(value);
  };

  const handleSelectCustomer = (customer) => {
    const organizationName =
      customer.supplier_organization_name || customer.organization_name || "";
    setSearchTerm(organizationName);
    setNewSupproduct((prevState) => ({
      ...prevState,
      customer_id: customer.id,
      customer: organizationName,
    }));
    setSelectedCustomer(customer);
    setShowDropdownCus(false); // Close the dropdown
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".customer-dropdown")) {
        setShowDropdownCus(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (showDropdownCus && customers.length === 0) {
      fetchSuppliers();
    }
  }, [showDropdownCus]);

  const handleEditSaleProduct = async (index) => {
    const productToEdit = newSupproduct.sale_all_products[index];

    // Set loading state if necessary
    setLoading(true);

    try {
      // First ensure products are loaded - wait for this call to complete
      const productsData = await fetchProductCats();

      // Find the product in the products list
      let productDetails = productsData.find(
        (p) => p.id === productToEdit.product_package_id
      );

      // If not found in the current list, fetch it specifically
      if (!productDetails) {
        productDetails = await fetchProductDetails(
          productToEdit.product_package_id
        );
      }

      // Set search term and selected product regardless of where we found it
      if (productDetails) {
        setSearchTermP(productDetails.supply_product_name);
        setSelectedProduct(productDetails);
      }

      // Ensure warehouses are loaded
      const warehousesData = await fetchWarehouse();

      if (productToEdit.warehouse_id) {
        let warehouseDetails = warehousesData.find(
          (w) => w.id === productToEdit.warehouse_id
        );

        if (!warehouseDetails) {
          warehouseDetails = await fetchWarehouseDetails(
            productToEdit.warehouse_id
          );
        }

        // Set warehouse search term and selected warehouse
        if (warehouseDetails) {
          setSearchTermW(warehouseDetails.warehouse_name);
          setSelectedWarehouse(warehouseDetails);
        }
      }

      // Now update the form with the product data
      setNewSupproduct({
        ...newSupproduct,
        product_package_id: productToEdit.product_package_id,
        product_unit_price: productToEdit.product_unit_price,
        product_unit_price: productToEdit.product_unit_price,
        quantity: productToEdit.quantity,
        product_total_price: productToEdit.product_total_price,
        warehouse_id: productToEdit.warehouse_id,
        bags_count: productToEdit.bags_count || "",
        weight_per_bag: productToEdit.weight_per_bag || "",
        editIndex: index,
      });
    } catch (error) {
      console.error("Error editing product:", error);
      setFeedbackMessage("Error loading product details");
    } finally {
      setLoading(false);
    }
  };

  // Updated fetchProductDetails to return product data
  const fetchProductDetails = async (productId) => {
    if (!token || !productId) return null;

    try {
      const response = await axios.get(
        `/api/auth/supplier/product_cat?id=${productId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data && response.data.products) {
        const product = response.data.products;
        setSearchTermP(product.supply_product_name);
        setSelectedProduct(product);
        return product;
      }
      return null;
    } catch (error) {
      console.error("Error fetching product details:", error);
      return null;
    }
  };

  // Updated fetchWarehouseDetails to return warehouse data
  const fetchWarehouseDetails = async (warehouseId) => {
    if (!token || !warehouseId) return null;

    try {
      const response = await axios.get(
        `/api/auth/administration/warehouse?action=warehouses&id=${warehouseId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data && response.data.data) {
        const warehouse = response.data.data;
        setSearchTermW(warehouse.warehouse_name);
        setSelectedWarehouse(warehouse);
        return warehouse;
      }
      return null;
    } catch (error) {
      console.error("Error fetching warehouse details:", error);
      return null;
    }
  };

  // Add this useEffect to load product and warehouse data when editing
  useEffect(() => {
    if (newSupproduct.editIndex !== null) {
      // Ensure products are loaded
      if (products.length === 0) {
        fetchProductCats();
      }

      // Ensure warehouses are loaded
      if (warehouses.length === 0) {
        fetchWarehouse();
      }
    }
  }, [newSupproduct.editIndex]);

  const handleUpdateProduct = () => {
    if (newSupproduct.editIndex === null) return;

    // Validate required fields
    if (
      !newSupproduct.product_package_id ||
      !newSupproduct.product_unit_price ||
      !newSupproduct.bags_count ||
      !newSupproduct.quantity ||
      !newSupproduct.warehouse_id
    ) {
      alert(
        isBanglaMode
          ? "পণ্য আপডেট করার আগে সব তথ্য পূরণ করুন। বস্তার সংখ্যা এবং পরিমাণ আবশ্যক।"
          : "Please fill in all product details before updating. Number of Bags and Quantity are required."
      );
      return;
    }

    const quantity = Number(newSupproduct.quantity);
    if (quantity <= 0) {
      alert(
        isBanglaMode
          ? "পরিমাণ ০ এর চেয়ে বেশি হতে হবে। পরিমাণ সঠিকভাবে লিখুন।"
          : "Quantity must be greater than 0. Please enter a valid quantity."
      );
      return;
    }

    // Get the product name from the selectedProduct state
    const productName =
      selectedProduct?.supply_product_name || "Unknown Product";

    // Ensure weight_per_bag is calculated
    let finalWeightPerBag = newSupproduct.weight_per_bag;
    if ((!finalWeightPerBag || finalWeightPerBag === "") && newSupproduct.bags_count && quantity > 0) {
      finalWeightPerBag = (quantity / Number(newSupproduct.bags_count)).toFixed(2);
    }

    const updatedProducts = [...newSupproduct.sale_all_products];
    updatedProducts[newSupproduct.editIndex] = {
      product_name: productName, // Use the actual product name
      product_package_id: newSupproduct.product_package_id,
      product_unit_price: newSupproduct.product_unit_price,
      quantity: Number(newSupproduct.quantity),
      product_total_price:
        Number(newSupproduct.product_unit_price) *
        Number(newSupproduct.quantity),
      warehouse_id: newSupproduct.warehouse_id,
      bags_count: newSupproduct.bags_count && newSupproduct.bags_count !== "" ? Number(newSupproduct.bags_count) : null,
      weight_per_bag: finalWeightPerBag && finalWeightPerBag !== "" ? Number(finalWeightPerBag) : null,
    };

    // Calculate new totals
    const newTotalQuantity = updatedProducts.reduce(
      (total, product) => total + Number(product.quantity),
      0
    );

    const newTotalSaleAmount = updatedProducts.reduce(
      (total, product) => total + Number(product.product_total_price),
      0
    );

    // Reset search terms
    setSearchTermP("");
    setSearchTermW("");
    setSelectedProduct(null);
    setSelectedWarehouse(null);

    setNewSupproduct({
      ...newSupproduct,
      sale_all_products: updatedProducts,
      total_sale_amount: newTotalSaleAmount,
      total_quantity: newTotalQuantity,
      total_payable_amount: calculateTotalPayableAmount(
        newTotalSaleAmount,
        newSupproduct.additional_cost || 0,
        newSupproduct.transportion_cost || 0,
        newSupproduct.discount || 0
      ),
      editIndex: null,
      product_package_id: "",
      product_unit_price: "",
      quantity: "",
      product_total_price: "",
      bags_count: "",
      weight_per_bag: "",
      mon: "",
    });
  };

  const handleDeleteSaleProduct = (index) => {
    const updatedProducts = newSupproduct.sale_all_products.filter(
      (_, i) => i !== index
    );
    setNewSupproduct({
      ...newSupproduct,
      sale_all_products: updatedProducts,
      total_sale_amount: updatedProducts.reduce(
        (total, product) => total + product.product_total_price,
        0
      ),
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
    });
  };

  //--------------------------
  // Update the calculateTotalPayableAmount function
  const calculateTotalPayableAmount = (
    saleAmount,
    additionalCost,
    transportionCost,
    discount
  ) => {
    const total =
      Number(saleAmount) +
      Number(additionalCost) -
      Number(discount);
    return Math.max(0, total);
  };

  // Update the handleChangePro function
  const handleChangePro = (e) => {
    const { name, value } = e.target;
    // Note: MultiLangNumberInput already converts to English numbers before calling onChange

    setNewSupproduct((prev) => {
      const totalSaleAmount = Number(prev.total_sale_amount) || 0;
      const additionalCost =
        name === "additional_cost"
          ? Number(value)
          : Number(prev.additional_cost) || 0;
      const transportionCost =
        name === "transportion_cost"
          ? Number(value)
          : Number(prev.transportion_cost) || 0;
      const discount =
        name === "discount" ? Number(value) : Number(prev.discount) || 0;

      // Calculate new total payable amount using the formula
      const newTotalPayableAmount =
        totalSaleAmount + additionalCost - discount;

      // Auto-calculate weight per bag and mon based on quantity and bags
      if (name === "bags_count" || name === "quantity") {
        const bags = name === "bags_count" ? value : prev.bags_count;
        const quantity = name === "quantity" ? value : prev.quantity;

        let weightPerBag = "";
        let mon = "";
        if (bags && quantity && bags > 0 && quantity > 0) {
          weightPerBag = (parseFloat(quantity) / parseFloat(bags)).toFixed(2);
        }
        if (quantity && quantity > 0) {
          mon = (parseFloat(quantity) / 40).toFixed(2);
        }

        return {
          ...prev,
          [name]: value,
          weight_per_bag: weightPerBag,
          mon: mon,
          total_payable_amount: Math.max(0, newTotalPayableAmount),
        };
      }

      return {
        ...prev,
        [name]: value,
        total_payable_amount: Math.max(0, newTotalPayableAmount),
      };
    });
  };

  // Update the handleAddProduct function
  const handleAddProduct = () => {
    if (
      !newSupproduct.product_package_id ||
      !newSupproduct.product_unit_price ||
      !newSupproduct.bags_count ||
      !newSupproduct.quantity ||
      !newSupproduct.warehouse_id
    ) {
      alert(
        isBanglaMode
          ? "পণ্য যোগ করার আগে সব তথ্য পূরণ করুন। বস্তার সংখ্যা এবং পরিমাণ আবশ্যক।"
          : "Please fill in all product details before adding. Number of Bags and Quantity are required."
      );
      return;
    }

    const quantity = Number(newSupproduct.quantity);
    const product_unit_price = Number(newSupproduct.product_unit_price);

    if (quantity <= 0) {
      alert(
        isBanglaMode
          ? "পরিমাণ ০ এর চেয়ে বেশি হতে হবে। পরিমাণ সঠিকভাবে লিখুন।"
          : "Quantity must be greater than 0. Please enter a valid quantity."
      );
      return;
    }

    // Calculate weight_per_bag and mon if not already calculated
    let calculatedWeightPerBag = newSupproduct.weight_per_bag;
    let calculatedMon = newSupproduct.mon;
    
    // Ensure weight_per_bag is calculated if bags_count and quantity are provided
    if ((!calculatedWeightPerBag || calculatedWeightPerBag === "") && newSupproduct.bags_count && quantity > 0) {
      calculatedWeightPerBag = (
        quantity / Number(newSupproduct.bags_count)
      ).toFixed(2);
    }
    if ((!calculatedMon || calculatedMon === "") && quantity > 0) {
      calculatedMon = (quantity / 40).toFixed(2);
    }

    const productName =
      selectedProduct?.supply_product_name || "Unknown Product";
    const product = {
      product_name: productName,
      product_package_id: newSupproduct.product_package_id,
      product_unit_price: product_unit_price,
      quantity: quantity,
      product_total_price: product_unit_price * quantity,
      warehouse_id: newSupproduct.warehouse_id,
      bags_count: newSupproduct.bags_count && newSupproduct.bags_count !== "" ? Number(newSupproduct.bags_count) : null,
      weight_per_bag: calculatedWeightPerBag && calculatedWeightPerBag !== "" ? Number(calculatedWeightPerBag) : null,
      mon: calculatedMon && calculatedMon !== "" ? Number(calculatedMon) : null,
    };

    let updatedProducts;
    if (newSupproduct.editIndex !== null) {
      updatedProducts = [...newSupproduct.sale_all_products];
      updatedProducts[newSupproduct.editIndex] = product;
    } else {
      updatedProducts = [...newSupproduct.sale_all_products, product];
    }

    const newTotalSaleAmount = updatedProducts.reduce(
      (total, product) => total + product.product_total_price,
      0
    );

    // Reset search terms
    setSearchTermP("");
    setSearchTermW("");
    setSelectedProduct(null);
    setSelectedWarehouse(null);

    setNewSupproduct({
      ...newSupproduct,
      sale_all_products: updatedProducts,
      total_sale_amount: newTotalSaleAmount,
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
      total_payable_amount: calculateTotalPayableAmount(
        newTotalSaleAmount,
        newSupproduct.additional_cost || 0,
        newSupproduct.transportion_cost || 0,
        newSupproduct.discount || 0
      ),
      product_package_id: "",
      product_unit_price: "",
      product_unit_price: "",
      quantity: "",
      product_total_price: "",
      warehouse_id: newSupproduct.warehouse_id,
      editIndex: null,
      bags_count: "",
      weight_per_bag: "",
      mon: "",
    });
  };
  const handleViewSale = async (sale) => {
    // Redirect to the PDF view page with the sale ID
    window.open(`/module/supply/add_supply_product/${sale.id}`, "_blank");
  };

  const handleChalanSupply = async (supply) => {
    // Redirect to the Chalan page with the supply ID
    window.open(`/module/supply/chalan/${supply.id}`, "_blank");
  };

  const handleGatePassSupply = async (supply) => {
    // Redirect to the Gate Pass page with the supply ID
    window.open(`/module/supply/gate_pass/${supply.id}`, "_blank");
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
          {isBanglaMode
            ? "সরবরাহকারী পণ্য ব্যবস্থাপনা"
            : "Supply Product Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="text"
              name="supplier_name"
              placeholder={
                isBanglaMode
                  ? "সরবরাহকারীর নাম দ্বারা ফিল্টার করুন"
                  : "Filter by supplier name"
              }
              value={filters.supplier_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <div className="relative product-filter-dropdown flex-grow">
              <input
                type="text"
                name="product_name"
                placeholder={
                  isBanglaMode
                    ? "পণ্যের নাম দ্বারা ফিল্টার করুন"
                    : "Filter by product"
                }
                value={filters.product_name}
                onFocus={() => setShowDropdownFilterProduct(true)}
                onChange={handleFilterProductChange}
                className="border border-gray-300 rounded p-2 pr-8 w-full h-10"
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </span>
              {showDropdownFilterProduct && (
                <ul className="absolute w-full border p-2 max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded mt-1">
                  {[...new Set(
                    products
                      .map((product) => product?.supply_product_name)
                      .filter(
                        (name) =>
                          name &&
                          name
                            .toLowerCase()
                            .includes((filters.product_name || "").toLowerCase())
                      )
                  )].map((name) => (
                    <li
                      key={name}
                      onClick={() => handleSelectFilterProduct(name)}
                      className="p-2 hover:bg-gray-100 cursor-pointer"
                    >
                      {name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          {canAdd && (
          <button
            onClick={handleAddSale}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "পণ্য যোগ করুন" : "Add Product"}
          </button>
          )}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200 text-center">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "চালান তারিখ" : "Chalan Date"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                  </th>
                  <th className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">
                    {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                  </th>
                  <th className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">
                    {isBanglaMode ? "মোট বস্তা" : "Total Bags"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মোট মূল্য" : "Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মন্তব্য" : "Remarks"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "অ্যাকশন" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedFilteredSales.map((sale, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {sale?.chalan_date || sale?.sale_date
                        ? formatDate(sale?.chalan_date || sale?.sale_date, isBanglaMode)
                        : "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {getSupplierOrganizationName(sale) || "N/A"}
                    </td>
                    <td
                      className="py-2 px-4 align-middle text-center"
                      title={JSON.parse(sale?.sale_products_all || "[]")
                        .map((p) => p.product_name || "N/A")
                        .join("\n")}
                    >
                      {JSON.parse(sale?.sale_products_all || "[]").map(
                        (p, i) => (
                          <div key={i} className="h-6 flex items-center whitespace-nowrap">
                            {truncateProductName(p.product_name, 15)}
                          </div>
                        )
                      )}
                    </td>
                    <td className="py-2 px-4 align-middle text-center">
                      {JSON.parse(sale?.sale_products_all || "[]").map(
                        (p, i) => (
                          <div key={i} className="h-6 flex items-center">
                            {p.bags_count !== null && p.bags_count !== undefined && p.bags_count !== ""
                              ? (isBanglaMode
                                  ? convertToBengaliNumbers(p.bags_count)
                                  : p.bags_count)
                              : "N/A"}
                          </div>
                        )
                      )}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode
                        ? convertToBengaliNumbers(
                            Number(sale?.total_payable_amount || 0).toLocaleString()
                          )
                        : Number(sale?.total_payable_amount || 0).toLocaleString()}
                    </td>
                    <td className="py-2 px-4 text-center" title={sale?.remarks || ""}>
                      {sale?.remarks && sale.remarks.length > 20
                        ? sale.remarks.slice(0, 20) + ".."
                        : sale?.remarks || ""}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {sale?.created_by_name || "N/A"}
                    </td>
                    {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditSupproduct(sale)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট করুন" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteSale(sale.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "মুছুন" : "Delete"}
                      </button>
                      <button
                        onClick={() => handleViewSale(sale)}
                        className="bg-lime-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "দেখুন" : "View"}
                      </button>
                    </td> */}

                    <td className="py-2 px-4 space-x-1 text-right">
                      <div className="flex justify-center space-x-1">
                        {canEdit && (
                        <button
                          onClick={() => handleEditSupproduct(sale)}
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
                          onClick={() => handleDeleteSale(sale.id)}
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
                        <button
                          onClick={() => handleChalanSupply(sale)}
                          title="Chalan"
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                            <path
                              fillRule="evenodd"
                              d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleGatePassSupply(sale)}
                          title="Gate Pass"
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v3.586L7.707 9.293a1 1 0 00-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 10.586V7z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleViewSale(sale)}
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
              </tbody>
            </table>
                        <div className="mt-4 mb-2 flex justify-between items-center">
              <button
                onClick={() => handlePageChange(adjustedCurrentPage - 1)}
                disabled={adjustedCurrentPage === 1}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পেছনে" : "Previous"}
              </button>
              <div className="flex items-center gap-2">
                {Array.from({ length: calculatedTotalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === calculatedTotalPages || Math.abs(p - adjustedCurrentPage) <= 2)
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
                          adjustedCurrentPage === item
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
                onClick={() => handlePageChange(adjustedCurrentPage + 1)}
                disabled={adjustedCurrentPage === calculatedTotalPages}
                className="bg-gray-300 text-black px-4 py-2 rounded disabled:opacity-40 hover:bg-gray-400 transition-colors"
              >
                {isBanglaMode ? "পরবর্তী" : "Next"}
              </button>
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="bg-white w-full h-full overflow-y-auto md:h-full md:w-full md:max-w-full md:rounded-none shadow-lg flex flex-col">
            <div className="p-6 flex-1 overflow-auto relative">
              {" "}
              {/* Added relative here */}
              {/* Close button moved to top-right */}
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute top-4 right-4 bg-red-500 text-white px-4 py-2 rounded" // Added positioning classes
              >
                x
              </button>
              <h2 className="text-2xl font-bold mb-6 text-center">
                {isBanglaMode
                  ? isAdding
                    ? "পণ্য যোগ করুন"
                    : "পণ্য সম্পাদনা করুন"
                  : isAdding
                  ? "Add Products"
                  : "Edit Products"}
              </h2>
              <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left Side */}
                <div className="flex flex-col gap-2 h-full bg-gray-50 p-4 rounded">
                  {[
                    {
                      label: isBanglaMode ? "চালান তারিখ" : "Chalan Date",
                      name: "chalan_date",
                      type: "datetime-local",
                      placeholder: "",
                      value: newSupproduct.chalan_date,
                      inputClass: "whitespace-nowrap",
                    },
                    {
                      label: isBanglaMode ? "চালান নম্বর" : "Chalan No",
                      name: "chalan_no",
                      placeholder: isBanglaMode
                        ? "চালান নম্বর লিখুন"
                        : "Enter Chalan No",
                      value: newSupproduct.chalan_no,
                    },
                    {
                      label: isBanglaMode ? "পার্টি নম্বর" : "Party No",
                      name: "party_no",
                      placeholder: isBanglaMode
                        ? "পার্টি নম্বর লিখুন"
                        : "Enter Party No",
                      value: newSupproduct.party_no,
                    },
                    {
                      label: isBanglaMode ? "সিরিয়াল নম্বর" : "Serial No",
                      name: "serial_no",
                      placeholder: isBanglaMode
                        ? "সিরিয়াল নম্বর লিখুন"
                        : "Enter Serial No",
                      value: newSupproduct.serial_no,
                    },
                  ].map((field, idx) => (
                    <div className="flex items-center gap-2" key={idx}>
                      <label className="w-1/4 text-sm text-gray-700">
                        {field.label}
                      </label>
                      <input
                        type={field.type || "text"}
                        name={field.name}
                        value={field.value}
                        onChange={handleChangePro}
                        placeholder={field.placeholder}
                        className={`border rounded h-8 px-2 w-full text-sm ${field.inputClass || ""}`}
                      />
                    </div>
                  ))}

                  {/* Supplier */}
                  <div className="relative customer-dropdown flex items-center gap-2">
                    <label className="w-1/4 text-sm text-gray-700">
                      {isBanglaMode ? "সরবরাহকারী" : "Supplier"}
                    </label>
                    <div className="w-full relative">
                      <input
                        type="text"
                        name="supplier_search"
                        value={searchTerm}
                        onChange={handleSearchChange}
                        onFocus={() => setShowDropdownCus(true)}
                        placeholder={
                          isBanglaMode
                            ? "সরবরাহকারী অনুসন্ধান করুন..."
                            : "Search Supplier..."
                        }
                        className="border rounded h-8 px-2 w-full text-sm"
                      />
                      {showDropdownCus && (
                        <ul className="absolute w-full border p-2 max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded">
                          {customers.map((customer) => (
                            <li
                              key={customer.id}
                              onClick={() => handleSelectCustomer(customer)}
                              className="p-2 hover:bg-gray-100 cursor-pointer"
                            >
                              {customer.supplier_organization_name || customer.organization_name || "N/A"}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Truck */}
                  <div className="relative truck-dropdown flex items-center gap-2">
                    <label className="w-1/4 text-sm text-gray-700">
                      {isBanglaMode ? "ট্রাক নম্বর" : "Truck Number"}
                    </label>
                    <div className="w-full relative">
                      <input
                        type="text"
                        name="truck_search"
                        value={searchTermT}
                        onChange={handleSearchChangeT}
                        onFocus={() => setShowDropdownTruck(true)}
                        placeholder={
                          isBanglaMode
                            ? "ট্রাক নম্বর অনুসন্ধান করুন..."
                            : "Search trucks..."
                        }
                        className="border rounded h-8 px-2 w-full text-sm"
                      />
                      {showDropdownTruck && trucks.filter(truck => truck.truck_number?.toLowerCase().includes(searchTermT.toLowerCase())).length > 0 && (
                        <ul className="absolute w-full border p-2 max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded">
                          {trucks.filter(truck => truck.truck_number?.toLowerCase().includes(searchTermT.toLowerCase())).map((truck) => (
                            <li
                              key={truck.id}
                              onClick={() => handleSelectTruck(truck)}
                              className="p-2 hover:bg-gray-100 cursor-pointer"
                            >
                              {truck.truck_number}
                              {truck.truck_type && ` - ${truck.truck_type}`}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Remarks */}
                  <div className="flex flex-col gap-1">
                    <label className="w-1/4 text-sm text-gray-700">
                      {isBanglaMode ? "মন্তব্য" : "Remarks"}
                    </label>
                    <textarea
                      name="remarks"
                      value={newSupproduct.remarks}
                      onChange={(e) =>
                        setNewSupproduct((prev) => ({
                          ...prev,
                          remarks: e.target.value,
                        }))
                      }
                      placeholder={isBanglaMode ? "মন্তব্য লিখুন..." : "Enter remarks..."}
                      rows={3}
                      className="border rounded px-2 py-1 text-sm w-full resize-none"
                    />
                  </div>
                </div>

                {/* Right Side */}
                <div className="flex flex-col gap-2 h-full bg-gray-50 p-4 rounded">
                  {/* Product */}
                  <div className="relative product-dropdown flex items-center gap-2">
                    <label className="w-1/4 text-sm text-gray-700">
                      {isBanglaMode ? "পণ্য" : "Product"}
                    </label>
                    <div className="w-full relative">
                      <input
                        type="text"
                        name="product_search"
                        value={searchTermP}
                        onChange={handleSearchChangeP}
                        onFocus={() => setShowDropdownPro(true)}
                        placeholder={
                          isBanglaMode
                            ? "পণ্য অনুসন্ধান করুন..."
                            : "Search Product..."
                        }
                        className="border rounded h-8 px-2 w-full text-sm"
                      />
                      {showDropdownPro && (
                        <ul className="absolute w-full border p-2 max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded">
                          {products.map((product) => (
                            <li
                              key={product.id}
                              onClick={() => handleSelectProduct(product)}
                              className="p-2 hover:bg-gray-100 cursor-pointer"
                            >
                              {product.supply_product_name}
                              {product.product_category &&
                                ` - ${product.product_category}`}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Sale Rate */}
                  <div className="flex items-center gap-2">
                    <label className="w-1/4 text-sm text-gray-700">
                      {isBanglaMode ? "ক্রয় মূল্য (কেজি)" : "Buy Rate (Kg)"}
                    </label>
                    <MultiLangNumberInput
                      name="product_unit_price"
                      value={newSupproduct.product_unit_price}
                      onChange={handleChangePro}
                      placeholder={
                        isBanglaMode ? "ক্রয় হার (কেজি)" : "Buy Rate (Kg)"
                      }
                      parentClassName="w-full"
                      className="border rounded h-8 px-2 w-full text-sm"
                      allowDecimals={true}
                      allowNegative={false}
                      enabledLanguages={["bn", "en"]}
                      preferredLanguages={isBanglaMode ? ["bn"] : ["en"]}
                    />
                  </div>

                  {/* Bags Count */}
                  <div className="flex items-center gap-2">
                    <label className="w-1/4 text-sm text-gray-700">
                      {isBanglaMode ? "বস্তার সংখ্যা" : "Number of Bags"}
                      <span className="text-red-500 ml-1">*</span>
                    </label>
                    <MultiLangNumberInput
                      name="bags_count"
                      value={newSupproduct.bags_count}
                      onChange={handleChangePro}
                      placeholder={
                        isBanglaMode ? "বস্তার সংখ্যা" : "Number of Bags"
                      }
                      parentClassName="w-full"
                      className="border rounded h-8 px-2 w-full text-sm"
                      required
                      min={1}
                      allowDecimals={false}
                      allowNegative={false}
                      enabledLanguages={["bn", "en"]}
                      preferredLanguages={isBanglaMode ? ["bn"] : ["en"]}
                    />
                  </div>

                  {/* Quantity */}
                  <div className="flex items-center gap-2">
                    <label className="w-1/4 text-sm text-gray-700">
                      {isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (kg)"}
                      <span className="text-red-500 ml-1">*</span>
                    </label>
                    <div className="w-full">
                      <MultiLangNumberInput
                        name="quantity"
                        value={newSupproduct.quantity}
                        onChange={handleChangePro}
                        placeholder={
                          isBanglaMode ? "পরিমাণ লিখুন" : "Enter quantity"
                        }
                        parentClassName="w-full"
                        className="border rounded h-8 px-2 w-full text-sm"
                        required
                        min={0.01}
                        allowDecimals={true}
                        allowNegative={false}
                        enabledLanguages={["bn", "en"]}
                        preferredLanguages={isBanglaMode ? ["bn"] : ["en"]}
                      />
                      {newSupproduct.bags_count &&
                        newSupproduct.weight_per_bag && (
                          <div className="text-xs text-blue-600 mt-1">
                            {isBanglaMode ? "হিসাব: " : "Calculation: "}
                            {newSupproduct.bags_count} ×{" "}
                            {newSupproduct.weight_per_bag} ={" "}
                            {newSupproduct.quantity}{" "}
                            {isBanglaMode ? "কেজি" : "KG"}
                          </div>
                        )}
                      {(!newSupproduct.bags_count ||
                        !newSupproduct.weight_per_bag) && (
                        <div className="text-xs text-gray-500 mt-1">
                          {isBanglaMode
                            ? "বস্তার সংখ্যা এবং ওজন দিন পরিমাণ হিসাব করতে"
                            : "Enter Number of Bags and Weight per Bag to calculate quantity"}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Weight per Bag and Mon */}
                  <div className="flex items-start gap-4 mb-3">
                    {/* Weight per Bag */}
                    <div className="flex items-center gap-2 w-1/2">
                      <label className="w-2/5 text-sm text-gray-700">
                        {isBanglaMode
                          ? "প্রতি বস্তার ওজন (কেজি)"
                          : "Weight per Bag (KG)"}
                        <span className="text-blue-500 ml-1 text-xs">
                          (Auto)
                        </span>
                      </label>
                      <div className="w-3/5">
                        <MultiLangNumberInput
                          name="weight_per_bag"
                          value={newSupproduct.weight_per_bag}
                          placeholder={
                            isBanglaMode
                              ? "স্বয়ংক্রিয় হিসাব"
                              : "Auto calculated"
                          }
                          parentClassName="w-full"
                          className="border rounded h-8 px-2 w-full text-sm bg-gray-100 cursor-not-allowed"
                          readOnly
                          disabled
                          title={
                            isBanglaMode
                              ? "স্বয়ংক্রিয় হিসাব: পরিমাণ ÷ বস্তার সংখ্যা"
                              : "Auto calculated: Quantity ÷ Number of Bags"
                          }
                          allowDecimals={true}
                          allowNegative={false}
                          enabledLanguages={["bn", "en"]}
                          preferredLanguages={isBanglaMode ? ["bn"] : ["en"]}
                        />
                        {newSupproduct.bags_count && newSupproduct.quantity && (
                          <div className="text-xs text-blue-600 mt-1">
                            {isBanglaMode ? "হিসাব: " : "Calc: "}
                            {newSupproduct.quantity} ÷{" "}
                            {newSupproduct.bags_count} ={" "}
                            {newSupproduct.weight_per_bag}{" "}
                            {isBanglaMode ? "কেজি" : "KG"}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Mon */}
                    <div className="flex items-center gap-2 w-1/2 justify-end">
                      <label className="text-sm text-gray-700 whitespace-nowrap">
                        {isBanglaMode ? "মন" : "Mon"}
                        <span className="text-blue-500 ml-1 text-xs">
                          (Auto)
                        </span>
                      </label>
                      <div className="flex-1">
                        <MultiLangNumberInput
                          name="mon"
                          value={
                            newSupproduct.quantity
                              ? (Number(newSupproduct.quantity) / 40).toFixed(2)
                              : ""
                          }
                          placeholder={
                            isBanglaMode
                              ? "স্বয়ংক্রিয় হিসাব"
                              : "Auto calculated"
                          }
                          parentClassName="w-full"
                          className="border rounded h-8 px-2 w-full text-sm bg-gray-100 cursor-not-allowed"
                          readOnly
                          disabled
                          title={
                            isBanglaMode
                              ? "স্বয়ংক্রিয় হিসাব: পরিমাণ ÷ ৪০"
                              : "Auto calculated: Quantity ÷ 40"
                          }
                          allowDecimals={true}
                          allowNegative={false}
                          enabledLanguages={["bn", "en"]}
                          preferredLanguages={isBanglaMode ? ["bn"] : ["en"]}
                        />
                        {newSupproduct.quantity && (
                          <div className="text-xs text-blue-600 mt-1">
                            {isBanglaMode ? "হিসাব: " : "Calc: "}
                            {newSupproduct.quantity} ÷ 40 ={" "}
                            {(Number(newSupproduct.quantity) / 40).toFixed(2)}{" "}
                            {isBanglaMode ? "মন" : "Mon"}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Warehouse */}
                  <div className="relative warehouse-dropdown flex items-center gap-2">
                    <label className="w-1/4 text-sm text-gray-700">
                      {isBanglaMode ? "গুদাম" : "Warehouse"}
                      <span className="text-red-500 ml-1">*</span>
                    </label>
                    <div className="w-full relative">
                      <input
                        type="text"
                        name="warehouse_search"
                        value={searchTermW}
                        onChange={handleSearchChangeW}
                        onFocus={() => setShowDropdownWarehouse(true)}
                        placeholder={
                          isBanglaMode
                            ? "গুদাম অনুসন্ধান করুন..."
                            : "Search Warehouse..."
                        }
                        className="border rounded h-8 px-2 w-full text-sm"
                      />
                      {showDropdownWarehouse && (
                        <ul className="absolute w-full border p-2 max-h-40 overflow-y-auto bg-white shadow-lg z-10 rounded">
                          {warehouses.map((warehouse) => (
                            <li
                              key={warehouse.id}
                              onClick={() => handleSelectWarehouse(warehouse)}
                              className="p-2 hover:bg-gray-100 cursor-pointer"
                            >
                              {warehouse.warehouse_name}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={
                        newSupproduct.editIndex !== null
                          ? handleUpdateProduct
                          : handleAddProduct
                      }
                      className={`h-9 w-full rounded text-sm text-white ${
                        newSupproduct.editIndex !== null
                          ? "bg-green-500"
                          : "bg-blue-500"
                      }`}
                    >
                      {newSupproduct.editIndex !== null
                        ? isBanglaMode
                          ? "পণ্য আপডেট করুন"
                          : "Update Product"
                        : isBanglaMode
                        ? "পণ্য যোগ করুন"
                        : "Add Product"}
                    </button>
                  </div>
                </div>
              </form>
              <h3 className="text-lg font-semibold mt-2">
                {isBanglaMode ? "নির্বাচিত পণ্য" : "Selected Products"}
              </h3>
              <div className="overflow-x-auto">
                <table className="border w-full mt-2 text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="border p-1 text-left">
                        {isBanglaMode ? "চালান তারিখ" : "Chalan Date"}
                      </th>
                      <th className="border p-1 text-center">
                        {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                      </th>
                      <th className="border p-1 text-center">
                        {isBanglaMode ? "বস্তা" : "Bags"}
                      </th>
                      <th className="border p-1 text-center">
                        {isBanglaMode ? "প্রতি বস্তা (কেজি)" : "Per Bag (KG)"}
                      </th>
                      <th className="border p-1 text-center">
                        {isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (KG)"}
                      </th>
                      <th className="border p-1 text-center">
                        {isBanglaMode ? "হার" : "Rate"}
                      </th>
                      <th className="border p-1 text-center">
                        {isBanglaMode ? "মোট মূল্য" : "Total Price"}
                      </th>
                      <th className="border p-1 text-right">
                        {isBanglaMode ? "অ্যাকশন" : "Actions"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {newSupproduct.sale_all_products.map((product, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="border p-1 text-left">
                          {newSupproduct.chalan_date ||
                            (isBanglaMode ? "অনুপলব্ধ" : "N/A")}
                        </td>
                        <td className="border p-1 text-center">{product.product_name}</td>
                        <td className="border p-1 text-center">
                          {product.bags_count ||
                            (isBanglaMode ? "অনুপলব্ধ" : "N/A")}
                        </td>
                        <td className="border p-1 text-center">
                          {product.weight_per_bag ||
                            (isBanglaMode ? "অনুপলব্ধ" : "N/A")}
                        </td>
                        <td className="border p-1 text-center">
                          {product.quantity}
                          {/* {product.bags_count && product.weight_per_bag && (
                            <div className="text-xs text-gray-500">
                              ({product.bags_count} × {product.weight_per_bag})
                            </div>
                          )} */}
                        </td>
                        <td className="border p-1 text-center">
                          {product.product_unit_price}
                        </td>
                        <td className="border p-1 text-center">
                          {product.product_total_price}
                        </td>
                        <td className="border p-1 text-center">
                          <div className="flex justify-center space-x-1">
                            <button
                              onClick={() => handleEditSaleProduct(index)}
                              title={isBanglaMode ? "সম্পাদনা" : "Edit"}
                              className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDeleteSaleProduct(index)}
                              title={isBanglaMode ? "মুছে ফেলুন" : "Delete"}
                              className="p-1 text-red-600 rounded hover:bg-red-100"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {/* Additional Cost */}
                    <tr>
                      <td className="border p-1"></td>
                      <td className="border p-1"></td>
                      <td className="border p-1"></td>
                      <td className="border p-1"></td>
                      <td className="border p-1"></td>
                      <td className="border p-1 font-medium text-right">
                        {isBanglaMode ? "অতিরিক্ত খরচ:" : "Additional Cost:"}
                      </td>
                      <td className="border p-1">
                        <MultiLangNumberInput
                          name="additional_cost"
                          value={newSupproduct.additional_cost}
                          onChange={handleChangePro}
                          parentClassName="w-full"
                          className="border p-1 w-full h-8 text-sm rounded text-center"
                          placeholder={
                            isBanglaMode
                              ? "অতিরিক্ত খরচ লিখুন"
                              : "Enter Additional Cost"
                          }
                          allowDecimals={false}
                          allowNegative={false}
                          enabledLanguages={["bn", "en"]}
                          preferredLanguages={isBanglaMode ? ["bn"] : ["en"]}
                        />
                      </td>
                      <td className="border p-1"></td>
                    </tr>

                    {/* Discount */}
                    <tr>
                      <td className="border p-1"></td>
                      <td className="border p-1"></td>
                      <td className="border p-1"></td>
                      <td className="border p-1"></td>
                      <td className="border p-1"></td>
                      <td className="border p-1 font-medium text-right">
                        {isBanglaMode ? "ছাড়:" : "Discount:"}
                      </td>
                      <td className="border p-1">
                        <MultiLangNumberInput
                          name="discount"
                          value={newSupproduct.discount}
                          onChange={handleChangePro}
                          className="border p-1 w-full h-8 text-sm rounded text-center"
                          placeholder={
                            isBanglaMode ? "ছাড় লিখুন" : "Enter Discount"
                          }
                          allowDecimals={false}
                          allowNegative={false}
                          enabledLanguages={["bn", "en"]}
                          preferredLanguages={isBanglaMode ? ["bn"] : ["en"]}
                        />
                      </td>
                      <td className="border p-1"></td>
                    </tr>

                    {/* Total Payable Amount */}
                    <tr className="bg-blue-50">
                      <td className="border p-1 text-left"></td>
                      <td className="border p-1 text-center"></td>
                      <td className="border p-1 text-center"></td>
                      <td className="border p-1 text-center"></td>
                      <td className="border p-1 text-center"></td>
                      <td className="border p-1 font-bold text-right">
                        {isBanglaMode
                          ? "মোট পরিশোধযোগ্য পরিমাণ:"
                          : "Total Payable Amount:"}
                      </td>
                      <td className="border p-1 bg-blue-200 font-bold text-lg text-center">
                        {newSupproduct.total_payable_amount !== "" && newSupproduct.total_payable_amount != null
                          ? Number(newSupproduct.total_payable_amount).toFixed(2)
                          : "0.00"}
                      </td>
                      <td className="border p-1 text-right"></td>
                    </tr>

                    {/* Transportation Cost */}
                    <tr className="bg-blue-50">
                      <td className="border p-1 text-left"></td>
                      <td className="border p-1 text-center"></td>
                      <td className="border p-1 text-center"></td>
                      <td className="border p-1 text-center"></td>
                      <td className="border p-1 text-center"></td>
                      <td className="border p-1 text-right">
                        {isBanglaMode
                          ? "পরিবহন খরচ:"
                          : "Transportation Cost:"}
                      </td>
                      <td className="border p-1 text-center">
                        <input
                          type="number"
                          value={newSupproduct.transportation_cost_display || ""}
                          onChange={(e) =>
                            setNewSupproduct({
                              ...newSupproduct,
                              transportation_cost_display: e.target.value,
                            })
                          }
                          className="w-full p-1 border rounded text-center"
                          placeholder={isBanglaMode ? "পরিবহন খরচ" : "Transportation Cost"}
                        />
                      </td>
                      <td className="border p-1 text-right"></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {/* Dynamic Price Calculation */}
              {newSupproduct.sale_all_products.length > 0 &&
                (() => {
                  const totalQuantity = newSupproduct.sale_all_products.reduce(
                    (sum, product) => sum + (parseFloat(product.quantity) || 0),
                    0
                  );
                  const productsTotal = newSupproduct.sale_all_products.reduce(
                    (sum, product) =>
                      sum + (parseFloat(product.product_total_price) || 0),
                    0
                  );
                  const additionalCost =
                    parseFloat(newSupproduct.additional_cost) || 0;
                  const transportCost =
                    parseFloat(newSupproduct.transportion_cost) || 0;
                  const discount = parseFloat(newSupproduct.discount) || 0;
                  const totalPayableAmount =
                    productsTotal + additionalCost + transportCost - discount;

                  const pricePerKg =
                    totalQuantity > 0
                      ? (totalPayableAmount / totalQuantity).toFixed(2)
                      : 0;
                  const pricePerMon = (pricePerKg * 40).toFixed(2);

                  return (
                    totalQuantity > 0 && (
                      <div className="mt-4 p-3 bg-green-50 border-l-4 border-green-400 rounded">
                        <div className="text-sm text-green-700">
                          <strong>
                            {isBanglaMode
                              ? "প্রতি কেজি মূল্য:"
                              : "Price per KG:"}
                          </strong>{" "}
                          {pricePerKg} টাকা |{" "}
                          <strong>
                            {isBanglaMode
                              ? "প্রতি মন মূল্য:"
                              : "Price per Mon:"}
                          </strong>{" "}
                          {pricePerMon} টাকা
                        </div>
                      </div>
                    )
                  );
                })()}
            </div>

            {/* Buttons */}
            <div className="flex justify-end p-6 space-x-4 border-t bg-gray-50">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSale}
                className="bg-green-500 text-white px-4 py-2 rounded"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default SupplierProduct;
