"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ErpHeader from "../../../../_components/ErpHeader";
import ErpSidebar from "../../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../../_components/PermissionsContext";
import Select from "react-select";
import MultiLangNumberInput from "../../../../_components/MultiLangNumberInput";

const HatheryIncome = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "hatchery");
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

  const [sales, setSales] = useState([]);
  const [cardTotal, setCardTotal] = useState(0);
  const [filters, setFilters] = useState({
    customer_id: "",
    sale_date: "",
    party_no: "",
    sale_from: "",
  });
  const [newSale, setNewSale] = useState({
    income_date: new Date().toISOString().split("T")[0],
    party_no: "",
    serial_no: "",
    chalan: "",
    truck_id: "",
    truck_number: "",
    sale_type: "",
    customer_id: "",
    customer: "",
    buyer_address: "",
    sale_from: "",
    sale_date: "",
    total_quantity: 0,
    total_sale_amount: 0,
    overall_discount: 0,
    other_cost: 0,
    total_receivable_amount: 0, // Added transport_cost field
    sale_all_products: [],
    product_package_id: "",
    product_package: "",
    quantity: "",
    product_unit_price: "",
    product_unit_additional_price: "",
    product_total_price: 0,
    totalAmount: 0,
    payment_amount: 0,
    editIndex: null,
    expense_type: "",
    remarks: "",
    expense_type: "",
    product_name: "",
    unit_price: "",
  });
  // States for sidebar collapse and dark mode sale_date
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [editSaleId, setEditSaleId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_hatchery_income_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_hatchery_income_page");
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
  const [productBalance, setProductBalance] = useState(null);
  const dropdownRef = useRef(null);
  const [allCustomer, setAllCustomer] = useState([]);
  const [incomeSources, setIncomeSources] = useState([]);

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
        // this only for linting
        console.log("searchTermP:", searchTermP);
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
      fetchHatcheryIncome(token, currentPage);
      fetchCardTotalAmount(token);
      fetchAllCustomer(token);
      fetchExpenditureType(token);
    }
  }, [token, currentPage]);

  useEffect(() => {
    if (token) {
      fetchCardTotalAmount(token);
    }
  }, [filters]);

  const fetchCardTotalAmount = async (token) => {
    try {
      const params = {
        total_only: "true",
        ...(filters.sale_date && { income_date: filters.sale_date }),
        ...(filters.customer_organization_name && { customer_name: filters.customer_organization_name }),
      };
      const response = await axios.get("/api/auth/account/hatchery/hatchery_income", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && response.data.success) {
        setCardTotal(Number(response.data.grand_total || 0));
      }
    } catch (error) {
      console.error("Error fetching card total:", error);
    }
  };

  if (selectedProduct && selectedCustomer && showDropdown) {
    /// only for removing the lint problem
    setSelectedProduct(null);
    setSelectedCustomer(null);
    setProductBalance(null);
  }
  const fetchAllCustomer = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/account/hatchery/hatchery_income/get_all_customer",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        setAllCustomer(response.data.data);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching all customers:",
        error.response || error.message
      );
    }
  };
  const fetchExpenditureType = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get(
        "/api/auth/account/hatchery/hatchery_income/hatchery_item_type",

        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        console.log("income source type ", response.data.data);
        setIncomeSources(response.data.data);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
      setLoading(false);
    } catch (error) {
      setLoading(false);
      console.error(
        "Error fetching income sources:",
        error.response || error.message
      );
    }
  };
  const fetchHatcheryIncome = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get(
        "/api/auth/account/hatchery/hatchery_income",
        {
          params: { page: currentPage },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && Array.isArray(response.data.data)) {
        console.log("response data", response.data.data);
        setSales(response.data.data); // Corrected setCustomers
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10)); // Use response.data.total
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

  const handleAddSale = () => {
    setNewSale({
      income_date: new Date().toISOString().split("T")[0],
      party_no: "",
      serial_no: "",
      chalan: "",
      truck_id: "",
      truck_number: "",
      sale_type: "",
      customer_id: "",
      customer: "",
      buyer_address: "",
      sale_from: "",
      sales_by: "",
      sale_date: "",
      total_quantity: 0,
      total_sale_amount: 0,
      other_cost: 0,
      total_receivable_amount: 0, // Added transport_cost
      overall_discount: 0,
      sale_all_products: [],
      product_package_id: "",
      product_package: "",
      quantity: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      product_total_price: 0,
      totalAmount: 0,
      payment_amount: 0,
      editIndex: null,
      remarks: "",
      expense_type: "",
      product_name: "",
      unit_price: "",
    });
    // Reset dropdown values
    setFeedbackMessage("");
    setSearchTerm("");
    setSearchTermT("");
    setSearchTermP("");
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleDeleteSale = async (id) => {
    if (!window.confirm("Are you sure you want to delete this Income?")) return;

    setLoading(true);
    try {
      const response = await axios.delete(
        `/api/auth/account/hatchery/hatchery_income?id=${id}&updated_by=${userId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Refetch products to ensure latest data
      await fetchHatcheryIncome(token, currentPage);
      setFeedbackMessage(response.data?.message || "Income deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Income: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredSales = sales.filter((customer) => {
    const {
      ownerNameName,
      customer_organization_name,
      sale_date, // this is the date filter key
    } = filters;

    // Normalize both the customer's date and the filter date to YYYY-MM-DD
    const incomeDate = customer.income_date
      ? new Date(customer.income_date).toISOString().split("T")[0]
      : null;

    const filterDate = sale_date
      ? new Date(sale_date).toISOString().split("T")[0]
      : null;

    return (
      (!ownerNameName ||
        customer.income_date
          ?.toLowerCase()
          .includes(ownerNameName.toLowerCase())) &&
      (!customer_organization_name ||
        customer.customer_name
          ?.toLowerCase()
          .includes(customer_organization_name.toLowerCase())) &&
      (!sale_date || incomeDate === filterDate) // <-- corrected line
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_hatchery_income_page", page);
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
  const fetchCustomers = async (name = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/customer", {
          params: { page: 1, name }, // Filter by search term if provided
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
          params: { page: 1, name: searchTerm },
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
              (p) => p.id === parseInt(productToEdit.product_package_id)
            );
            if (!productDetails && response.data.products.length > 0) {
              productDetails = response.data.products[0]; // Fallback to first product if exact match not found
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

            // Update the entire sale state with the new product info
            setNewSale((prev) => ({
              ...prev,
              sale_all_products: updatedProducts,
            }));

            // Also update the search term and edited product
            productToEdit.product_package = productDetails.product_name;
            setSearchTermP(productDetails.product_name);
          }
        }
      } catch (error) {
        console.error("Error fetching product details:", error);
      }
    } else {
      // If we already have the product name, set it in the search field
      setSearchTermP(productToEdit.product_package);
    }

    // Set form fields for editing
    setNewSale({
      ...newSale,
      id: productToEdit.id,
      expense_type: productToEdit.expense_type,
      product_name: productToEdit.product_name,
      unit_price: productToEdit.product_unit_price, // Use product_unit_price from the object
      quantity: productToEdit.quantity, // Use quantity from the object
      editIndex: index,
    });

    // Set search term if needed
    if (productToEdit.product_package) {
      setSearchTermP(productToEdit.product_package);
    }
  };

  // Also ensure the handleSaveSale function includes transport_cost in the request
  const handleSaveHatheryIncome = async () => {
    if (!newSale.customer || !newSale.total_sale_amount) {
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
          // If product_package is missing or is "Unknown Product", try to fetch it
          if (
            !product.product_package ||
            product.product_package === "Unknown Product"
          ) {
            try {
              const response = await axios.get(
                `/api/auth/product/package_category?id=${product.product_package_id}`,
                {
                  headers: { Authorization: `Bearer ${token}` },
                }
              );

              if (
                response.data &&
                response.data.products &&
                response.data.products.length > 0
              ) {
                return {
                  ...product,
                  product_package: response.data.products[0].product_name,
                };
              }
            } catch (error) {
              console.error("Error fetching product details:", error);
            }
          }
          return product;
        })
      );

      let saleData = {
        id: newSale.id,
        chalan: newSale.chalan,
        party_no: newSale.party_no,
        serial_no: newSale.serial_no,
        truck_id: newSale.truck_id,
        truck_number: newSale.truck_number || searchTermT,
        sale_type: newSale.sale_type,
        customer_id: newSale.customer_id,
        customer: newSale.customer || searchTerm,
        buyer_address: newSale.buyer_address || "",
        total_quantity: newSale.total_quantity,
        total_sale_amount: newSale.total_sale_amount,
        other_cost: parseFloat(newSale.other_cost) || 0,
        total_receivable_amount:
          parseFloat(newSale.total_receivable_amount) || 0, // Added transport_cost
        overall_discount: parseFloat(newSale.overall_discount) || 0,
        sale_date: newSale.income_date,
        sale_from: newSale.sale_from,
        sales_by: newSale.sales_by,
        sale_all_products: updatedProducts,
        remarks: newSale.remarks,
      };

      const url = isAdding
        ? "/api/auth/account/hatchery/hatchery_income"
        : `/api/auth/account/hatchery/hatchery_income?id=${editSaleId}`;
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
        await fetchHatcheryIncome(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          response.data?.message ||
            (isAdding
              ? "Income  added successfully!"
              : "Income updated successfully!")
        );
        setIsModalOpen(false);
        setEditSaleId(null);
        setIsAdding(false);
      } else {
        setFeedbackMessage("Failed to save Income. Please try again.");
      }
    } catch (error) {
      console.error("Error saving Income:", error);
      setFeedbackMessage(
        `Failed to save Income: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleChangePro = (e) => {
    const { name, value } = e.target;
    const numericValue = parseFloat(value) || 0;

    setNewSale((prevState) => {
      const baseTotal = prevState.sale_all_products.reduce(
        (total, product) => total + product.product_total_price,
        0
      );

      const updatedState = {
        ...prevState,
        [name]: value,
      };

      // Update the total_sale_amount whenever other_cost, transport_cost or discount changes
      if (
        name === "other_cost" ||
        name === "total_receivable_amount" ||
        name === "overall_discount"
      ) {
        const otherCost =
          name === "other_cost"
            ? numericValue
            : parseFloat(prevState.other_cost) || 0;
        const transportCost =
          name === "total_receivable_amount"
            ? numericValue
            : parseFloat(prevState.total_receivable_amount) || 0;
        const overall_discount =
          name === "overall_discount"
            ? numericValue
            : parseFloat(prevState.overall_discount) || 0;

        updatedState.total_sale_amount =
          baseTotal + otherCost + transportCost - overall_discount;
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
    const transportCost = parseFloat(newSale.total_receivable_amount) || 0; // Added transport_cost
    const overall_discount = parseFloat(newSale.overall_discount) || 0;

    setNewSale({
      ...newSale,
      sale_all_products: updatedProducts,
      total_sale_amount:
        baseTotal + otherCost + transportCost - overall_discount, // Include transport_cost
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
    });
  };

  // Update handleAddProduct to include transport_cost in total calculation
  const handleAddProduct = () => {
    if (!newSale.quantity || !newSale.unit_price) {
      setFeedbackMessage("Please fill in all product details before adding.");
      return;
    }

    const quantity = parseFloat(newSale.quantity) || 0;
    const unitPrice = parseFloat(newSale.unit_price) || 0;
    const totalPrice = quantity * unitPrice;

    const product = {
      expense_type: newSale.expense_type,
      product_name: newSale.product_name || "Unknown Product",
      product_unit_price: unitPrice,
      quantity: quantity,
      product_total_price: totalPrice,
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
    const transportCost = parseFloat(newSale.total_receivable_amount) || 0;
    const overall_discount = parseFloat(newSale.overall_discount) || 0;

    setNewSale({
      ...newSale,
      sale_all_products: updatedProducts,
      total_sale_amount:
        baseTotal + otherCost + transportCost - overall_discount,
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
      product_package_id: "",
      product_package: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      quantity: "",
      product_total_price: "",
      editIndex: null,
      expense_type: "",
      product_name: "",
      unit_price: "",
    });

    // Clear search term
    setSearchTermP("");
  };

  // Update handleUpdateProduct to include the transport_cost in total calculation
  const handleUpdateProduct = () => {
    if (newSale.editIndex === null) return;

    if (!newSale.quantity || !newSale.unit_price) {
      setFeedbackMessage("Please fill in all product details before updating.");
      return;
    }

    const quantity = parseFloat(newSale.quantity) || 0;
    const unitPrice = parseFloat(newSale.unit_price) || 0;
    const totalPrice = quantity * unitPrice;

    const updatedProducts = [...newSale.sale_all_products];
    updatedProducts[newSale.editIndex] = {
      expense_type: newSale.expense_type,
      product_name: newSale.product_name,
      product_unit_price: unitPrice,
      quantity: quantity,
      product_total_price: totalPrice,
    };

    const baseTotal = updatedProducts.reduce(
      (total, product) => total + product.product_total_price,
      0
    );
    const otherCost = parseFloat(newSale.other_cost) || 0;
    const transportCost = parseFloat(newSale.total_receivable_amount) || 0;
    const overall_discount = parseFloat(newSale.overall_discount) || 0;

    setNewSale({
      ...newSale,
      sale_all_products: updatedProducts,
      total_sale_amount:
        baseTotal + otherCost + transportCost - overall_discount,
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
      product_package_id: "",
      product_package: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      quantity: "",
      product_total_price: "",
      editIndex: null,
      expense_type: "",
      product_name: "",
      unit_price: "",
    });

    // Clear search term
    setSearchTermP("");
  };

  // Fixed table structure (swap columns to correct order)
  {
    newSale.sale_all_products.map((product, index) => (
      <tr key={index}>
        <td className="border p-2">{product.expense_type}</td>
        <td className="border p-2">{product.product_name}</td>
        <td className="border p-2">{product.product_unit_price}</td>
        <td className="border p-2">{product.quantity}</td>
        <td className="border p-2">{product.product_total_price}</td>
        <td className="border p-2">
          <button
            onClick={() => handleEditSaleProduct(index)}
            className="bg-yellow-500 text-white p-1 mr-2 rounded"
          >
            Edit
          </button>
          <button
            onClick={() => handleDeleteSaleProduct(index)}
            className="bg-red-500 text-white p-1 rounded"
          >
            Delete
          </button>
        </td>
      </tr>
    ));
  }

  const handleEditeHatecheryIncome = async (income) => {
    // Parse the sale_products_all JSON string
    let saleProducts = [];
    try {
      saleProducts = income.sale_products_all
        ? JSON.parse(income.sale_products_all)
        : [];
    } catch (error) {
      console.log("saleProducts:", saleProducts);
      console.error("Error parsing sale_products_all:", error);
    }

    // Create a properly structured sale object that matches your form's state model
    const mappedSale = {
      id: income.id,
      income_date: income.income_date
        ? income.income_date.split("T")[0]
        : new Date().toISOString().split("T")[0],
      party_no: "",
      serial_no: "",
      chalan: "",
      truck_id: "",
      truck_number: "",
      sale_type: "",
      customer_id: "",
      customer: income.customer_name || "",
      buyer_address: income.customer_address || income.buyer_address || "",
      sale_from: "",
      sale_date: "",

      total_quantity: income.hatchery_income_items
        ? JSON.parse(income.hatchery_income_items).reduce(
            (sum, item) => sum + (item.quantity || 0),
            0
          )
        : 0,

      total_sale_amount: income.total_amount || 0,
      overall_discount: income.discount || 0,
      other_cost: income.additional_cost || 0,
      total_receivable_amount: income.total_receivable_amount, // not available in your API yet

      sale_all_products: income.hatchery_income_items
        ? JSON.parse(income.hatchery_income_items).map((product) => ({
            product_package_id: "", // No package id in API, so blank
            product_package: "", // No package name in API, so blank
            product_name: product.product_name || "",
            expense_type: product.expense_type || "",
            quantity: product.quantity || 0,
            product_unit_price: product.product_unit_price || 0,
            product_total_price: product.total_price || 0,
          }))
        : [],

      product_package_id: "",
      product_package: "",
      quantity: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      product_total_price: 0,

      totalAmount: income.total_receivable_amount || 0,
      payment_amount: 0, // API doesn't have payment amount
      editIndex: null,

      expense_type: "",
      remarks: income.remarks || "",
      product_name: "",
      unit_price: "",
    };

    // Set the initial state
    setNewSale(mappedSale);
    setSearchTerm(income.owner_name || "");
    setSearchTermT(income.truck_number || "");
    setEditSaleId(income.id);
    setIsAdding(false);
    setIsModalOpen(true);

    // Fetch details for all products
    fetchSaleDetails(income.id);

    // Also fetch customer and truck details
    if (income.customer_id) {
      fetchCustomerDetails(income.customer_id);
    }

    if (income.truck_id) {
      fetchTruckDetails(income.truck_id);
    }
  };

  // const handleViewSale = async (sale) => {
  //   // Redirect to the PDF view page with the sale ID
  //   window.open(`/module/sale/${sale.id}`, "_blank");
  // };

  const fetchCustomerDetails = async (customerId) => {
    if (!token) return;

    try {
      const response = await axios.get(`/api/auth/customer?id=${customerId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && response.data.customer) {
        const customer = response.data.customer;
        // Make sure this customer is in the customers array
        if (!customers.some((c) => c.id === customer.id)) {
          setCustomers((prevCustomers) => [...prevCustomers, customer]);
        }
        // Update the searchTerm to show the customer name
        setSearchTerm(customer.owner_name || "");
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

  // Update the fetchSaleDetails function to handle products properly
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
                const productResponse = await axios.get(
                  `/api/auth/product/package_category?id=${product.product_package_id}`,
                  { headers: { Authorization: `Bearer ${token}` } }
                );

                if (productResponse.data && productResponse.data.products) {
                  let productData;
                  if (Array.isArray(productResponse.data.products)) {
                    productData = productResponse.data.products.find(
                      (p) => p.id === parseInt(product.product_package_id)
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
                      product_package: productData.product,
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
          total_receivable_amount: detailedSale.total_receivable_amount || 0,
          overall_discount: detailedSale.overall_discount || 0,
        }));
      }
    } catch (error) {
      console.error("Error fetching sale details:", error);
      setFeedbackMessage("Failed to fetch sale details");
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
          {isBanglaMode ? "হ্যাচারি আয় ব্যবস্থাপনা" : "Hatchery Income Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            <input
              type="date"
              name="sale_date"
              placeholder={
                isBanglaMode ? "তারিখ অনুযায়ী ফিল্টার করুন" : "Filter by Date"
              }
              value={filters.sale_date}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
            <input
              type="text"
              name="customer_organization_name"
              placeholder={
                isBanglaMode
                  ? "ক্রেতার নাম অনুযায়ী ফিল্টার করুন"
                  : "Filter by Buyer Name"
              }
              value={filters.phone}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />
          {canAdd && <button
            onClick={handleAddSale}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "আয় যোগ করুন" : "Add Income"}
          </button>}
        </div>

        {/* Total Hatchery Income Card */}
        <div className="mb-4 w-11/12 max-w-7xl bg-white p-4 shadow-md rounded-lg">
          <div className="flex justify-center items-center space-x-2">
            <h3 className="text-base font-semibold text-gray-700">
              {isBanglaMode ? "মোট হ্যাচারি আয়:" : "Total Hatchery Income:"}
            </h3>
            <p className="text-lg font-bold text-green-600">
              {isBanglaMode
                ? convertToBengaliNumbers(cardTotal.toLocaleString())
                : cardTotal.toLocaleString()}
            </p>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "তারিখ" : "Date"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ক্রেতার নাম" : "Buyer Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ" : "Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                  </th>
                  <th className="py-2 px-4 text-right">
                    {isBanglaMode ? "কার্যক্রম" : "Actions"}
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredSales.map((sale, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {sale?.income_date
                        ? (() => {
                            const raw = String(sale.income_date).replace("T", " ");
                            const [datePart, timePart] = raw.split(" ");
                            const [yr, mo, dy] = datePart.split("-");
                            const monthsEn = ["January","February","March","April","May","June","July","August","September","October","November","December"];
                            const monthsBn = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
                            const monthName = isBanglaMode ? monthsBn[parseInt(mo) - 1] : monthsEn[parseInt(mo) - 1];
                            const day = parseInt(dy);
                            const timeShort = timePart ? timePart.slice(0, 5) : "";
                            if (isBanglaMode) {
                              const bn = ["০","১","২","৩","৪","৫","৬","৭","৮","৯"];
                              const toBn = (n) => String(n).replace(/\d/g, (x) => bn[parseInt(x)]);
                              return `${toBn(day)} ${monthName} ${toBn(yr)}${timeShort ? " " + toBn(timeShort) : ""}`;
                            }
                            return `${day} ${monthName} ${yr}${timeShort ? " " + timeShort : ""}`;
                          })()
                        : isBanglaMode ? "নেই" : "N/A"}
                    </td>

                    <td className="py-2 px-4 text-center">
                      {sale?.customer_name ||
                        (isBanglaMode ? "নেই" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {sale?.total_amount ? (isBanglaMode ? convertToBengaliNumbers(Number(sale.total_amount).toLocaleString()) : Number(sale.total_amount).toLocaleString()) : (isBanglaMode ? "নেই" : "N/A")}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {sale?.created_by_name || (isBanglaMode ? "নেই" : "N/A")}
                    </td>

                    <td className="py-2 px-4 align-middle text-right">
                      {Number(sale?.flag) === 1 ? (
                        <div className="flex items-center justify-center space-x-1">
                          <button title="Edit" className="p-1 text-gray-400 rounded hover:bg-gray-100" disabled>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>
                          <button title="Remove" className="p-1 text-gray-400 rounded hover:bg-gray-100" disabled>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center space-x-1">
                          {canEdit && <button
                            onClick={() => handleEditeHatecheryIncome(sale)}
                            title="Edit"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>}
                          {canDelete && <button
                            onClick={() => handleDeleteSale(sale.id)}
                            title="Remove"
                            className="p-1 text-red-600 rounded hover:bg-red-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>}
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
              className="absolute top-2 right-2 bg-red-500 text-white px-2 py-1 rounded" // Added positioning classes
            >
              x
            </button>
            <h2 className="text-2xl font-bold mb-2 text-center">
              {isAdding
                ? isBanglaMode
                  ? "আয় যোগ করুন"
                  : "Add Income"
                : isBanglaMode
                ? "আয় সম্পাদনা করুন"
                : "Edit Income"}
            </h2>
            {feedbackMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
                {feedbackMessage}
              </div>
            )}
          <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-grow">
  {/* Left side (Customer & Truck ID) */}
  <div className="flex flex-col gap-2 bg-gray-50 p-3 rounded-lg max-h-[300px] overflow-auto">
    {/* Date */}
    <div className="flex items-center gap-2">
      <label htmlFor="income_date" className="w-32 text-sm font-medium text-gray-700">
        {isBanglaMode ? "তারিখ" : "Date"}
      </label>
      <input
        type="date"
        name="income_date"
        id="income_date"
        value={newSale.income_date}
        onChange={handleChangePro}
        className="border px-2 h-9 w-full rounded text-sm"
      />
    </div>

    {/* Buyer Name */}
    <div className="flex items-center gap-2">
      <label className="w-32 text-sm font-medium text-gray-700">
        {isBanglaMode ? "ক্রেতার নাম" : "Buyer Name"}
      </label>
      <input
        type="text"
        name="customer"
        value={newSale.customer}
        onChange={handleChangePro}
        className="border px-2 h-9 w-full rounded text-sm"
        placeholder={isBanglaMode ? "ক্রেতার নাম লিখুন" : "Enter buyer name"}
      />
    </div>

    {/* Buyer Address */}
    <div className="flex items-center gap-2">
      <label className="w-32 text-sm font-medium text-gray-700">
        {isBanglaMode ? "ক্রেতার ঠিকানা" : "Buyer Address"}
      </label>
      <input
        type="text"
        name="buyer_address"
        value={newSale.buyer_address}
        onChange={handleChangePro}
        className="border px-2 h-9 w-full rounded text-sm"
        placeholder={isBanglaMode ? "ক্রেতার ঠিকানা লিখুন" : "Enter buyer address"}
      />
    </div>

    {/* Remarks */}
    <div className="flex items-center gap-2">
      <label className="w-32 text-sm font-medium text-gray-700">
        {isBanglaMode ? "মন্তব্য" : "Remarks"}
      </label>
      <input
        type="text"
        name="remarks"
        value={newSale.remarks}
        onChange={handleChangePro}
        className="border px-2 h-9 w-full rounded text-sm"
        placeholder={isBanglaMode ? "মন্তব্য" : "Remarks"}
      />
    </div>
  </div>

  {/* Right side (Product Fields) */}
  <div className="flex flex-col gap-2 bg-gray-50 p-3 rounded-lg max-h-[300px] overflow-auto">
    {/* Type */}
    <div className="flex items-center gap-2">
      <label className="w-32 text-sm font-medium text-gray-700">
        {isBanglaMode ? "ধরন:" : "Type:"}
      </label>
      <div className="w-full">
        <Select
          value={
            newSale.expense_type
              ? incomeSources
                  .map((source) => ({ value: source, label: source }))
                  .find((option) => option.value === newSale.expense_type)
              : null
          }
          onChange={(selectedOption) =>
            handleChangePro({
              target: {
                name: "expense_type",
                value: selectedOption ? selectedOption.value : "",
              },
            })
          }
          options={incomeSources.map((source) => ({
            value: source,
            label: source,
          }))}
          className="text-sm"
          styles={{
            control: (base) => ({
              ...base,
              minHeight: "36px",
              height: "36px",
              fontSize: "0.875rem",
            }),
          }}
        />
      </div>
    </div>

    {/* Product Name */}
    <div className="flex items-center gap-2">
      <label className="w-32 text-sm font-medium text-gray-700">
        {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
      </label>
      <input
        type="text"
        name="product_name"
        value={newSale.product_name || ""}
        onChange={handleChangePro}
        className="border px-2 h-9 w-full rounded text-sm"
      />
    </div>

    {/* Unit Price */}
    <div className="flex items-center gap-2">
      <label className="w-32 text-sm font-medium text-gray-700">
        {isBanglaMode ? "একক মূল্য" : "Unit Price"}
      </label>
      <MultiLangNumberInput
        name="unit_price"
        value={newSale.unit_price || ""}
        onChange={handleChangePro}
        parentClassName="w-full"
        className="border px-2 h-9 w-full rounded text-sm"
        allowDecimals={true}
        allowNegative={false}
        enabledLanguages={['bn', 'en']}
        preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
      />
    </div>

    {/* Quantity */}
    <div className="flex items-center gap-2">
      <label className="w-32 text-sm font-medium text-gray-700">
        {isBanglaMode ? "পরিমাণ" : "Quantity"}
      </label>
      <MultiLangNumberInput
        name="quantity"
        value={newSale.quantity || ""}
        onChange={handleChangePro}
        parentClassName="w-full"
        className="border px-2 h-9 w-full rounded text-sm"
        allowDecimals={true}
        allowNegative={false}
        enabledLanguages={['bn', 'en']}
        preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
      />
    </div>

    {/* Button */}
    <div className="w-full">
      <button
        type="button"
        onClick={
          newSale.editIndex !== null ? handleUpdateProduct : handleAddProduct
        }
        className={`w-full h-9 text-sm mt-1 rounded ${
          newSale.editIndex !== null ? "bg-green-500" : "bg-blue-500"
        } text-white hover:opacity-90`}
      >
        {newSale.editIndex !== null
          ? isBanglaMode
            ? "আইটেম আপডেট করুন"
            : "Update Item"
          : isBanglaMode
          ? "আইটেম যোগ করুন"
          : "Add Item"}
      </button>
    </div>
  </div>
</form>

            <div className="mt-2">
              <h3 className="text-lg font-semibold mb-2">
                {isBanglaMode ? "নির্বাচিত পণ্য" : "Selected Products"}
              </h3>
             <div className="overflow-x-auto">
  <table className="border w-full mt-1 text-sm">
    <thead>
      <tr className="bg-gray-100 text-left">
        <th className="border p-1.5 w-24 text-left">{isBanglaMode ? "ধরন" : "Type"}</th>
        <th className="border p-1.5 w-32 text-center">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</th>
        <th className="border p-1.5 w-20 text-center">{isBanglaMode ? "একক মূল্য" : "Unit Price"}</th>
        <th className="border p-1.5 w-20 text-center">{isBanglaMode ? "পরিমাণ" : "Quantity"}</th>
        <th className="border p-1.5 w-24 text-center">{isBanglaMode ? "মূল্য" : "Amount"}</th>
        <th className="border p-1.5 w-28 text-right">{isBanglaMode ? "কার্যক্রম" : "Actions"}</th>
      </tr>
    </thead>
    <tbody>
      {newSale.sale_all_products.map((product, index) => (
        <tr key={index}>
          <td className="border p-1.5 text-left">{product.expense_type}</td>
          <td className="border p-1.5 text-center">{product.product_name}</td>
          <td className="border p-1.5 text-center">{product.product_unit_price}</td>
          <td className="border p-1.5 text-center">{product.quantity}</td>
          <td className="border p-1.5 text-center">{product.product_total_price}</td>
          <td className="border p-1.5 whitespace-nowrap text-right">
            <button
              onClick={() => handleEditSaleProduct(index)}
              className="bg-yellow-500 text-white text-xs px-2 py-1 mr-1 rounded"
            >
              {isBanglaMode ? "সম্পাদনা" : "Edit"}
            </button>
            <button
              onClick={() => handleDeleteSaleProduct(index)}
              className="bg-red-500 text-white text-xs px-2 py-1 rounded"
            >
              {isBanglaMode ? "মুছুন" : "Delete"}
            </button>
          </td>
        </tr>
      ))}

      {/* Additional Cost */}
      <tr>
        <td className="border p-1.5" colSpan={3}></td>
        <td className="border p-1.5 font-medium whitespace-nowrap">
          {isBanglaMode ? "অতিরিক্ত খরচ:" : "Additional Cost:"}
        </td>
        <td className="border p-1.5">
          <MultiLangNumberInput
            name="other_cost"
            value={newSale.other_cost}
            onChange={handleChangePro}
            className="border rounded w-full px-2 h-8 text-sm"
            placeholder={isBanglaMode ? "অতিরিক্ত খরচ" : "Additional Cost"}
            allowDecimals={true}
            allowNegative={false}
            enabledLanguages={['bn', 'en']}
            preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
          />
        </td>
        <td></td>
      </tr>

      {/* Total Receivable */}
      <tr>
        <td className="border p-1.5" colSpan={3}></td>
        <td className="border p-1.5 font-medium whitespace-nowrap">
          {isBanglaMode ? "মোট প্রাপ্য পরিমাণ:" : "Total Receivable Amount:"}
        </td>
        <td className="border p-1.5">
          <MultiLangNumberInput
            name="total_receivable_amount"
            value={newSale.total_receivable_amount}
            onChange={handleChangePro}
            className="border rounded w-full px-2 h-8 text-sm"
            placeholder={
              isBanglaMode ? "মোট প্রাপ্য পরিমাণ" : "Total Receivable Amount"
            }
            allowDecimals={true}
            allowNegative={false}
            enabledLanguages={['bn', 'en']}
            preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
          />
        </td>
        <td></td>
      </tr>

      {/* Discount */}
      <tr>
        <td className="border p-1.5" colSpan={3}></td>
        <td className="border p-1.5 font-medium whitespace-nowrap">
          {isBanglaMode ? "ছাড়:" : "Discount:"}
        </td>
        <td className="border p-1.5">
          <MultiLangNumberInput
            name="overall_discount"
            value={newSale.overall_discount}
            onChange={handleChangePro}
            className="border rounded w-full px-2 h-8 text-sm"
            placeholder={isBanglaMode ? "ছাড়" : "Discount"}
            allowDecimals={true}
            allowNegative={false}
            enabledLanguages={['bn', 'en']}
            preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
          />
        </td>
        <td></td>
      </tr>

      {/* Total Payable */}
      <tr>
        <td className="border p-1.5" colSpan={3}></td>
        <td className="border p-1.5 font-medium whitespace-nowrap">
          {isBanglaMode ? "সর্বমোট:" : "Grand Total:"}
        </td>
        <td className="border p-1.5">
          <MultiLangNumberInput
            name="total_payable_amount"
            value={newSale.total_sale_amount}
            onChange={handleChangePro}
            disabled={true}
            readOnly={true}
            className="border rounded w-full px-2 h-8 text-sm bg-gray-100"
            placeholder={
              isBanglaMode ? "মোট প্রদেয় পরিমাণ" : "Total Payable Amount"
            }
            allowDecimals={true}
            allowNegative={false}
            enabledLanguages={['bn', 'en']}
            preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
          />
        </td>
        <td></td>
      </tr>
    </tbody>
  </table>
</div>

            </div>
            {/* Buttons */}
            <div className="flex justify-end p-4 space-x-4 border-t bg-gray-50">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSaveHatheryIncome}
                className="bg-green-500 text-white px-4 py-2 rounded"
              >
                {isAdding
                  ? isBanglaMode
                    ? "সংরক্ষণ করুন"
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

export default HatheryIncome;
