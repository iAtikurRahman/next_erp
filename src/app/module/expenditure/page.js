"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import MultiLangNumberInput from "../../_components/MultiLangNumberInput";
import { useModulePermissions } from "../../_components/PermissionsContext";

const Expenditure = () => {
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("expenditure", "");
  const [userId, setUserId] = useState(null);
  const [cardTotal, setCardTotal] = useState(0);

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
  const [filters, setFilters] = useState({
    type: "",
    start_date: "",
    end_date: "",
    description: "",
  });
  const [newSupproduct, setNewSupproduct] = useState({
    expenditure_date: "",
    other_type: "",
    description: "",
    seller_name: "",
    transportion_cost: "",
    type: "Maintenance",
    bank_id: "",
    customer: "",
    sale_from: "",
    sale_date: "",
    discount: 0,
    total_quantity: 0,
    total_sale_amount: 0,
    sale_all_products: [],
    item_name: "",
    quantity: "",
    product_unit_price: "",
    product_unit_additional_price: "",
    product_total_price: 0,
    totalAmount: 0,
    payment_type: "cash", // Set a default value like "cash"
    payment_amount: 0,
    editIndex: null,
    total_payable_amount: "", //it will be
  });
  // States for sidebar collapse and dark mode sale_date
  const [editSaleId, setEditSaleId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("expenditure_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("expenditure_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [expenditureTypes, setExpenditureTypes] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [allBankList, setAllBankList] = useState([]);
  const [showDropdownCus, setShowDropdownCus] = useState(false);
  const [showDropdownPro, setShowDropdownPro] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  //const [totalCalcualteAmount, setTotalCalcualteAmount] = useState(0);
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

  // Fetch expenditure types from DB ENUM
  useEffect(() => {
    const fetchTypes = async () => {
      if (!token) return;
      try {
        const res = await axios.get("/api/auth/expenditure/types", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data?.success && Array.isArray(res.data.types)) {
          setExpenditureTypes(res.data.types);
        }
      } catch (_) {}
    };
    fetchTypes();
  }, [token]);

  useEffect(() => {
    if (token && currentPage) {
      fetchSupProducts(token, currentPage);
      fetchCardTotalAmount(token);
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
        ...(filters.type && { type: filters.type }),
        ...(filters.start_date && { start_date: filters.start_date }),
        ...(filters.end_date && { end_date: filters.end_date }),
        ...(filters.description && { description: filters.description }),
      };
      const response = await axios.get("/api/auth/expenditure", {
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

  const fetchSupProducts = async (token, currentPage) => {
    setLoading(true);
    try {
      if (showDropdown && showDropdownPro && selectedCustomer) {
      }
      const response = await axios.get("/api/auth/expenditure", {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setSupproducts(response.data.data); // Corrected setCustomers
        setTotalPages(Math.ceil(response.data.data[0]?.total / 10)); // Use response.data.total
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching sup product:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch sup product");
    } finally {
      setLoading(false);
    }
  };

  const handleAddSale = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const todayDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    setNewSupproduct({
      expenditure_date: todayDate,
      other_type: "",
      description: "",
      seller_name: "",
      transportion_cost: "",
      type: "Maintenance",
      bank_id: "",
      customer: "",
      sale_from: "",
      sales_by: "",
      sale_date: "",
      total_quantity: 0,
      total_sale_amount: 0,
      sale_all_products: [],
      item_name: "",
      quantity: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      product_total_price: 0,
      totalAmount: 0,
      payment_type: "cash", // Set a default value like "cash"
      payment_amount: 0,
      editIndex: null,
      discount: 0,
      total_payable_amount: "",
    });
    setIsAdding(true);
    setIsModalOpen(true);
    setSearchTerm("");
    setAllBankList([]);
  };

  const handleEditExpandature = (expandature) => {
    // First, map any customer data
    const customerName =
      expandature.account_name ||
      allBankList.find((c) => c.id === expandature.bank_id)?.account_name ||
      "";
    let expandaturUpdatedDate = expandature.expenditure_date
      ? new Date(
          new Date(expandature.expenditure_date).getTime() -
            new Date().getTimezoneOffset() * 60000
        )
          .toISOString()
          .split("T")[0]
      : "";

    // Create a properly structured sale object

    const mappedSale = {
      id: expandature.id,
      expenditure_date: expandaturUpdatedDate || "",
      other_type: expandature.other_type || "",
      description: expandature.description || "",
      seller_name: expandature.seller_name || "",
      transportion_cost: expandature.transportion_cost || "",
      type: expandature.type || "Maintenance",
      bank_id: expandature.bank_id || "",
      customer: customerName,
      payment_type: String(expandature.payment_type || "").trim().toLowerCase(),
      total_quantity: 0,
      total_sale_amount: Number(expandature.total_item_cost) || 0,
      other_cost: Number(expandature.other_cost) || 0,
      discount: Number(expandature.discount) || 0,
      total_payable_amount: Number(expandature.total_amount) || 0,
      // Initialize with empty array - will be populated by fetchSupproductDetails
      sale_all_products: [],
      item_name: "",
      quantity: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      product_total_price: 0,
      editIndex: null,
    };
    console.log("edit data check", mappedSale);
    // Update search term for customer display
    setSearchTerm(customerName || "");

    // Set the mapped sale data to the form state
    setNewSupproduct(mappedSale);

    // Set the edit mode and fetch details
    setEditSaleId(expandature.id);
    setIsAdding(false);
    setIsModalOpen(true);

    if (String(expandature.payment_type || "").trim().toLowerCase() === "bank") {
      fetchAllBanks(customerName);
    }

    // Fetch and set the expenditure items
    fetchSupproductDetails(expandature.id);
  };

  // Update the handleSaveSale function to properly handle product data
  const handleSaveSale = async () => {
    if (!newSupproduct.sale_all_products.length) {
      setFeedbackMessage("At least one product is required.");
      return;
    }

    setLoading(true);

    try {
      // Calculate total item cost from all products
      const totalItemCost = newSupproduct.sale_all_products.reduce(
        (sum, product) => sum + product.product_total_price,
        0
      );

      // Format expenditure items
      const expenditureItems = newSupproduct.sale_all_products.map(
        (product) => ({
          item_name: product.item_name,
          quantity: Number(product.quantity),
          unit_price: Number(product.product_unit_price),
          total_price: Number(product.product_total_price),
        })
      );

      // Calculate final total amount
      const totalAmount =
        totalItemCost +
        Number(newSupproduct.other_cost || 0) -
        Number(newSupproduct.discount || 0) +
        Number(newSupproduct.transportion_cost || 0);

      // Format the data according to new API requirements
      let expenditureData = {
        id: newSupproduct.id,
        expenditure_date: newSupproduct.expenditure_date,
        type: newSupproduct.type,
        other_type: newSupproduct.other_type,
        total_item_cost: Number(totalItemCost),
        other_cost: Number(newSupproduct.other_cost || 0),
        discount: Number(newSupproduct.discount || 0),
        total_amount: Number(totalAmount),
        payment_type: newSupproduct.payment_type || "cash",
        bank_id: Number(newSupproduct.bank_id),
        description: newSupproduct.description,
        seller_name: newSupproduct.seller_name,
        transportion_cost: newSupproduct.transportion_cost,

        expenditure_items: expenditureItems,
      };

      const url = isAdding
        ? "/api/auth/expenditure"
        : `/api/auth/expenditure?id=${editSaleId}`;
      const method = isAdding ? "post" : "put";

      if (method === "post") {
        // expenditureData.expenditure_date = new Date()
        //   .toISOString()
        //   .split("T")[0];
        expenditureData.updated_by = Number(userId);
        expenditureData.created_by = Number(userId);
      } else {
        expenditureData.updated_by = Number(userId);
      }

      const response = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        data: expenditureData,
      });

      if (response.data.success) {
        await fetchSupProducts(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Expenditure added successfully!"
            : "Expenditure updated successfully!"
        );
        setIsModalOpen(false);
        setEditSaleId(null);
        setIsAdding(false);
      } else {
        setFeedbackMessage(
          response.data.message ||
            "Failed to save expenditure. Please try again."
        );
      }
    } catch (error) {
      console.error("Error saving expenditure:", error);
      setFeedbackMessage(
        `Failed to save expenditure: ${
          error.response?.data?.message || error.message
        }`
      );
    } finally {
      setLoading(false);
    }
  };
  const handleDeleteSale = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    const formData = new FormData();
    formData.append("updated_by", userId);
    try {
      await axios.delete(`/api/auth/expenditure?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        data: formData,
      });

      // Refetch products to ensure latest data
      await fetchSupProducts(token, currentPage);
      setFeedbackMessage("Expenditure deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete Expenditure: ${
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
      const response = await axios.get(`/api/auth/expenditure?id=${saleId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && response.data.data && response.data.data[0]) {
        const detailedSale = response.data.data[0];

        // Parse the expenditure_items string into an array
        const expenditureItems = JSON.parse(detailedSale.expenditure_items);

        // Map the expenditure items to match your table structure
        const mappedProducts = expenditureItems.map((item) => ({
          item_name: item.item_name,
          quantity: item.quantity,
          product_unit_price: item.unit_price,
          product_total_price: item.total_price,
        }));

        setNewSupproduct((prev) => ({
          ...prev,
          type: detailedSale.type,
          other_type: detailedSale.other_type,
          description: detailedSale.description,
          seller_name: detailedSale.seller_name || "",
          payment_type: String(detailedSale.payment_type || "").trim().toLowerCase(),
          bank_id: detailedSale.bank_id,
          sale_all_products: mappedProducts,
          total_sale_amount: Number(detailedSale.total_item_cost),
          other_cost: Number(detailedSale.other_cost),
          discount: Number(detailedSale.discount),
          total_payable_amount: Number(detailedSale.total_amount),
        }));

        if (
          String(detailedSale.payment_type || "").trim().toLowerCase() === "bank"
        ) {
          const bankName =
            detailedSale.account_name ||
            allBankList.find((c) => c.id === detailedSale.bank_id)?.account_name ||
            "";
          setSearchTerm(bankName);
          fetchAllBanks(bankName);
        }
      }
    } catch (error) {
      console.error("Error fetching sale details:", error);
      setFeedbackMessage("Failed to fetch sale details");
    }
  };

  // Translation function for expenditure types
  const translateType = (type) => {
    const translations = {
      "Maintenance": "রক্ষণাবেক্ষণ",
      "Machinery": "যন্ত্রপাতি",
      "Utility Bills": "ইউটিলিটি বিল",
      "Licenses and Permits": "লাইসেন্স এবং অনুমতি",
      "Labor": "শ্রম",
      "Packaging Materials": "প্যাকেজিং উপকরণ",
      "Repairing": "মেরামত",
      "Taxes": "কর",
      "Electricity": "বিদ্যুৎ",
      "Gas": "গ্যাস",
      "Internet": "ইন্টারনেট",
      "Truck Fare": "ট্রাক ভাড়া",
      "Fuel Cost": "জ্বালানি খরচ",
      "Disel Purchase": "ডিজেল ক্রয়",
      "Entertainment": "বিনোদন",
      "Convenience": "সুবিধা",
      "Salary Expense": "বেতন ব্যয়",
      "Festival Bonus": "উৎসব বোনাস",
      "Donation": "দান",
      "Others": "অন্যান্য"
    };
    return translations[type] || type;
  };

  const convertToBengaliNumbers = (text) => {
    if (text === null || text === undefined) return "";
    const bengaliNumbers = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return text.toString().replace(/\d/g, (digit) => bengaliNumbers[Number(digit)]);
  };

  const formatLocalizedNumber = (value) => {
    if (value === null || value === undefined || value === "") return "N/A";
    const num = Number(value);

    if (Number.isNaN(num)) {
      return isBanglaMode ? convertToBengaliNumbers(value) : value;
    }

    const englishStyleNumber = new Intl.NumberFormat("en-GB", {
      maximumFractionDigits: 2,
    }).format(num);

    return isBanglaMode
      ? convertToBengaliNumbers(englishStyleNumber)
      : englishStyleNumber;
  };

  const getLocalizedPaymentType = (paymentType) => {
    if (!paymentType) return "N/A";

    const normalized = paymentType.toLowerCase();
    if (normalized === "cash") return isBanglaMode ? "নগদ" : "Cash";
    if (normalized === "bank") return isBanglaMode ? "ব্যাংক" : "Bank";

    return isBanglaMode ? convertToBengaliNumbers(paymentType) : paymentType;
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };
  const filteredSales = supproducts.filter((expendature) => {
    const { type, start_date, end_date, description } = filters;

    const isValidDate = !isNaN(
      new Date(expendature.expenditure_date).getTime()
    );

    const expenditureDate = new Date(expendature.expenditure_date)
      .toISOString()
      .slice(0, 10);

    // Type filter
    const typeMatch =
      !type || expendature.type.toLowerCase().includes(type.toLowerCase());

    // Date range filter (start date)
    const startDateMatch = !start_date || expenditureDate >= start_date;

    // Date range filter (end date)
    const endDateMatch = !end_date || expenditureDate <= end_date;

    // Description filter
    const descriptionMatch =
      !description ||
      (expendature.description &&
        expendature.description
          .toLowerCase()
          .includes(description.toLowerCase()));

    return (
      typeMatch && isValidDate && startDateMatch && endDateMatch && descriptionMatch
    );
  });

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };
  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };
  const handlePageChange = (page) => {
    sessionStorage.setItem("expenditure_page", page);
    setCurrentPage(page);
    fetchSupProducts(token, page);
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
  const fetchAllBanks = async (accountName = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/account/bank/", {
          params: { account_name: accountName || undefined },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.banks)) {
          setAllBankList(response.data.banks);
        }
      } catch (error) {
        console.error("Error fetching All Bank:", error.message);
      }
    }
  };
  //---------------------------------------------------- for add product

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

  // Update these state management functions
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    setShowDropdownCus(true);
    fetchAllBanks(value);
  };

  const handleSelectBank = (bank) => {
    setSearchTerm(bank.account_name); // Set the visible text in the input
    setNewSupproduct((prevState) => ({
      ...prevState,
      bank_id: bank.id,
      customer: bank.account_name, // Store the customer name
    }));
    setSelectedCustomer(bank); // Store the full customer object if needed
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
    if (showDropdownCus) {
      fetchAllBanks(searchTerm);
    }
  }, [showDropdownCus, searchTerm, token]);

  const handleEditSaleProduct = (index) => {
    const productToEdit = newSupproduct.sale_all_products[index];

    setNewSupproduct({
      ...newSupproduct,
      item_name: productToEdit.item_name,
      product_unit_price: productToEdit.product_unit_price,
      product_unit_additional_price: productToEdit.product_unit_price,
      quantity: productToEdit.quantity,
      product_total_price: productToEdit.product_total_price,
      editIndex: index, // Store index for updating
    });
  };

  const handleUpdateProduct = () => {
    if (newSupproduct.editIndex === null) return;

    const updatedProducts = [...newSupproduct.sale_all_products];
    const newTotalSaleAmount = updatedProducts.reduce(
      (total, product, index) => {
        if (index === newSupproduct.editIndex) {
          // Update the specific product being edited
          return (
            total -
            product.product_total_price +
            Number(newSupproduct.product_unit_additional_price) *
              Number(newSupproduct.quantity)
          );
        }
        return total + product.product_total_price;
      },
      0
    );

    updatedProducts[newSupproduct.editIndex] = {
      item_name: newSupproduct.item_name,
      product_unit_price: Number(newSupproduct.product_unit_additional_price),
      quantity: Number(newSupproduct.quantity),
      product_total_price:
        Number(newSupproduct.product_unit_additional_price) *
        Number(newSupproduct.quantity),
    };

    // Recalculate total payable amount
    const newTotalPayableAmount =
      newTotalSaleAmount -
      (Number(newSupproduct.discount) || 0) +
      (Number(newSupproduct.other_cost) || 0) +
      (Number(newSupproduct.transportion_cost) || 0);

    setNewSupproduct({
      ...newSupproduct,
      sale_all_products: updatedProducts,
      total_sale_amount: newTotalSaleAmount,
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
      total_payable_amount: Math.max(0, newTotalPayableAmount),
      item_name: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      quantity: "",
      product_total_price: "",
      editIndex: null,
    });
  };

  const handleDeleteSaleProduct = (index) => {
    const updatedProducts = newSupproduct.sale_all_products.filter(
      (_, i) => i !== index
    );

    const newTotalSaleAmount = updatedProducts.reduce(
      (total, product) => total + product.product_total_price,
      0
    );

    // Recalculate total payable amount
    const newTotalPayableAmount =
      newTotalSaleAmount -
      (Number(newSupproduct.discount) || 0) +
      (Number(newSupproduct.other_cost) || 0) +
      (Number(newSupproduct.transportion_cost) || 0);

    setNewSupproduct({
      ...newSupproduct,
      sale_all_products: updatedProducts,
      total_sale_amount: newTotalSaleAmount,
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
      total_payable_amount: Math.max(0, newTotalPayableAmount),
    });
  };

  //--------------------------
  const handleChangePro = (e) => {
    const { name, value } = e.target;

    // Pre-fetch banks when payment type changes to bank
    if (name === "payment_type" && value === "bank") {
      fetchAllBanks("");
    }

    setNewSupproduct((prev) => {
      let totalSaleAmount = prev.total_sale_amount || 0;
      let additionalCost =
        name === "other_cost" ? Number(value) : Number(prev.other_cost) || 0;
      let discount =
        name === "discount" ? Number(value) : Number(prev.discount) || 0;
      let transportion_cost =
        name === "transportion_cost"
          ? Number(value)
          : Number(prev.transportion_cost) || 0;

      // Calculate new total payable amount: total_sale_amount - discount + other_cost
      const newTotalPayableAmount =
        totalSaleAmount - discount + additionalCost + transportion_cost;

      console.log("Calculation details:", {
        totalSaleAmount,
        additionalCost,
        discount,
        newTotalPayableAmount,
        newTotalPayableAmount,
        value,
      });

      return {
        ...prev,
        [name]: value,
        total_payable_amount: Math.max(0, newTotalPayableAmount),
      };
    });
  };

  // Update handleAddProduct to use the same calculation
  const handleAddProduct = () => {
    if (
      !newSupproduct.item_name ||
      !newSupproduct.product_unit_additional_price ||
      !newSupproduct.quantity
    ) {
      alert("Please fill in all product details before adding.");
      return;
    }

    const quantity = Number(newSupproduct.quantity);
    const product_unit_additional_price = Number(
      newSupproduct.product_unit_additional_price
    );

    const product = {
      item_name: newSupproduct.item_name,
      product_unit_price: product_unit_additional_price,
      quantity: quantity,
      product_total_price: product_unit_additional_price * quantity,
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
    const newTotalPayableAmount =
      newTotalSaleAmount -
      (Number(newSupproduct.discount) || 0) +
      (Number(newSupproduct.other_cost) || 0) +
      (Number(newSupproduct.transportion_cost) || 0);

    setNewSupproduct({
      ...newSupproduct,
      sale_all_products: updatedProducts,
      total_sale_amount: newTotalSaleAmount,
      total_quantity: updatedProducts.reduce(
        (total, product) => total + product.quantity,
        0
      ),
      total_payable_amount: Math.max(0, newTotalPayableAmount),
      item_name: "",
      product_unit_price: "",
      product_unit_additional_price: "",
      quantity: "",
      product_total_price: "",
      editIndex: null,
    });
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
          {isBanglaMode ? "খরচ ব্যবস্থাপনা" : "Expenditure Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}
        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <select
            name="type"
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            value={filters.type}
            onChange={handleFilterChange}
          >
            <option value="">
              {isBanglaMode ? "ধরন অনুযায়ী ফিল্টার করুন" : "Filter by Type"}
            </option>
            {expenditureTypes.map((type) => (
              <option key={type} value={type}>
                {isBanglaMode ? translateType(type) : type}
              </option>
            ))}
          </select>

          <input
            type="date"
            name="start_date"
            placeholder={
              isBanglaMode ? "শুরু তারিখ" : "Start Date"
            }
            value={filters.start_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />

          <input
            type="date"
            name="end_date"
            placeholder={
              isBanglaMode ? "শেষ তারিখ" : "End Date"
            }
            value={filters.end_date}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />

          <input
            type="text"
            name="description"
            placeholder={
              isBanglaMode ? "বর্ণনা অনুযায়ী ফিল্টার করুন" : "Filter by Description"
            }
            value={filters.description}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />

          <button
            onClick={handleAddSale}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "ব্যয় যোগ করুন" : "Add Expenditure"}
          </button>
        </div>

        {/* Total Expenditure Card */}
        <div className="mb-4 w-11/12 max-w-7xl bg-white p-4 shadow-md rounded-lg">
          <div className="flex justify-center items-center space-x-2">
            <h3 className="text-base font-semibold text-gray-700">
              {isBanglaMode ? "মোট ব্যয়:" : "Total Expenditure:"}
            </h3>
            <p className="text-lg font-bold text-red-600">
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
                    {isBanglaMode ? "ব্যয় ধরন" : "Cost Type"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বিক্রেতার নাম" : "Seller Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পেমেন্ট" : "Payment"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ" : "Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বর্ণনা" : "Description"}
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
                {filteredSales.map((expandature, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {expandature?.expenditure_date
                        ? new Date(
                            expandature.expenditure_date
                          ).toLocaleDateString(isBanglaMode ? "bn-BD" : "en-GB", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })
                        : "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">{expandature?.type || "N/A"}</td>
                    <td className="py-2 px-4 text-center">{expandature?.seller_name || "-"}</td>
                    <td className="py-2 px-4 text-center">
                      {getLocalizedPaymentType(expandature?.payment_type)}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {formatLocalizedNumber(expandature?.total_amount)}
                    </td>
                    <td className="py-2 px-4 text-center">{expandature?.description}</td>
                    <td className="py-2 px-4 text-center">{expandature?.created_by_name || "N/A"}</td>
                    <td className="py-2 px-4 text-right">
                      {expandature?.flag === 1 ? (
                        <div className="flex justify-center space-x-1">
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
                          <button title="View" className="p-1 text-gray-400 rounded hover:bg-gray-100" disabled>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                              <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-center space-x-1">
                          {canEdit && <button
                            onClick={() => handleEditExpandature(expandature)}
                            title="Edit"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>}
                          {canDelete && <button
                            onClick={() => handleDeleteSale(expandature.id)}
                            title="Remove"
                            className="p-1 text-red-600 rounded hover:bg-red-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>}
                          <button
                            onClick={() => window.open(`/module/report/expendeture_report/view/${expandature.expenditure_id || expandature.id}`, "_blank")}
                            title="View"
                            className="p-1 text-blue-600 rounded hover:bg-blue-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                              <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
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
          <div className="bg-white rounded-lg shadow-lg w-full h-full max-h-screen overflow-y-auto flex flex-col p-4">
            {/* Header with close button */}
            <div className="flex justify-between items-center mb-2 relative">
              <h2 className="text-2xl font-bold text-center w-full">
                {isBanglaMode
                  ? isAdding
                    ? "ব্যয় যোগ করুন"
                    : "ব্যয় সম্পাদনা করুন"
                  : isAdding
                  ? "Add Expenditure"
                  : "Edit Expenditure"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute top-0 right-0 bg-red-500 text-white px-4 py-2 rounded"
              >
                x
              </button>
            </div>

            {/* Content area */}
            <div className="flex-grow overflow-y-auto">
              <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left Side */}
                <div className="bg-gray-50 p-3 rounded-lg space-y-3">
                  {/* Expenditure Date */}
                  <div className="flex items-center gap-2">
                    <label className="w-32 shrink-0 text-sm text-gray-700">
                      {isBanglaMode ? "ব্যয় তারিখ" : "Expenditure Date"}
                    </label>
                    <input
                      type="date"
                      name="expenditure_date"
                      value={
                        newSupproduct.expenditure_date
                          ? new Date(newSupproduct.expenditure_date)
                              .toISOString()
                              .split("T")[0]
                          : ""
                      }
                      onChange={handleChangePro}
                      className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                    />
                  </div>

                  {/* Type */}
                  <div className="flex items-center gap-2">
                    <label className="w-32 shrink-0 text-sm text-gray-700">
                      {isBanglaMode ? "ধরন" : "Type"}
                    </label>
                    <select
                      name="type"
                      onChange={handleChangePro}
                      value={newSupproduct.type}
                      className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                    >
                      <option value="">
                        {isBanglaMode ? "একটি নির্বাচন করুন" : "Select One"}
                      </option>
                      {expenditureTypes.map((type) => (
                        <option key={type} value={type}>
                          {isBanglaMode ? translateType(type) : type}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Other Type */}
                  {newSupproduct.type === "Others" && (
                    <div className="flex items-center gap-2">
                      <label className="w-32 shrink-0 text-sm text-gray-700">
                        {isBanglaMode ? "অন্যান্য ধরন" : "Other Type"}
                      </label>
                      <input
                        type="text"
                        name="other_type"
                        value={newSupproduct.other_type}
                        onChange={handleChangePro}
                        placeholder={
                          isBanglaMode
                            ? "অন্যান্য ধরন লিখুন"
                            : "Enter Other Type"
                        }
                        className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                      />
                    </div>
                  )}

                  {/* Payment Type */}
                  <div className="flex items-center gap-2">
                    <label className="w-32 shrink-0 text-sm text-gray-700">
                      {isBanglaMode ? "পেমেন্ট ধরন" : "Payment Type"}
                    </label>
                    <select
                      name="payment_type"
                      onChange={handleChangePro}
                      value={String(newSupproduct.payment_type || "").trim().toLowerCase()}
                      className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                    >
                      <option value="">
                        {isBanglaMode ? "একটি নির্বাচন করুন" : "Select One"}
                      </option>
                      <option value="cash">
                        {isBanglaMode ? "নগদ" : "Cash"}
                      </option>
                      <option value="bank">
                        {isBanglaMode ? "ব্যাংক" : "Bank"}
                      </option>
                    </select>
                  </div>

                  {/* Bank Search (if bank) */}
                  {String(newSupproduct.payment_type || "").trim().toLowerCase() === "bank" && (
                    <div className="relative flex items-center gap-2 customer-dropdown">
                      <label className="w-32 shrink-0 text-sm text-gray-700">
                        {isBanglaMode ? "ব্যাংক" : "Bank"}
                      </label>
                      <div className="w-full relative">
                        <input
                          type="text"
                          name="customer_search"
                          value={searchTerm}
                          onChange={handleSearchChange}
                          onFocus={() => {
                            setShowDropdownCus(true);
                            fetchAllBanks(searchTerm);
                          }}
                          placeholder={
                            isBanglaMode ? "ব্যাংক খুঁজুন..." : "Search Bank..."
                          }
                          className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                        />
                        {showDropdownCus && (
                          <ul className="absolute w-full border bg-white z-10 max-h-40 overflow-y-auto rounded shadow-md">
                            {allBankList.length > 0 ? allBankList.map((bank) => (
                              <li
                                key={bank.id}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelectBank(bank);
                                }}
                                className="p-2 hover:bg-gray-100 cursor-pointer text-sm"
                              >
                                {bank.account_name}
                                {bank.branch_name && ` - ${bank.branch_name}`}
                              </li>
                            )) : (
                              <li className="p-2 text-gray-400 text-sm">
                                {isBanglaMode ? "কোনো ব্যাংক পাওয়া যায়নি" : "No banks found"}
                              </li>
                            )}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Seller Name */}
                  <div className="flex items-center gap-2">
                    <label className="w-32 shrink-0 text-sm text-gray-700">
                      {isBanglaMode ? "বিক্রেতার নাম" : "Seller Name"}
                    </label>
                    <input
                      type="text"
                      name="seller_name"
                      value={newSupproduct.seller_name}
                      onChange={handleChangePro}
                      placeholder={
                        isBanglaMode ? "বিক্রেতার নাম লিখুন" : "Enter Seller Name"
                      }
                      className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                      required
                    />
                  </div>

                  {/* Description */}
                  <div className="flex items-center gap-2">
                    <label className="w-32 shrink-0 text-sm text-gray-700">
                      {isBanglaMode ? "বিবরণ" : "Description"}
                    </label>
                    <input
                      type="text"
                      name="description"
                      value={newSupproduct.description}
                      onChange={handleChangePro}
                      placeholder={
                        isBanglaMode ? "বিবরণ লিখুন" : "Enter Description"
                      }
                      className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                    />
                  </div>
                </div>

                {/* Right Side */}
                <div className="bg-gray-50 p-3 rounded-lg space-y-3">
                  {/* Item Name */}
                  <div className="flex items-center gap-2">
                    <label className="w-32 shrink-0 text-sm text-gray-700">
                      {isBanglaMode ? "পণ্যের নাম" : "Item Name"}
                    </label>
                    <input
                      type="text"
                      name="item_name"
                      value={newSupproduct.item_name}
                      onChange={handleChangePro}
                      className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                    />
                  </div>

                  {/* Sale Rate */}
                  <div className="flex items-center gap-2">
                    <label className="w-32 shrink-0 text-sm text-gray-700">
                      {isBanglaMode ? "বিক্রয় মূল্য" : "Sale Rate"}
                    </label>
                    <MultiLangNumberInput
                      name="product_unit_additional_price"
                      value={newSupproduct.product_unit_additional_price}
                      onChange={handleChangePro}
                      parentClassName="w-full"
                      className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                      allowDecimals={true}
                      allowNegative={false}
                      enabledLanguages={['bn', 'en']}
                      preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                    />
                  </div>

                  {/* Quantity */}
                  <div className="flex items-center gap-2">
                    <label className="w-32 shrink-0 text-sm text-gray-700">
                      {isBanglaMode ? "পরিমাণ" : "Quantity"}
                    </label>
                    <MultiLangNumberInput
                      name="quantity"
                      value={newSupproduct.quantity}
                      onChange={handleChangePro}
                      parentClassName="w-full"
                      className="border border-gray-300 rounded h-9 px-2 text-sm w-full"
                      allowDecimals={true}
                      allowNegative={false}
                      enabledLanguages={['bn', 'en']}
                      preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                    />
                  </div>

                  {/* Action Button */}
                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={
                        newSupproduct.editIndex !== null
                          ? handleUpdateProduct
                          : handleAddProduct
                      }
                      className={`h-9 px-4 rounded text-sm text-white ${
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

              {/* Table section */}
              <div className="mt-2">
                <h3 className="text-lg font-semibold mb-2">
                  {isBanglaMode ? "নির্বাচিত পণ্যসমূহ" : "Selected Products"}
                </h3>

                <div className="overflow-x-auto">
                  <table className="w-full border text-sm">
                    <thead>
                      <tr className="bg-gray-100">
                        {[
                          "item_name",
                          "quantity",
                          "rate",
                          "total",
                          "action",
                        ].map((col, i) => (
                          <th key={i} className="border p-1.5">
                            {isBanglaMode
                              ? col === "item_name"
                                ? "পণ্যের নাম"
                                : col === "quantity"
                                ? "পরিমাণ"
                                : col === "rate"
                                ? "দর"
                                : col === "total"
                                ? "মোট মূল্য"
                                : "অ্যাকশন"
                              : col === "item_name"
                              ? "Item Name"
                              : col === "quantity"
                              ? "Quantity"
                              : col === "rate"
                              ? "Rate"
                              : col === "total"
                              ? "Total Price"
                              : "Actions"}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {newSupproduct.sale_all_products.map((product, index) => (
                        <tr key={index}>
                          <td className="border p-1.5 text-left">{product.item_name}</td>
                          <td className="border p-1.5 text-center">
                            {formatLocalizedNumber(product.quantity)}
                          </td>
                          <td className="border p-1.5 text-center">
                            {formatLocalizedNumber(product.product_unit_price)}
                          </td>
                          <td className="border p-1.5 text-center">
                            {formatLocalizedNumber(product.product_total_price)}
                          </td>
                          <td className="border p-1.5 flex flex-wrap gap-1 justify-center text-right">
                            <button
                              onClick={() => handleEditSaleProduct(index)}
                              className="bg-yellow-500 text-white px-2 py-0.5 rounded text-xs"
                            >
                              {isBanglaMode ? "সম্পাদনা" : "Edit"}
                            </button>
                            <button
                              onClick={() => handleDeleteSaleProduct(index)}
                              className="bg-red-500 text-white px-2 py-0.5 rounded text-xs"
                            >
                              {isBanglaMode ? "মুছুন" : "Delete"}
                            </button>
                          </td>
                        </tr>
                      ))}

                      {/* Additional Cost */}
                      <tr>
                        <td className="border p-1.5"></td>
                        <td className="border p-1.5"></td>
                        <td className="border p-1.5 font-medium text-right">
                          {isBanglaMode ? "অতিরিক্ত খরচ:" : "Additional Cost:"}
                        </td>
                        <td className="border p-1.5">
                          <MultiLangNumberInput
                            name="other_cost"
                            value={newSupproduct.other_cost}
                            onChange={handleChangePro}
                            className="border rounded h-8 px-2 w-full"
                            placeholder={
                              isBanglaMode
                                ? "অতিরিক্ত খরচ লিখুন"
                                : "Additional Cost"
                            }
                            allowDecimals={true}
                            allowNegative={false}
                            enabledLanguages={['bn', 'en']}
                            preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                          />
                        </td>
                        <td className="border p-1.5"></td>
                      </tr>

                      {/* Transportation Cost */}
                      <tr>
                        <td className="border p-1.5"></td>
                        <td className="border p-1.5"></td>
                        <td className="border p-1.5 font-medium text-right">
                          {isBanglaMode
                            ? "পরিবহন খরচ:"
                            : "Transportation Cost:"}
                        </td>
                        <td className="border p-1.5">
                          <MultiLangNumberInput
                            name="transportion_cost"
                            value={newSupproduct.transportion_cost}
                            onChange={handleChangePro}
                            className="border rounded h-8 px-2 w-full"
                            placeholder={
                              isBanglaMode
                                ? "পরিবহন খরচ লিখুন"
                                : "Enter Transportation Cost"
                            }
                            allowDecimals={true}
                            allowNegative={false}
                            enabledLanguages={['bn', 'en']}
                            preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                          />
                        </td>
                        <td className="border p-1.5"></td>
                      </tr>

                      {/* Discount */}
                      <tr>
                        <td className="border p-1.5"></td>
                        <td className="border p-1.5"></td>
                        <td className="border p-1.5 font-medium text-right">
                          {isBanglaMode ? "ডিসকাউন্ট:" : "Discount:"}
                        </td>
                        <td className="border p-1.5">
                          <MultiLangNumberInput
                            name="discount"
                            value={newSupproduct.discount}
                            onChange={handleChangePro}
                            className="border rounded h-8 px-2 w-full"
                            placeholder={
                              isBanglaMode ? "ডিসকাউন্ট লিখুন" : "Discount"
                            }
                            allowDecimals={true}
                            allowNegative={false}
                            enabledLanguages={['bn', 'en']}
                            preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                          />
                        </td>
                        <td className="border p-1.5"></td>
                      </tr>

                      {/* Total Payable Amount */}
                      <tr className="bg-blue-50">
                        <td className="border p-1.5 text-left"></td>
                        <td className="border p-1.5 text-center"></td>
                        <td className="border p-1.5 font-bold text-right">
                          {isBanglaMode
                            ? "মোট পরিশোধযোগ্য পরিমাণ:"
                            : "Total Payable Amount:"}
                        </td>
                        <td className="border p-1.5 bg-blue-200 font-bold text-lg text-center">
                          {(() => {
                            const productsTotal =
                              newSupproduct.sale_all_products.reduce(
                                (sum, product) =>
                                  sum +
                                  (parseFloat(product.product_total_price) ||
                                    0),
                                0
                              );
                            const additionalCost =
                              parseFloat(newSupproduct.other_cost) || 0;
                            const transportCost =
                              parseFloat(newSupproduct.transportion_cost) || 0;
                            const discount =
                              parseFloat(newSupproduct.discount) || 0;
                            return (
                              productsTotal +
                              additionalCost +
                              transportCost -
                              discount
                            ).toFixed(2);
                          })()}
                        </td>
                        <td className="border p-1.5 text-right"></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Footer buttons */}
            <div className="flex justify-end mt-6 space-x-4 pt-4 border-t">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-6 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
              </button>
              <button
                onClick={handleSaveSale}
                className="bg-green-500 text-white px-6 py-2 rounded"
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
      )}{" "}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default Expenditure;
