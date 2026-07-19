"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import {formatDatePlus6} from "../../helper/date_formate";
import MultiLangNumberInput from "../../_components/MultiLangNumberInput";
import { useModulePermissions } from "../../_components/PermissionsContext";

const Sale = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("sale", "chalan");
  const [userId, setUserId] = useState(null);

  // Function to convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (text) => {
    if (!text) return text;
    const bengaliNumbers = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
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
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parsedDate);
  };

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const seveUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(seveUserId);
  }, []);

  const [sales, setSales] = useState([]);
  const [filters, setFilters] = useState({
    ownerNameName: "",
    sale_date: "",
    customer_organization_name: "",
    sale_from: "",
    start_date: "",
    end_date: "",
  });
  const [newSale, setNewSale] = useState({
    party_no: "",
    serial_no: "",
    chalan: "",
    truck_id: "",
    truck_number: "",
    sale_type: "",
    customer_id: "",
    customer: "",
    sale_from: "",
    sales_by: "",
    sale_date: "",
    total_quantity: 0,
    total_sale_amount: 0,
    overall_discount: 0,
    other_cost: 0,
    transport_cost: 0, // Added transport_cost field
    sale_all_products: [],
    product_package_id: "",
    product_package: "",
    quantity: "",
    product_unit_price: "",
    product_unit_additional_price: "",
    product_bag_quantity: "",
    product_weight: 0, // Added product weight field (display only)
    product_total_price: 0,
    totalAmount: 0,
    payment_amount: 0,
    editIndex: null,
  });
  // States for sidebar collapse and dark mode sale_date
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [editSaleId, setEditSaleId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("sale_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("sale_page");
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
  const [searchTermT, setSearchTermT] = useState(""); // New state for truck search
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [trucks, setTrucks] = useState([]); // New state for trucks
  const [showDropdownCus, setShowDropdownCus] = useState(false);
  const [showDropdownPro, setShowDropdownPro] = useState(false);
  const [showDropdownTruck, setShowDropdownTruck] = useState(false); // New state for truck dropdown
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerBalance, setCustomerBalance] = useState(null);
  const [productBalance, setProductBalance] = useState(null);
  const [warehouseOptions, setWarehouseOptions] = useState([]);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState("");
  const dropdownRef = useRef(null); // Ref for dropdown container

  {
    /* */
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

  if (productBalance) {
  }

  useEffect(() => {
    if (token && currentPage) {
      fetchSales(token, currentPage);
    }
  }, [
    token,
    currentPage,
    filters.ownerNameName,
    filters.customer_organization_name,
    filters.start_date,
    filters.end_date,
  ]);

  if (selectedProduct && selectedCustomer && showDropdown) {
  }

  const fetchSales = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/sale", {
        params: {
          page: currentPage,
          owner_name: filters.ownerNameName,
          organization_name: filters.customer_organization_name,
          start_date: filters.start_date,
          end_date: filters.end_date,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.sales)) {
        setSales(response.data.sales); // Corrected setCustomers
        setTotalPages(Math.ceil(response.data.sales[0]?.total / 10)); // Use response.data.total
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching customers:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch customers");
    } finally {
      setLoading(false);
    }
  };

  // Fetch trucks data
  const fetchTrucks = async (searchTerm = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/administration/transport", {
          params: { name: searchTerm },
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
    // Clear truck_id — user is typing manually, not selecting from dropdown
    setNewSale((prevState) => ({
      ...prevState,
      truck_id: "",
      truck_number: "",
    }));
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

  const handleAddSale = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const currentDateTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
    setNewSale({
      party_no: "",
      serial_no: "",
      chalan: "",
      truck_id: "",
      truck_number: "",
      sale_type: "",
      customer_id: "",
      customer: "",
      sale_from: "",
      sales_by: "",
      sale_date: currentDateTime,
      total_quantity: 0,
      total_sale_amount: 0,
      other_cost: 0,
      transport_cost: 0, // Added transport_cost
      overall_discount: 0,
      sale_all_products: [],
      product_package_id: "",
      product_package: "",
      quantity: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      product_weight: 0, // Reset product weight (display only)
      product_total_price: 0,
      totalAmount: 0,
      payment_amount: 0,
      remarks: "",
      editIndex: null,
    });
    // Reset dropdown values
    setFeedbackMessage("");
    setSearchTerm("");
    setSearchTermT("");
    setSearchTermP("");
    setCustomerBalance(null);
    setWarehouseOptions([]);
    setSelectedWarehouseId("");
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleDeleteSale = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    const formData = new FormData();
    formData.append("updated_by", userId);
    try {
      await axios.delete(`/api/auth/sale?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        data: formData,
      });

      // Refetch products to ensure latest data
      await fetchSales(token, currentPage);
      setFeedbackMessage("Customer deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete customer: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setCurrentPage(1);
  };

  // const filteredSales = sales.filter((customer) => {
  //   const {
  //     ownerNameName,
  //     customer_organization_name,
  //     customer_type,
  //     credit_limit,
  //     start_date,
  //     end_date

  //   } = filters;
  //   return (
  //     (!ownerNameName ||
  //       customer.ownerNameName
  //         .toLowerCase()
  //         .includes(ownerNameName.toLowerCase())) &&
  //     (!customer_organization_name ||
  //       customer.customer_organization_name === customer_organization_name) &&
  //     (!customer_type ||
  //       customer.customer_type?.toString().includes(customer_type)) &&
  //     (!credit_limit ||
  //       customer.credit_limit?.toString().includes(credit_limit))
  //   );
  // });
  const filteredSales = sales.filter((customer) => {
    const {
      ownerNameName,
      customer_organization_name,
      customer_type,
      credit_limit,
      start_date,
      end_date,
    } = filters;

    const saleDate = new Date(customer.sale_date);
    const startDate = start_date ? new Date(start_date) : null;
    const endDate = end_date ? new Date(end_date) : null;

    let isDateValid = true;

    if (startDate && !endDate) {
      isDateValid = saleDate >= startDate;
    } else if (!startDate && endDate) {
      isDateValid = saleDate <= endDate;
    } else if (startDate && endDate) {
      isDateValid = saleDate >= startDate && saleDate <= endDate;
    }

    return (
      (!ownerNameName ||
        customer.owner_name
          ?.toLowerCase()
          .includes(ownerNameName.toLowerCase())) &&
      (!customer_organization_name ||
        customer.customer_organization_name
          ?.toLowerCase()
          .includes(customer_organization_name.toLowerCase())) &&
      (!customer_type ||
        customer.customer_type?.toString().includes(customer_type)) &&
      (!credit_limit ||
        customer.credit_limit?.toString().includes(credit_limit)) &&
      isDateValid
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("sale_page", page);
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
  const fetchCustomers = async (orgOrName = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/customer", {
          params: { orgOrName }, // Filter by search term if provided
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.customers)) {
          setCustomers(response.data.customers);
        }
      } catch (error) {
        console.error("Error fetching customers:", error.message);
      }
    }
  };
  //---------------------------------------------------- for add product
  const fetchProducts = async (searchTerm = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/product/products", {
          params: { name: searchTerm },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.products)) {
          setProducts(response.data.products);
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

  // Updated product search handler
  const handleSearchChangeP = (e) => {
    const value = e.target.value;
    setSearchTermP(value);
    setShowDropdownPro(true);
    fetchProducts(value);
  };

  // Updated product selection handler
  const handleSelectProduct = (product) => {
        
    setSearchTermP(product.product_name);
    
    // Try multiple possible weight field names including quantity_in_package
    const productWeight = product.weight || 
                         product.package_weight || 
                         product.product_weight || 
                         product.package_wise_weight || 
                         product.quantity_in_package || // Use quantity_in_package as weight
                         0;
    
    setNewSale((prevState) => ({
      ...prevState,
      product_package_id: product.product_id,
      product_package: product.product_name,
      product_unit_price: product.unit_price || 0,
      product_unit_additional_price: product.package_wise_unit_price || "",
      product_weight: productWeight, // Set weight for display only
    }));
    setSelectedProduct(product);
    setShowDropdownPro(false);

    // Set the product balance from the product data
    setProductBalance(product.balance || 0); // Adjust 'balance' to the correct property name

    // Fetch warehouse stock for the selected product
    setSelectedWarehouseId("");
    fetchWarehouseStockForProduct(product.product_id);
  };

  const fetchWarehouseStockForProduct = async (productId) => {
    if (!token || !productId) return;
    try {
      const response = await axios.get("/api/auth/product/products", {
        params: { action: "warehouses_with_stock", product_id: productId },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.warehouses)) {
        const mapped = response.data.warehouses.map((w) => ({
          warehouse_id: w.id,
          warehouse_name: w.warehouse_name,
          available_qty: Number(w.available_bags) || 0,
        }));
        setWarehouseOptions(mapped);
      } else {
        setWarehouseOptions([]);
      }
    } catch (error) {
      console.error("Error fetching warehouse stock:", error);
      setWarehouseOptions([]);
    }
  };

  // Update these state management functions
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    setShowDropdownCus(true);
    fetchCustomers(value);
  };

  const handleSelectCustomer = (customer) => {
    const organizationName =
      customer.customer_organization_name || customer.organization_name || "";

    setSearchTerm(organizationName);
    setNewSale((prevState) => ({
      ...prevState,
      customer_id: customer.id,
      customer: organizationName,
    }));
    setSelectedCustomer(customer);
    setShowDropdownCus(false);

    // Set balance from customer table's raw remaining_balance column
    setCustomerBalance(customer.db_remaining_balance ?? null);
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
      fetchCustomers();
    }
  }, [showDropdownCus]);

  const handleEditSaleProduct = async (index) => {
  setFeedbackMessage("");
  const productToEdit = newSale.sale_all_products[index];

  // If product_package is missing or shows as "Unknown Product", fetch it
  if (
    !productToEdit.product_package ||
    productToEdit.product_package === "Unknown Product"
  ) {
    try {
      // FIX: Use the correct endpoint that matches your fetchProducts function
      const response = await axios.get(
        `/api/auth/product/products?id=${productToEdit.product_package_id}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data && response.data.products) {
        let productDetails;
        if (Array.isArray(response.data.products)) {
          productDetails = response.data.products.find(
            (p) => p.product_id === parseInt(productToEdit.product_package_id) // Use product_id instead of id
          );
          if (!productDetails && response.data.products.length > 0) {
            productDetails = response.data.products[0];
          }
        } else {
          productDetails = response.data.products;
        }

        if (productDetails) {
          // Update the product in our sale_all_products array
          const updatedProducts = [...newSale.sale_all_products];
          updatedProducts[index] = {
            ...productToEdit,
            product_package: productDetails.product_name,
          };

          setNewSale((prev) => ({
            ...prev,
            sale_all_products: updatedProducts,
          }));

          productToEdit.product_package = productDetails.product_name;
          setSearchTermP(productDetails.product_name);
        }
      }
    } catch (error) {
      console.error("Error fetching product details:", error);
    }
  } else {
    setSearchTermP(productToEdit.product_package);
  }

  // Set form fields for editing
  setNewSale({
    ...newSale,
    product_package_id: productToEdit.product_package_id,
    product_package: productToEdit.product_package,
    product_unit_price: productToEdit.product_unit_price,
    product_unit_additional_price: productToEdit.product_unit_price,
    quantity: productToEdit.quantity,
    product_weight: productToEdit.product_weight ?? productToEdit.product_bag_quantity ?? 0,
    product_total_price: productToEdit.product_total_price,
    editIndex: index,
  });

  // Restore warehouse selection for this product
  setSelectedWarehouseId(productToEdit.warehouse_id || "");
  fetchWarehouseStockForProduct(productToEdit.product_package_id);
};

// 2. Fix the handleSaveSale function - wrong API endpoint
const handleSaveSale = async () => {
  if (!newSale.sale_type || !newSale.total_sale_amount) {
    setFeedbackMessage("Sale type and total amount are required.");
    return;
  }

  if (newSale.sale_all_products.length === 0) {
    setFeedbackMessage("At least one product is required.");
    return;
  }

  setLoading(true);

  try {
    // Make sure all products have product_package by fetching missing ones
    const updatedProducts = await Promise.all(
      newSale.sale_all_products.map(async (product) => {
        if (
          !product.product_package ||
          product.product_package === "Unknown Product"
        ) {
          try {
            // FIX: Use the correct endpoint that matches your fetchProducts function
            const response = await axios.get(
              `/api/auth/product/products?id=${product.product_package_id}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            );

            if (
              response.data &&
              response.data.products &&
              response.data.products.length > 0
            ) {
              const productData = Array.isArray(response.data.products) 
                ? response.data.products.find(p => p.product_id === parseInt(product.product_package_id))
                : response.data.products;
              
              return {
                ...product,
                product_package: productData?.product_name || product.product_package,
              };
            }
          } catch (error) {
            console.error("Error fetching product details:", error);
          }
        }
        return product;
      })
    );

    // Rest of your handleSaveSale code remains the same...
    let saleData = {
      id: newSale.id,
      chalan: newSale.chalan,
      party_no: newSale.party_no,
      serial_no: newSale.serial_no,
      truck_id: newSale.truck_id || null,
      other_truck_number: !newSale.truck_id && searchTermT ? searchTermT : null,
      sale_type: newSale.sale_type,
      customer_id: newSale.customer_id,
      customer: newSale.customer || searchTerm,
      total_quantity: newSale.total_quantity,
      total_sale_amount: newSale.total_sale_amount,
      other_cost: parseFloat(newSale.other_cost) || 0,
      transport_cost: parseFloat(newSale.transport_cost) || 0,
      overall_discount: parseFloat(newSale.overall_discount) || 0,
      sale_date: newSale.sale_date,
      sale_from: newSale.sale_from,
      sales_by: newSale.sales_by,
      remarks: newSale.remarks || "",
      sale_all_products: updatedProducts,
    };

    const url = isAdding
      ? "/api/auth/sale"
      : `/api/auth/sale?id=${editSaleId}`;
    const method = isAdding ? "post" : "put";

    if (method === "post") {
      saleData.created_by = userId;
      saleData.updated_by = userId;
      saleData.sale_from = userId;
      saleData.sales_by = userId;
    } else {
      saleData.updated_by = userId;
    }

    const response = await axios({
      method,
      url,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      data: saleData,
    });

    if (response.status === 200 && response.data.success === true) {
      await fetchSales(token, isAdding ? 1 : currentPage);
      await fetchProducts();
      setFeedbackMessage(
        isAdding ? "Sale added successfully!" : "Sale updated successfully!"
      );
      setIsModalOpen(false);
      setEditSaleId(null);
      setIsAdding(false);
    } else {
      setFeedbackMessage("Failed to save sale. Please try again.");
    }
  } catch (error) {
    console.error("Error saving sale:", error);
    setFeedbackMessage(
      `Failed to save sale: ${
        error.response?.data?.message || "Unknown error"
      }`
    );
  } finally {
    setLoading(false);
  }
};

// 3. Fix the fetchSaleDetails function - wrong API endpoint
const fetchSaleDetails = async (saleId) => {
  try {
    const response = await axios.get(`/api/auth/sale?id=${saleId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.data && response.data.sale) {
      const detailedSale = response.data.sale;
      let saleProducts = [];

      try {
        saleProducts = detailedSale.sale_products_all
          ? JSON.parse(detailedSale.sale_products_all)
          : [];
      } catch (error) {
        console.error("Error parsing sale_products_all:", error);
      }

      // For each product, fetch its details if product_package is missing
      const productsWithNames = await Promise.all(
        saleProducts.map(async (product) => {
          if (
            !product.product_package ||
            product.product_package === "Unknown Product"
          ) {
            try {
              // FIX: Use the correct endpoint
              const productResponse = await axios.get(
                `/api/auth/product/products?id=${product.product_package_id}`,
                { headers: { Authorization: `Bearer ${token}` } }
              );

              if (productResponse.data && productResponse.data.products) {
                let productData;
                if (Array.isArray(productResponse.data.products)) {
                  productData = productResponse.data.products.find(
                    (p) => p.product_id === parseInt(product.product_package_id) // Use product_id
                  );
                  if (
                    !productData &&
                    productResponse.data.products.length > 0
                  ) {
                    productData = productResponse.data.products[0];
                  }
                } else {
                  productData = productResponse.data.products;
                }

                if (productData) {
                  return {
                    ...product,
                    product_package: productData.product_name, // Use product_name
                    warehouse_id: product.warehouse_id || null,
                    warehouse_name: product.warehouse_name || null,
                  };
                }
              }
            } catch (error) {
              console.error("Error fetching product details:", error);
            }
          }
          return product;
        })
      );

      // Update the sale state with product names
      setNewSale((prev) => ({
        ...prev,
        sale_all_products: productsWithNames,
        other_cost: detailedSale.other_cost || 0,
        transport_cost: detailedSale.transport_cost || 0,
        overall_discount: detailedSale.overall_discount || 0,
      }));
    }
  } catch (error) {
    console.error("Error fetching sale details:", error);
    setFeedbackMessage("Failed to fetch sale details");
  }
};

// 4. Ensure handleAddProduct stores the product name correctly
const handleAddProduct = () => {
  if (!selectedWarehouseId) {
    alert(isBanglaMode ? "পণ্য যোগ করার আগে অনুগ্রহ করে গুদাম নির্বাচন করুন।" : "Please select a warehouse before adding a product.");
    return;
  }

  if (
    !newSale.product_package_id ||
    !newSale.product_unit_additional_price ||
    !newSale.quantity
  ) {
    alert("Please fill in all product details before adding.");
    return;
  }

  const quantity = Number(newSale.quantity);
  const product_unit_additional_price = Number(
    newSale.product_unit_additional_price
  );

  if (productBalance !== null && quantity > productBalance) {
    alert(`Cannot add more than available stock: ${productBalance}`);
    return;
  }

  const product = {
    product_package_id: newSale.product_package_id,
    product_package: searchTermP || newSale.product_package || selectedProduct?.product_name || "Unknown Product",
    product_unit_price: product_unit_additional_price,
    quantity: quantity,
    product_weight: Number(newSale.product_weight) || 0,
    product_total_price: product_unit_additional_price * quantity,
    product_bag_quantity: selectedProduct?.product_bag_quantity ?? selectedProduct?.quantity_in_package ?? 0,
    warehouse_id: selectedWarehouseId || null,
    warehouse_name: warehouseOptions.find(w => String(w.warehouse_id) === String(selectedWarehouseId))?.warehouse_name || null,
  };

  let updatedProducts;
  if (newSale.editIndex !== null) {
    updatedProducts = [...newSale.sale_all_products];
    updatedProducts[newSale.editIndex] = product;
  } else {
    updatedProducts = [...newSale.sale_all_products, product];
  }

  const baseTotal = updatedProducts.reduce(
    (total, product) => total + product.product_total_price,
    0
  );
  const otherCost = parseFloat(newSale.other_cost) || 0;
  const transportCost = parseFloat(newSale.transport_cost) || 0;
  const overall_discount = parseFloat(newSale.overall_discount) || 0;

  setNewSale({
    ...newSale,
    sale_all_products: updatedProducts,
    total_sale_amount:
      baseTotal + otherCost - (transportCost + overall_discount),
    total_quantity: updatedProducts.reduce(
      (total, product) => total + product.quantity,
      0
    ),
    product_package_id: "",
    product_package: "",
    product_unit_price: "",
    product_unit_additional_price: "",
    product_weight: 0,
    quantity: "",
    product_total_price: "",
    editIndex: null,
  });

  setSearchTermP("");
  setWarehouseOptions([]);
  setSelectedWarehouseId("");
};

  const handleChangePro = (e) => {
    const { name, value } = e.target;

    // Convert Bengali digits to English for serial_no and party_no
    let processedValue = value;
    if (name === "serial_no" || name === "party_no" || name === "chalan") {
      const bengaliDigits = { '০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9' };
      processedValue = String(value).replace(/[০-৯]/g, (ch) => bengaliDigits[ch]);
    }

    const numericValue = parseFloat(processedValue) || 0;

    // Special validation for quantity field
    if (name === "quantity" && productBalance !== null) {
      if (numericValue > productBalance) {
        alert(`Cannot add more than available stock: ${productBalance}`);
        return; // Don't update state if quantity exceeds available balance
      }
    }

    setNewSale((prevState) => {
      const baseTotal = prevState.sale_all_products.reduce(
        (total, product) => total + product.product_total_price,
        0
      );

      const updatedState = {
        ...prevState,
        [name]: processedValue,
      };

      // Update the total_sale_amount whenever other_cost, transport_cost or discount changes
      if (
        name === "other_cost" ||
        name === "transport_cost" ||
        name === "overall_discount"
      ) {
        const otherCost =
          name === "other_cost"
            ? numericValue
            : parseFloat(prevState.other_cost) || 0;
        const transportCost =
          name === "transport_cost"
            ? numericValue
            : parseFloat(prevState.transport_cost) || 0;
        const overall_discount =
          name === "overall_discount"
            ? numericValue
            : parseFloat(prevState.overall_discount) || 0;

        updatedState.total_sale_amount =
          baseTotal + otherCost - (transportCost - overall_discount);
      }

      return updatedState;
    });
  };

  // Update handleDeleteSaleProduct to recalculate total with transport_cost
  const handleDeleteSaleProduct = (index) => {
    const updatedProducts = newSale.sale_all_products.filter(
      (_, i) => i !== index
    );
    const baseTotal = updatedProducts.reduce(
      (total, product) => total + product.product_total_price,
      0
    );
    const otherCost = parseFloat(newSale.other_cost) || 0;
    const transportCost = parseFloat(newSale.transport_cost) || 0; // Added transport_cost
    const overall_discount = parseFloat(newSale.overall_discount) || 0;

    setNewSale({
      ...newSale,
      sale_all_products: updatedProducts,
      total_sale_amount:
        baseTotal + otherCost - (transportCost + overall_discount), // Include transport_cost
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
    });
  };

  // Update handleUpdateProduct to include the transport_cost in total calculation
  const handleUpdateProduct = () => {
    if (newSale.editIndex === null) return;

    const quantity = Number(newSale.quantity);

    // Check if quantity exceeds available balance when updating
    if (productBalance !== null && quantity > productBalance) {
      alert(`Cannot add more than available stock: ${productBalance}`);
      return;
    }

    const updatedProducts = [...newSale.sale_all_products];
    updatedProducts[newSale.editIndex] = {
      product_package_id: newSale.product_package_id,
      product_package: searchTermP || "Unknown Product", // Always include the product name
      product_unit_price: Number(newSale.product_unit_additional_price),
      quantity: Number(newSale.quantity),
      product_total_price:
        Number(newSale.product_unit_additional_price) *
        Number(newSale.quantity),
      product_bag_quantity: selectedProduct?.product_bag_quantity ?? selectedProduct?.quantity_in_package ?? newSale.sale_all_products[newSale.editIndex]?.product_bag_quantity ?? 0,
      warehouse_id: selectedWarehouseId || null,
      warehouse_name: warehouseOptions.find(w => String(w.warehouse_id) === String(selectedWarehouseId))?.warehouse_name || null,
    };

    const baseTotal = updatedProducts.reduce(
      (total, product) => total + product.product_total_price,
      0
    );
    const otherCost = parseFloat(newSale.other_cost) || 0;
    const transportCost = parseFloat(newSale.transport_cost) || 0; // Added transport_cost
    const overall_discount = parseFloat(newSale.overall_discount) || 0;

    setNewSale({
      ...newSale,
      sale_all_products: updatedProducts,
      total_sale_amount:
        baseTotal + otherCost - (transportCost + overall_discount), // Include transport_cost
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
      editIndex: null,
      product_package_id: "",
      product_package: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      product_weight: 0, // Reset weight (display only)
      quantity: "",
      product_total_price: "",
    });

    // Clear search term
    setSearchTermP("");
    setWarehouseOptions([]);
    setSelectedWarehouseId("");
  };
  const handleEditSale = async (sale) => {
    // Parse the sale_products_all JSON string
    let saleProducts = [];
    try {
      saleProducts = sale.sale_products_all
        ? JSON.parse(sale.sale_products_all)
        : [];
    } catch (error) {
      console.error("Error parsing sale_products_all:", error);
    }

    const formattedDate = formatDatePlus6(sale.sale_date)

    // Create a properly structured sale object that matches your form's state model
    const mappedSale = {
      id: sale.id,
      chalan: sale.chalan || "",
      party_no: sale.party_no || "",
      serial_no: sale.serial_no || "",
      truck_id: sale.truck_id || "",
      truck_number: sale.truck_number || "",
      sale_type: sale.sale_type || "",
      customer_id: sale.customer_id || "",
      customer: sale.owner_name || "",
      sale_from: sale.sale_from || "",
      sale_date: formattedDate, // Use the formatted date
      total_quantity: sale.total_quantity || 0,
      total_sale_amount: sale.total_sale_amount || 0,
      other_cost: sale.other_cost || 0,
      transport_cost: sale.transport_cost || 0,
      overall_discount: sale.overall_discount || 0,
      sale_all_products: saleProducts.map((product) => ({
        product_package_id: product.product_package_id,
        product_package: product.product_package || "Unknown Product", // Temporary value
        product_unit_price: product.product_unit_price,
        quantity: product.quantity,
        product_total_price:
          product.product_total_price ||
          product.product_unit_price * product.quantity,
        product_bag_quantity: product.product_bag_quantity ?? 0,
        warehouse_id: product.warehouse_id || null,
        warehouse_name: product.warehouse_name || null,
      })),
      product_package_id: "",
      product_package: "",
      quantity: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      product_total_price: 0,
      totalAmount: sale.total_sale_amount || 0,
      payment_amount: sale.payment_amount || 0,
      remarks: sale.remarks || "",
      editIndex: null,
    };

    // Set the initial state
    setNewSale(mappedSale);
    // Create full display name for search term
    const fullDisplayName = sale.owner_name + 
      (sale.customer_organization_name ? ` - ${sale.customer_organization_name}` : '');
    setSearchTerm(fullDisplayName);
    setSearchTermT(sale.truck_number || sale.other_truck_number || "");
    setEditSaleId(sale.id);
    setIsAdding(false);
    setIsModalOpen(true);
    setFeedbackMessage("");

    // Fetch details for all products
    fetchSaleDetails(sale.id);

    // Also fetch customer and truck details
    if (sale.customer_id) {
      fetchCustomerDetails(sale.customer_id);
    }

    if (sale.truck_id) {
      fetchTruckDetails(sale.truck_id);
    }
  };

  const handleChalanSale = async (sale) => {
    // Redirect to the PDF view page with the sale ID
    window.open(`/module/sale/chalan/${sale.id}`, "_blank");
  };

  const handleGatePassSale = async (sale) => {
    // Redirect to the PDF view page with the sale ID
    window.open(`/module/sale/gate_pass/${sale.id}`, "_blank");
  };
  const handleViewSale = async (sale) => {
    // Redirect to the PDF view page with the sale ID
    window.open(`/module/sale/view/${sale.id}`, "_blank");
  };

  const fetchCustomerDetails = async (customerId) => {
    if (!token) return;

    try {
      const response = await axios.get(`/api/auth/customer?id=${customerId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && response.data.customers && response.data.customers.length > 0) {
        const customer = response.data.customers[0]; // API returns array, get first item
        // Make sure this customer is in the customers array
        if (!customers.some((c) => c.id === customer.id)) {
          setCustomers((prevCustomers) => [...prevCustomers, customer]);
        }
        const organizationName =
          customer.customer_organization_name || customer.organization_name || "";
        setSearchTerm(organizationName);
      }
    } catch (error) {
      console.error("Error fetching customer details:", error);
    }
  };

  const fetchTruckDetails = async (truckId) => {
    if (!token) return;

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
          // Make sure this truck is in the trucks array
          if (!trucks.some((t) => t.id === truck.id)) {
            setTrucks((prevTrucks) => [...prevTrucks, truck]);
          }
          // Update the searchTermT to show the truck number
          setSearchTermT(truck.truck_number || "");
        }
      }
    } catch (error) {
      console.error("Error fetching truck details:", error);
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
          {isBanglaMode ? "বিক্রয় ব্যবস্থাপনা" : "Sale Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="text"
            name="ownerNameName"
            autoComplete="off"
            placeholder="Filter by Owner Name"
            value={filters.ownerNameName}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="text"
            name="customer_organization_name"
            autoComplete="off"
            placeholder="Filter by Organization Name"
            value={filters.customer_organization_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="date"
            id="start_date"
            name="start_date"
            autoComplete="off"
            value={filters.start_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="date"
            id="end_date"
            name="end_date"
            autoComplete="off"
            value={filters.end_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />

          {canAdd && <button
            onClick={handleAddSale}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "বিক্রয় যোগ করুন" : "Add Sale"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200 text-center">
                <tr>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তারিখ" : "Date"}
                  </th>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "ইনভয়েস" : "Invoice"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ" : "Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মন্তব্য" : "Remarks"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "ক্রিয়া" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.map((sale, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-center">
                      {formatReadableDate(sale?.sale_date)}
                    </td>
                    <td className="py-2 px-4 text-left">
                      {sale?.invoice_number || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {sale?.customer_organization_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {(() => {
                        const totalSale = Number(sale?.total_sale_amount || 0);
                        const otherCost = Number(sale?.other_cost || 0);
                        const transportCost = Number(sale?.transport_cost || 0);
                        const discount = Number(sale?.overall_discount || 0);
                        const amount = totalSale + otherCost - transportCost - discount;
                        const displayAmount = amount % 1 === 0 ? amount.toLocaleString() : amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                        return isBanglaMode
                          ? convertToBengaliNumbers(displayAmount)
                          : displayAmount;
                      })()}
                    </td>
                    <td className="py-2 px-4 text-center" title={sale?.remarks || ""}>
                      {sale?.remarks && sale.remarks.length > 20
                        ? sale.remarks.slice(0, 20) + ".."
                        : sale?.remarks || ""}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {sale?.created_by_name || "N/A"}
                    </td>

                    <td className="py-2 px-4 space-x-1 text-right">
                      {sale?.flag === 1 ? (
                        // Disabled buttons with icons
                        <div className="flex justify-center space-x-1">
                          <button
                            title="Update"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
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
                            title="Delete"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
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
                          <button
                            title="Chalan"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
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
                            title="Gate Pass"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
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
                            title="View"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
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
                      ) : (
                        // Active buttons with icons
                        <div className="flex justify-center space-x-1">
                          {canEdit && <button
                            onClick={() => handleEditSale(sale)}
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
                          </button>}
                          <button
                            onClick={() => handleChalanSale(sale)}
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
                            onClick={() => handleGatePassSale(sale)}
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
                      )}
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
          <div className="bg-white p-2 rounded-lg shadow-lg w-full h-full max-h-screen overflow-y-auto flex flex-col relative">
            {" "}
            {/* Added relative here */}
            {/* Close button moved to top-right */}
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-2 bg-red-500 text-white px-3 py-1 rounded" // Added positioning classes
            >
              x
            </button>
            <h2 className="text-md font-bold mb-2 text-center">
              {isAdding
                ? isBanglaMode
                  ? "বিক্রয় যোগ করুন"
                  : "Add Sale"
                : isBanglaMode
                ? "বিক্রয় সম্পাদনা করুন"
                : "Edit Sale"}
            </h2>
            {feedbackMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
                {feedbackMessage}
              </div>
            )}
          <form autoComplete="off" className="grid grid-cols-1 lg:grid-cols-3 gap-3 flex-grow">
  {/* First Column - Sale Details */}
  <div className="flex flex-col gap-3 bg-gray-50 p-3 rounded-lg h-full">
    {/* Sale date */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "বিক্রয় তারিখ" : "Sale Date"}
      </label>
      <input
        type="datetime-local"
        name="sale_date"
        autoComplete="off"
        value={newSale.sale_date}
        onChange={(e) => {
          handleChangePro(e);
          e.target.blur(); // closes the picker
        }}
        className="border p-1.5 w-full rounded text-sm h-8"
        placeholder="Enter Sale date and time"
      />
    </div>

    {/* Sale type */}
    <div className="flex items-center gap-3">
      <label className="font-medium text-sm whitespace-nowrap">
        {isBanglaMode ? "বিক্রয় ধরণ" : "Sale Type"}
      </label>
      <div className="flex gap-3">
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            name="sale_type"
            value="wholesale"
            checked={newSale.sale_type === "wholesale"}
            onChange={() =>
              handleChangePro({
                target: { name: "sale_type", value: "wholesale" },
              })
            }
            className="w-3 h-3"
          />
          Wholesale
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            name="sale_type"
            value="retail"
            checked={newSale.sale_type === "retail"}
            onChange={() =>
              handleChangePro({
                target: { name: "sale_type", value: "retail" },
              })
            }
            className="w-3 h-3"
          />
          Retail
        </label>
      </div>
    </div>

    {/* Remarks */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "মন্তব্য" : "Remarks"}
      </label>
      <textarea
        name="remarks"
        value={newSale.remarks}
        onChange={(e) => setNewSale((prev) => ({ ...prev, remarks: e.target.value }))}
        placeholder={isBanglaMode ? "মন্তব্য লিখুন..." : "Enter remarks..."}
        rows={5}
        className="border rounded px-2 py-1 text-sm w-full resize-none"
      />
    </div>

  </div>

  {/* Second Column - Customer & Truck */}
  <div className="flex flex-col gap-3 bg-gray-50 p-3 rounded-lg h-full">
    {/* Customer dropdown */}
    <div className="relative customer-dropdown">
      <div className="flex items-center gap-2 mb-1">
        <label className="font-medium text-sm">
          {isBanglaMode ? "গ্রাহক" : "Customer"}
        </label>
        {customerBalance !== null && (
          <span className="text-xs text-red-600 font-medium">
            {isBanglaMode ? "বাকি:" : "Due:"} {Number(customerBalance).toLocaleString()}
          </span>
        )}
      </div>
      <input
        type="text"
        name="customer_search"
        autoComplete="off"
        value={searchTerm}
        onChange={handleSearchChange}
        onFocus={() => setShowDropdownCus(true)}
        className="border p-1.5 w-full rounded text-sm h-8"
        placeholder="Search customers..."
      />
      {showDropdownCus && (
        <ul className="absolute w-full border p-2 max-h-32 overflow-y-auto bg-white shadow-lg z-10 rounded mt-1">
          {customers.map((customer) => (
            <li
              key={customer.id}
              onClick={() => handleSelectCustomer(customer)}
              className="p-1.5 hover:bg-gray-100 cursor-pointer text-sm"
            >
              {customer.customer_organization_name || customer.organization_name || "N/A"}
            </li>
          ))}
        </ul>
      )}
    </div>

    {/* Chalan no */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "চালান নং" : "Chalan No"}
      </label>
      <input
        type="text"
        name="chalan"
        autoComplete="off"
        value={newSale.chalan}
        onChange={handleChangePro}
        className="border p-1.5 w-full rounded text-sm h-8"
        placeholder="Enter Chalan NO"
      />
    </div>

    {/* Party no */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "পার্টি নং" : "Party No"}
      </label>
      <input
        type="text"
        name="party_no"
        autoComplete="off"
        value={newSale.party_no}
        onChange={handleChangePro}
        className="border p-1.5 w-full rounded text-sm h-8"
        placeholder="Enter party no"
      />
    </div>

    {/* Serial no */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "সিরিয়াল নং" : "Serial No"}
      </label>
      <input
        type="text"
        name="serial_no"
        autoComplete="off"
        value={newSale.serial_no}
        onChange={handleChangePro}
        className="border p-1.5 w-full rounded text-sm h-8"
        placeholder="Enter Serial NO"
      />
    </div>
    {/* Truck dropdown */}
    <div className="relative truck-dropdown">
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "ট্রাক" : "Truck"}
      </label>
      <input
        type="text"
        name="truck_search"
        autoComplete="off"
        value={searchTermT}
        onChange={handleSearchChangeT}
        onFocus={() => setShowDropdownTruck(true)}
        className="border p-1.5 w-full rounded text-sm h-8"
        placeholder="Search Truck..."
      />
      {showDropdownTruck && trucks.filter(truck => truck.truck_number?.toLowerCase().includes(searchTermT.toLowerCase())).length > 0 && (
        <ul className="absolute w-full border p-2 max-h-32 overflow-y-auto bg-white shadow-lg z-10 rounded mt-1">
          {trucks.filter(truck => truck.truck_number?.toLowerCase().includes(searchTermT.toLowerCase())).map((truck) => (
            <li
              key={truck.id}
              onClick={() => handleSelectTruck(truck)}
              className="p-1.5 hover:bg-gray-100 cursor-pointer text-sm"
            >
              {truck.truck_number}
              {truck.truck_type && ` - ${truck.truck_type}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  </div>

  {/* Third Column - Product Details */}
  <div className="flex flex-col gap-3 bg-gray-50 p-3 rounded-lg h-full">
    {/* Product dropdown */}
    <div className="relative product-dropdown">
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "পণ্য" : "Product"}
      </label>
      <input
        type="text"
        name="product_search"
        autoComplete="off"
        value={searchTermP}
        onChange={handleSearchChangeP}
        onFocus={() => setShowDropdownPro(true)}
        className="border p-1.5 w-full rounded text-sm h-8"
        placeholder="Search Product..."
      />
      {showDropdownPro && (
        <ul className="absolute w-full border p-2 max-h-32 overflow-y-auto bg-white shadow-lg z-10 rounded mt-1">
          {products.map((product) => (
            <li
              key={product.id}
              onClick={() => handleSelectProduct(product)}
              className="p-1.5 hover:bg-gray-100 cursor-pointer flex justify-between text-sm"
            >
              <span>
                {product.product_name}
                {product.product_category &&
                  ` - ${product.product_category}`}
              </span>
              <div className="flex flex-col text-xs text-gray-500 ml-2">
                {product.balance !== undefined && (
                  <span>Stock: {product.balance}</span>
                )}
                {(product.weight || product.package_weight || product.product_weight || product.package_wise_weight || product.quantity_in_package) && (
                  <span>Weight: {product.weight || product.package_weight || product.product_weight || product.package_wise_weight || product.quantity_in_package} KG</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>

    {/* Sale Rate */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "বিক্রয় হার" : "Sale Rate"}
      </label>
      <MultiLangNumberInput
        name="product_unit_additional_price"
        value={newSale.product_unit_additional_price}
        onChange={handleChangePro}
        className="border p-1.5 w-full rounded text-sm h-8"
        placeholder="Sale Rate"
        allowDecimals={true}
        allowNegative={false}
        enabledLanguages={['bn', 'en']}
        preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
      />
    </div>

    {/* Warehouse */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "গুদাম" : "Warehouse"}
      </label>
      <select
        value={selectedWarehouseId}
        onChange={(e) => setSelectedWarehouseId(e.target.value)}
        className="border p-1.5 w-full rounded text-sm h-8"
        disabled={warehouseOptions.length === 0}
      >
        <option value="">{isBanglaMode ? "গুদাম নির্বাচন করুন" : "Select Warehouse"}</option>
        {warehouseOptions.map((w) => (
          <option key={w.warehouse_id} value={w.warehouse_id}>
            {w.warehouse_name} ({isBanglaMode ? "উপলব্ধ:" : "Available:"} {isBanglaMode ? convertToBengaliNumbers(w.available_qty) : w.available_qty})
          </option>
        ))}
      </select>
    </div>

    {/* Product Weight (Display Only - Not Saved to DB) */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "বস্তার ওজন (কেজি)" : "Package Weight (KG)"}
      </label>
      <MultiLangNumberInput
        name="product_weight"
        value={newSale.product_weight}
        onChange={() => {}} // Read-only, no-op
        className="border p-1.5 w-full rounded text-sm h-8 bg-gray-100 cursor-not-allowed text-gray-600"
        placeholder={isBanglaMode ? "স্বয়ংক্রিয় হিসাব" : "Auto calculated"}
        title={isBanglaMode ? "এই ক্ষেত্রটি শুধুমাত্র প্রদর্শনের জন্য" : "This field is for display only"}
        allowDecimals={true}
        allowNegative={false}
        enabledLanguages={['bn', 'en']}
        preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
      />
    </div>

    {/* Quantity */}
    <div>
      <label className="font-medium text-sm block mb-1">
        {isBanglaMode ? "পরিমাণ" : "Quantity"}{" "}
        {selectedWarehouseId && warehouseOptions.length > 0 && (() => {
          const wh = warehouseOptions.find(w => String(w.warehouse_id) === String(selectedWarehouseId));
          return wh ? (
            <span className="text-xs text-gray-500">
              {isBanglaMode
                ? ` (উপলব্ধ: ${isBanglaMode ? convertToBengaliNumbers(wh.available_qty) : wh.available_qty})`
                : ` (Available: ${wh.available_qty})`}
            </span>
          ) : null;
        })()}
      </label>
      <MultiLangNumberInput
        name="quantity"
        value={newSale.quantity}
        onChange={handleChangePro}
        className={`border p-1.5 w-full rounded text-sm h-8 ${
          productBalance !== null &&
          Number(newSale.quantity) > productBalance
            ? "border-red-500"
            : ""
        }`}
        placeholder="Quantity"
        max={productBalance !== null ? productBalance : undefined}
        allowDecimals={true}
        allowNegative={false}
        enabledLanguages={['bn', 'en']}
        preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
      />
      {productBalance !== null &&
        Number(newSale.quantity) > productBalance && (
          <div className="text-red-500 text-xs mt-1">
            Cannot exceed available stock
          </div>
        )}
    </div>

    {/* Add/Update Button */}
    <button
      type="button"
      onClick={
        newSale.editIndex !== null
          ? handleUpdateProduct
          : handleAddProduct
      }
      className={`p-2 mt-2 rounded text-sm font-medium ${
        newSale.editIndex !== null ? "bg-green-500" : "bg-blue-500"
      } text-white hover:opacity-90 transition-opacity`}
    >
      {newSale.editIndex !== null
        ? isBanglaMode
          ? "পণ্য আপডেট করুন"
          : "Update Product"
        : isBanglaMode
        ? "পণ্য যোগ করুন"
        : "Add Product"}
    </button>
  </div>
</form>
         <div className="mt-2">
  <h3 className="text-md font-semibold ">
    {isBanglaMode ? "নির্বাচিত পণ্য" : "Selected Products"}
  </h3>
  <div className="overflow-x-auto">
    <table className="border w-full mt-2">
      <thead>
        <tr className="bg-gray-100">
          <th className="border p-1 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
          <th className="border p-1 text-center">{isBanglaMode ? "নাম" : "Name"}</th>
          <th className="border p-1 text-center">{isBanglaMode ? "গুদাম" : "Warehouse"}</th>
          <th className="border p-1 text-center">{isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
          <th className="border p-1 text-center">{isBanglaMode ? "বস্তার ওজন (কেজি)" : "Package Weight (KG)"}</th>
          <th className="border p-1 text-center">{isBanglaMode ? "ইউনিট মূল্য" : "Unit Price"}</th>
          <th className="border p-1 text-center">{isBanglaMode ? "মোট মূল্য" : "Total Price"}</th>
          <th className="border p-1 text-right">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
        </tr>
      </thead>
      <tbody>
        {newSale.sale_all_products.map((product, index) => (
          <tr key={index}>
            <td className="border p-1 text-left">{isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1}</td>
            <td className="border p-1 text-center">{product.product_package}</td>
            <td className="border p-1 text-center">
              {product.warehouse_name ||
                (product.warehouse_id
                  ? warehouseOptions.find(w => String(w.warehouse_id) === String(product.warehouse_id))?.warehouse_name || product.warehouse_id
                  : "-")}
            </td>
            <td className="border p-1 text-center">{isBanglaMode ? convertToBengaliNumbers(product.quantity) : product.quantity}</td>
            <td className="border p-1 text-center">{isBanglaMode ? convertToBengaliNumbers(product.product_bag_quantity||0) : (product.product_bag_quantity||0)}</td>
            <td className="border p-1 text-center">{isBanglaMode ? convertToBengaliNumbers(product.product_unit_price) : product.product_unit_price}</td>
            <td className="border p-1 text-center">{isBanglaMode ? convertToBengaliNumbers(product.product_total_price) : product.product_total_price}</td>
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
                  title={isBanglaMode ? "মুছুন" : "Delete"}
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
              name="other_cost"
              value={newSale.other_cost}
              onChange={handleChangePro}
              className="border p-1 w-full rounded text-center"
              placeholder="Additional Cost"
              allowDecimals={true}
              allowNegative={false}
              enabledLanguages={['bn', 'en']}
              preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
            />
          </td>
          <td className="border p-1"></td>
        </tr>
        <tr>
          <td className="border p-1"></td>
          <td className="border p-1"></td>
          <td className="border p-1"></td>
          <td className="border p-1"></td>
          <td className="border p-1"></td>
          <td className="border p-1 font-medium text-right">
            {isBanglaMode ? "পরিবহন খরচ:" : "Transport Cost:"}
          </td>
          <td className="border p-1">
            <MultiLangNumberInput
              name="transport_cost"
              value={newSale.transport_cost}
              onChange={handleChangePro}
              className="border p-1 w-full rounded text-center"
              placeholder="Transport Cost"
              allowDecimals={true}
              allowNegative={false}
              enabledLanguages={['bn', 'en']}
              preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
            />
          </td>
          <td className="border p-1"></td>
        </tr>
        <tr>
          <td className="border p-1"></td>
          <td className="border p-1"></td>
          <td className="border p-1"></td>
          <td className="border p-1"></td>
          <td className="border p-1"></td>
          <td className="border p-1 font-medium text-right">
            {isBanglaMode ? "ডিসকাউন্ট:" : "Discount:"}
          </td>
          <td className="border p-1">
            <MultiLangNumberInput
              name="overall_discount"
              value={newSale.overall_discount}
              onChange={handleChangePro}
              className="border p-1 w-full rounded text-center"
              placeholder="Discount"
              allowDecimals={true}
              allowNegative={false}
              enabledLanguages={['bn', 'en']}
              preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
            />
          </td>
          <td className="border p-1"></td>
        </tr>
        <tr className="bg-blue-50">
          <td className="border p-1 text-left"></td>
          <td className="border p-1 text-center"></td>
          <td className="border p-1 text-center"></td>
          <td className="border p-1 text-center"></td>
          <td className="border p-1 text-center"></td>
          <td className="border p-1 font-bold text-right">
            {isBanglaMode ? "মোট প্রদেয় অর্থ:" : "Total Payable Amount:"}
          </td>
          <td className="border p-1 bg-blue-200 font-bold text-lg text-center">
            {(() => {
              const productsTotal = newSale.sale_all_products.reduce(
                (sum, product) => sum + (parseFloat(product.product_total_price) || 0),
                0
              );
              const additionalCost = parseFloat(newSale.other_cost) || 0;
              const transportCost = parseFloat(newSale.transport_cost) || 0;
              const discount = parseFloat(newSale.overall_discount) || 0;
              const total = (productsTotal + additionalCost - transportCost - discount).toFixed(2);
              return isBanglaMode ? convertToBengaliNumbers(total) : total;
            })()}
          </td>
          <td className="border p-1 text-right"></td>
        </tr>
      </tbody>
    </table>
  </div>
</div>

            {/* Buttons */}
            <div className="flex justify-center p-3 space-x-6 border-t bg-gray-50">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py- rounded"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveSale}
                className="bg-green-500 text-white px-4 py-2 rounded"
              >
                {isAdding
                  ? isBanglaMode
                    ? "সংরক্ষণ"
                    : "Save"
                  : isBanglaMode
                  ? "আপডেট"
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

export default Sale;
