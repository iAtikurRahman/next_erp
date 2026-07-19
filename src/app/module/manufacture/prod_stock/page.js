"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import CompanyHeader from "../../../_components/CompanyHeader";
import MultiLangNumberInput from "../../../_components/MultiLangNumberInput";
import { getLocalStorage } from "../../../_utils/localStorage";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const ProductionStock = () => {
  const [products, setProducts] = useState([]);
  const [supplyProductNameList, setsupplyProductNameList] = useState([]);
  const [filters, setFilters] = useState({
    production_date: "",
    production_date_end: "",
    chalan: "",
    product_name: "",
  });
  const [newProduct, setNewProduct] = useState({
    production_date: "",
    production_chalan: "",
    factory_id: "",
    supply_warehouse_id: "",
    supply_product_id: "",
    supply_product_quantity: "",
    bags_count: "",
    weight_per_bag: "", // Product weight per bag
    remarks: "",
    updated_by: "",
    created_by: "",
    production_all_products: [], // Array to store multiple products with bags
    // Form state for adding individual products
    product_package_id: "",
    product_unit_price: "",
    product_total_price: 0,
    warehouse_id: "",
    total_quantity: 0,
    total_production_amount: 0,
    editIndex: null,
  });
  // States for sidebar collapse and dark mode
  const [newChalan, setNewChalan] = useState(null);
  const [editProductId, setEditProductId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("manufacture_prod_stock_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("manufacture_prod_stock_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("manufacture", "prod_stock");
  const [userId, setUserId] = useState(null);
  const [factories, setFactories] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [requiredFildMessage, setRequiredFildMessage] = useState("");
  const [validationErrors, setValidationErrors] = useState({});

  // Translation function for Bengali numbers
  const convertToBengaliNumbers = (number) => {
    if (number === null || number === undefined || number === '') return '';
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return number.toString().replace(/\d/g, digit => bengaliDigits[digit]);
  };

  const formatReadableDate = (dateValue) => {
    if (!dateValue) return isBanglaMode ? "অনুপলব্ধ" : "N/A";

    const datePart = String(dateValue).split("T")[0].split(" ")[0];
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
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [isEditLoading, setIsEditLoading] = useState(false);
  const [fieldUpdateStatus, setFieldUpdateStatus] = useState("");
  const [warehouseDetails, setWarehouseDetails] = useState(null);
  const [availableWeights, setAvailableWeights] = useState([]);
  const [selectedWeight, setSelectedWeight] = useState(null);
  const [showWeightDropdown, setShowWeightDropdown] = useState(false);
  const [warehouseBagsInfo, setWarehouseBagsInfo] = useState({});

  // State to track if component is mounted (client-side)
  const [isMounted, setIsMounted] = useState(false);

  // Fix: Properly create the ref
  const dateInputRef = useRef(null);

  useEffect(() => {
    // Set mounted to true and run only in the client
    setIsMounted(true);

    // Only access localStorage after component is mounted (client-side)
    if (typeof window !== "undefined") {
      const savedBarMode = localStorage.getItem("isBarMode") === "true";
      const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
      const savedUserId = localStorage.getItem("user_id");
      setIsBarMode(savedBarMode);
      setIsBanglaMode(savedBanglaMode);
      setUserId(savedUserId);
    }
  }, []);

  // Remove empty if statement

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
      fetchProducts();
      fetchFactories(token);
      fetchWarehouses(token);
      fetchProductCats();
    }
  }, [token, currentPage]);

  const fetchProductCats = async (searchTerm = "") => {
    if (token && newProduct.supply_warehouse_id) {
      setLoadingProducts(true);
      try {
        const response = await axios.get("/api/auth/supplier/product_cat/", {
          params: {
            page: 1,
            flag: 1,
            name: searchTerm,
            warehouse_id: newProduct.supply_warehouse_id,
          },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.products)) {
          setsupplyProductNameList(response.data.products);
        }
      } catch (error) {
        console.error("Error fetching products:", error);
        setFeedbackMessage("Failed to fetch products");
      } finally {
        setLoadingProducts(false);
      }
    }
  };

  useEffect(() => {
    if (newProduct.supply_warehouse_id) {
      fetchProductCats();
      // Also reset the product selection when warehouse changes
      setNewProduct((prev) => ({
        ...prev,
        supply_product_id: "",
        supply_product_quantity: "",
      }));
    }
  }, [newProduct.supply_warehouse_id]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      // Build params object, only including non-empty values
      const params = { page: currentPage };

      if (filters.production_date) {
        params.production_date = filters.production_date;
      }

      if (filters.production_date_end) {
        params.production_date_end = filters.production_date_end;
      }

      if (filters.chalan && filters.chalan.trim() !== "") {
        params.chalan = filters.chalan;
      }

      if (filters.product_name && filters.product_name.trim() !== "") {
        params.product_name = filters.product_name;
      }

      const response = await axios.get("/api/auth/stock/prod_stock", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.productions)) {
        setProducts(response.data.productions);
        setNewChalan(response.data.chalan);
        // Handle case where there might be no results or no total property
        const totalCount = response.data.productions[0]?.total || 0;
        setTotalPages(Math.ceil(totalCount / 10) || 1);
      } else {
        console.warn("Unexpected response format");
        setProducts([]);
        setTotalPages(1);
      }
    } catch (error) {
      console.error("Error fetching products:", error);
      setFeedbackMessage(
        `Failed to fetch products: ${error.response?.data?.message || error.message
        }`
      );
      setProducts([]);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  };

  // Fetch factories from API
  const fetchFactories = async (token) => {
    try {
      const response = await axios.get("/api/auth/supplier/factory", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.data && Array.isArray(response.data.data)) {
        setFactories(response.data.data);
      } else {
        console.warn("Unexpected factory data format");
      }
    } catch (error) {
      console.error("Error fetching factories:", error);
      setFeedbackMessage("Failed to fetch factories");
    }
  };

  // Fetch factories from API
  const fetchWarehouses = async (token) => {
    try {
      const response = await axios.get(
        "/api/auth/administration/warehouse?action=warehouses",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && Array.isArray(response.data.data)) {
        setWarehouses(response.data.data);
      } else {
        console.warn("Unexpected factory data format");
      }
    } catch (error) {
      console.error("Error fetching factories:", error);
      setFeedbackMessage("Failed to fetch factories");
    }
  };

  // Fetch detailed warehouse information including stock summary
  const fetchWarehouseDetails = async (warehouseId, token) => {
    try {
      const response = await axios.get(
        `/api/auth/administration/warehouse?action=warehouse_details&warehouse_id=${warehouseId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        setWarehouseDetails(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching warehouse details:", error);
      // Set basic warehouse details from existing data if API fails
      const warehouse = warehouses.find((w) => w.id === parseInt(warehouseId));
      if (warehouse) {
        setWarehouseDetails({
          warehouse_name: warehouse.warehouse_name,
          total_products: 0,
          total_stock_value: 0,
          last_updated: new Date().toISOString(),
        });
      }
    }
  };

  // Fetch available bag weights for a specific supply product and warehouse
  const fetchAvailableWeights = async (supplyProductId, warehouseId) => {
    if (!supplyProductId || !warehouseId || !token) return [];

    try {
      setLoadingProducts(true);
      const response = await axios.get("/api/auth/supplier/available_weights", {
        params: {
          supply_product_id: supplyProductId,
          warehouse_id: warehouseId,
        },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && response.data.success) {
        const weights = response.data.data.available_weights || [];
        setAvailableWeights(weights);

        return weights;
      } else {
        setAvailableWeights([]);
        return [];
      }
    } catch (error) {
      console.error("Error fetching available weights:", error);
      setAvailableWeights([]);
      setFeedbackMessage("Failed to fetch available bag weights");
      return [];
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleAddProduct = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const todayDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    setNewProduct({
      production_date: todayDate,
      production_chalan: "",
      factory_id: "",
      supply_warehouse_id: "",
      supply_product_id: "",
      supply_product_quantity: "",
      bags_count: "",
      weight_per_bag: "",
      remarks: "",
      updated_by: "",
      created_by: "",
      production_all_products: [],
      product_package_id: "",
      product_unit_price: "",
      product_total_price: 0,
      warehouse_id: "",
      total_quantity: 0,
      total_production_amount: 0,
      editIndex: null,
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = async (e) => {
    const { name, value } = e.target;

    setNewProduct((prev) => {
      return {
        ...prev,
        [name]: value,
      };
    });

    // If warehouse changed, fetch products for that warehouse
    if (name === "supply_warehouse_id") {
      setFieldUpdateStatus(
        isBanglaMode ? "গুদাম পরিবর্তন হচ্ছে..." : "Updating warehouse..."
      );
      await fetchProductCats();
      if (value) {
        await fetchWarehouseDetails(value, token);
      } else {
        setWarehouseDetails(null);
        setAvailableWeights([]);
        setSelectedWeight(null);
        setWarehouseBagsInfo({});
      }

      // Only reset product selection when warehouse changes if not editing
      if (newProduct.editIndex === null) {
        setNewProduct((prev) => ({
          ...prev,
          supply_product_id: "",
          supply_product_quantity: "",
          weight_per_bag: "",
          bags_count: "",
          bag_weight: "",
          total_bag_weight: "",
          total_product_weight: "",
        }));
      }

      // Clear any existing validation errors
      setValidationErrors({});
      setRequiredFildMessage("");
      setFieldUpdateStatus(
        isBanglaMode ? "গুদাম আপডেট সম্পন্ন" : "Warehouse updated"
      );
    }

    // If product changed, fetch available weights for the selected warehouse
    if (name === "supply_product_id") {
      // Clear validation errors and show loading
      setValidationErrors({});
      setRequiredFildMessage("");
      setFieldUpdateStatus(
        isBanglaMode
          ? "পণ্য নির্বাচন আপডেট হচ্ছে..."
          : "Updating product selection..."
      );

      // Only fetch weights and auto-fill if not in edit mode
      if (newProduct.editIndex === null) {
        let fetchedWeights = [];
        // Fetch available weights for new product selection
        if (value && newProduct.supply_warehouse_id) {
          fetchedWeights =
            (await fetchAvailableWeights(value, newProduct.supply_warehouse_id)) ||
            [];
        } else {
          setAvailableWeights([]);
          setSelectedWeight(null);
          setWarehouseBagsInfo({});
        }

        // Auto-fill weight_per_bag from selected product
        const selectedProduct = supplyProductNameList.find(
          (p) => p.id === parseInt(value)
        );
        const autoFillWeight = selectedProduct?.weight_per_bag || "";

        const defaultWeightInfo =
          fetchedWeights.find(
            (w) =>
              Math.abs(
                parseFloat(w.weight_per_bag || 0) - parseFloat(autoFillWeight || 0)
              ) < 0.01
          ) || fetchedWeights[0] || null;

        if (defaultWeightInfo) {
          setSelectedWeight(defaultWeightInfo);
          setWarehouseBagsInfo(defaultWeightInfo);
        } else {
          setSelectedWeight(null);
          setWarehouseBagsInfo({});
        }

        const resolvedWeight =
          defaultWeightInfo?.weight_per_bag !== undefined &&
            defaultWeightInfo?.weight_per_bag !== null
            ? defaultWeightInfo.weight_per_bag
            : autoFillWeight;

        // Reset bags and auto-fill weight when changing product
        setNewProduct((prev) => ({
          ...prev,
          bags_count: "",
          weight_per_bag: resolvedWeight ? String(resolvedWeight) : "",
          supply_product_quantity: "",
        }));
      } else {
        // In edit mode, only fetch weights if product actually changed
        const currentProductId = newProduct.supply_product_id;
        if (
          value !== currentProductId &&
          value &&
          newProduct.supply_warehouse_id
        ) {
          await fetchAvailableWeights(value, newProduct.supply_warehouse_id);
        }
      }

      setTimeout(() => setFieldUpdateStatus(""), 1500);
    }

    // If weight per bag is selected, update available bags count
    if (name === "weight_per_bag" && value) {
      let selectedWeightInfo = availableWeights.find(
        (w) => Math.abs(parseFloat(w.weight_per_bag) - parseFloat(value)) < 0.01
      );

      // If weight not found in available weights, create it (especially important in edit mode)
      if (!selectedWeightInfo) {
        selectedWeightInfo = {
          weight_per_bag: parseFloat(value),
          total_quantity:
            newProduct.editIndex !== null
              ? parseFloat(newProduct.supply_product_quantity || 0)
              : 0,
          total_bags:
            newProduct.editIndex !== null
              ? parseInt(newProduct.bags_count || 0)
              : 100,
          max_bags_available:
            newProduct.editIndex !== null
              ? parseInt(newProduct.bags_count || 0) + 100
              : 100,
          display_text: `${value}kg ${newProduct.editIndex !== null ? "(Current Edit)" : "(Manual)"
            }`,
        };

        // Add to available weights
        setAvailableWeights((prev) => {
          const exists = prev.some(
            (w) =>
              Math.abs(parseFloat(w.weight_per_bag) - parseFloat(value)) < 0.01
          );
          if (!exists) {
            return [...prev, selectedWeightInfo];
          }
          return prev;
        });
      }

      if (selectedWeightInfo) {
        setSelectedWeight(selectedWeightInfo);
        setWarehouseBagsInfo(selectedWeightInfo);

        // Handle form updates based on mode
        if (newProduct.editIndex === null) {
          // Adding new product - reset bags and quantity
          setNewProduct((prev) => ({
            ...prev,
            weight_per_bag: value,
            bags_count: "",
            supply_product_quantity: "",
          }));
        } else {
          // Editing existing product - recalculate quantity with current bags
          setNewProduct((prev) => {
            const currentBags = parseFloat(prev.bags_count || 0);
            const newQuantity = currentBags * parseFloat(value);

            return {
              ...prev,
              weight_per_bag: value,
              supply_product_quantity:
                newQuantity > 0
                  ? newQuantity.toString()
                  : prev.supply_product_quantity,
            };
          });
        }
      } else {
      }
    }

    // Enhanced validation for quantity-related fields
    if (name === "bags_count" || name === "weight_per_bag") {
      setValidationErrors({});
      setRequiredFildMessage("");

      // Enhanced bag count validation against available stock
      if (name === "bags_count" && value && selectedWeight) {
        const requestedBags = parseInt(value);
        let availableBags =
          selectedWeight.total_bags || selectedWeight.max_bags_available || 0;

        // If we're editing, add back the bags from the current item being edited
        if (newProduct.editIndex !== null) {
          const currentEditingProduct = (newProduct.production_all_products ||
            [])[newProduct.editIndex];
          if (
            currentEditingProduct &&
            currentEditingProduct.supply_product_id ===
            newProduct.supply_product_id &&
            Math.abs(
              parseFloat(currentEditingProduct.weight_per_bag || 0) -
              parseFloat(newProduct.weight_per_bag || 0)
            ) < 0.01
          ) {
            // Add back the bags from the item being edited since they will be freed up
            availableBags += parseInt(currentEditingProduct.bags_count || 0);
          }
        }

        if (requestedBags > availableBags) {
          setValidationErrors((prev) => ({
            ...prev,
            bags: isBanglaMode
              ? `সর্বোচ্চ ${availableBags} বস্তা পাওয়া যায় (${selectedWeight.weight_per_bag}কেজি প্রতি বস্তা)। ${requestedBags} বস্তা চাওয়া হয়েছে।`
              : `Maximum ${availableBags} bags available (${selectedWeight.weight_per_bag}kg per bag). ${requestedBags} bags requested.`,
          }));
        } else {
          setValidationErrors((prev) => ({ ...prev, bags: null }));
        }
      }

      // Validate weight per bag selection
      if (name === "weight_per_bag" && value) {
        const weightValue = parseFloat(value);
        if (weightValue <= 0) {
          setValidationErrors((prev) => ({
            ...prev,
            weight: isBanglaMode
              ? "প্রতি বস্তার ওজন ০ এর চেয়ে বেশি হতে হবে।"
              : "Weight per bag must be greater than 0.",
          }));
        } else {
          setValidationErrors((prev) => ({ ...prev, weight: null }));
        }
      }
    }

    // Validate quantity if changing supply_product_quantity or supply_product_id
    // DISABLED for edit mode - only bag validation is active
    if (name === "supply_product_quantity" || name === "supply_product_id") {
      // Skip validation if in edit mode - only bag validation should be active
      if (newProduct.editIndex === null) {
        // Use setTimeout to ensure state has been updated
        setTimeout(() => {
          validateQuantity(
            name === "supply_product_id" ? value : newProduct.supply_product_id,
            name === "supply_product_quantity"
              ? value
              : newProduct.supply_product_quantity
          );
        }, 100);
      } else {
        // Clear any existing quantity validation errors in edit mode
        setValidationErrors((prev) => ({ ...prev, quantity: null }));
      }
    }
  };

  // Add individual product to production list
  const handleAddProductToList = () => {
    if (
      !newProduct.supply_product_id ||
      !newProduct.bags_count ||
      !newProduct.weight_per_bag ||
      !newProduct.supply_warehouse_id
    ) {
      setRequiredFildMessage(
        isBanglaMode
          ? "পণ্য যোগ করার আগে সব তথ্য পূরণ করুন। বস্তার সংখ্যা এবং প্রতি বস্তার ওজন আবশ্যক।"
          : "Please fill in all product details before adding. Number of Bags and Weight per Bag are required."
      );
      return;
    }

    if (!newProduct.supply_product_quantity && newProduct.supply_product_quantity !== 0) {
      setRequiredFildMessage(
        isBanglaMode
          ? "পণ্যের পরিমাণ (কেজি) আবশ্যক।"
          : "Product Quantity (kg) is required."
      );
      return;
    }

    const quantity = Number(newProduct.supply_product_quantity);
    if (quantity <= 0) {
      setRequiredFildMessage(
        isBanglaMode
          ? "পরিমাণ ০ এর চেয়ে বেশি হতে হবে। বস্তার সংখ্যা এবং ওজন সঠিকভাবে লিখুন।"
          : "Quantity must be greater than 0. Please check Number of Bags and Weight per Bag."
      );
      return;
    }

    // Get the product name from the selected product
    const selectedProduct = supplyProductNameList.find(
      (p) => p.id === parseInt(newProduct.supply_product_id)
    );

    if (!selectedProduct) {
      setRequiredFildMessage(
        isBanglaMode
          ? "নির্বাচিত পণ্য পাওয়া যায়নি।"
          : "Selected product not found."
      );
      return;
    }

    // Check cumulative quantity for same product
    const existingQuantityForProduct = (
      newProduct.production_all_products || []
    )
      .filter((p) => p.supply_product_id === newProduct.supply_product_id)
      .reduce((sum, p) => sum + (p.quantity || 0), 0);

    const totalQuantityForProduct = existingQuantityForProduct + quantity;
    const availableStock = Number(selectedProduct.quantity);

    if (totalQuantityForProduct > availableStock) {
      const message =
        isBanglaMode
          ? `এই পণ্যের জন্য পর্যাপ্ত স্টক নেই। উপলব্ধ: ${availableStock} কেজি, ইতিমধ্যে যোগ করা: ${existingQuantityForProduct} কেজি, মোট প্রয়োজন: ${totalQuantityForProduct} কেজি।`
          : `Insufficient stock for this product. Available: ${availableStock} kg, Already added: ${existingQuantityForProduct} kg, Total required: ${totalQuantityForProduct} kg.`;
      setRequiredFildMessage(message);
      window.alert(message);
      return;
    }

    const productData = {
      supply_product_id: newProduct.supply_product_id,
      product_name: selectedProduct?.supply_product_name || "Unknown Product",
      package_variant: 1, // Default variant
      quantity: quantity, // This is the product content weight
      bags_count: Number(newProduct.bags_count),
      weight_per_bag: Number(newProduct.weight_per_bag), // Product weight per bag
      bag_weight: Number(newProduct.bag_weight || 0), // Physical bag weight
      total_bag_weight: Number(newProduct.total_bag_weight || 0), // Total physical bag weight
      total_weight: quantity, // Total weight = user inputted product quantity
      warehouse_id: newProduct.supply_warehouse_id,
      warehouse_name:
        warehouses.find(
          (w) => w.id === parseInt(newProduct.supply_warehouse_id)
        )?.warehouse_name || "",
    };

    setNewProduct((prev) => {
      const updatedProducts = [
        ...(prev.production_all_products || []),
        productData,
      ];
      const totalQuantity = updatedProducts.reduce(
        (sum, p) => sum + (p.quantity || 0),
        0
      );

      return {
        ...prev,
        production_all_products: updatedProducts,
        total_quantity: totalQuantity,
        // Reset individual product fields
        supply_product_id: "",
        supply_product_quantity: "",
        bags_count: "",
        weight_per_bag: "",
        bag_weight: "",
        total_bag_weight: "",
        total_product_weight: "",
      };
    });

    setRequiredFildMessage("");
  };

  // Remove product from production list
  const handleRemoveProductFromList = (index) => {
    setNewProduct((prev) => {
      const updatedProducts = (prev.production_all_products || []).filter(
        (_, i) => i !== index
      );
      const totalQuantity = updatedProducts.reduce(
        (sum, p) => sum + (p.quantity || 0),
        0
      );

      return {
        ...prev,
        production_all_products: updatedProducts,
        total_quantity: totalQuantity,
      };
    });
  };

  // Edit product in the list
  // SEQUENTIAL STATE MANAGEMENT: Ensures proper field population and weight selection
  const handleEditProductInList = async (index) => {
    const productToEdit = (newProduct.production_all_products || [])[index];

    if (!productToEdit) {
      console.error("Product to edit not found at index:", index);
      return;
    }

    try {
      // Step 1: Clear everything and set loading
      setFieldUpdateStatus(
        isBanglaMode
          ? "পণ্য সম্পাদনার জন্য প্রস্তুত হচ্ছে..."
          : "Preparing product for editing..."
      );
      setLoadingProducts(true);
      setValidationErrors({});
      setRequiredFildMessage("");

      // Clear existing states
      setAvailableWeights([]);
      setSelectedWeight(null);
      setWarehouseBagsInfo({});
      setsupplyProductNameList([]);

      // Step 2: Load warehouse products and wait for completion
      let warehouseProducts = [];
      if (productToEdit.warehouse_id) {
        try {
          const response = await axios.get("/api/auth/supplier/product_cat/", {
            params: {
              page: 1,
              flag: 1,
              warehouse_id: productToEdit.warehouse_id,
            },
            headers: { Authorization: `Bearer ${token}` },
          });

          if (response.data && Array.isArray(response.data.products)) {
            warehouseProducts = response.data.products;
            setsupplyProductNameList(warehouseProducts);

            // Wait longer for state update to ensure it's properly set
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
        } catch (error) {
          console.error("Error loading products for editing:", error);
        }
      }

      // Step 3: Load available weights and wait for completion
      let availableWeightsData = [];
      if (productToEdit.supply_product_id && productToEdit.warehouse_id) {
        try {
          const response = await axios.get(
            "/api/auth/supplier/available_weights",
            {
              params: {
                supply_product_id: productToEdit.supply_product_id,
                warehouse_id: productToEdit.warehouse_id,
              },
              headers: { Authorization: `Bearer ${token}` },
            }
          );

          if (response.data && response.data.success) {
            availableWeightsData = response.data.data.available_weights || [];
          }
        } catch (error) {
          console.error("Error loading available weights:", error);
        }
      }

      // Step 4: Process and prepare weight info with enhanced fallback
      let currentWeightInfo = null;
      if (productToEdit.weight_per_bag) {
        // Try to find existing weight with better tolerance
        currentWeightInfo = availableWeightsData.find(
          (w) =>
            Math.abs(
              parseFloat(w.weight_per_bag) -
              parseFloat(productToEdit.weight_per_bag)
            ) < 0.01
        );

        if (!currentWeightInfo) {
          // Create comprehensive fallback weight info
          currentWeightInfo = {
            weight_per_bag: parseFloat(productToEdit.weight_per_bag),
            total_quantity: parseFloat(productToEdit.quantity || 0),
            total_bags: parseInt(productToEdit.bags_count || 0),
            max_bags_available: parseInt(productToEdit.bags_count || 0) + 1000, // Large buffer for editing
            display_text: `${productToEdit.weight_per_bag}kg (Current Selection)`,
            is_editing_fallback: true, // Flag to identify this as an editing fallback
          };
          availableWeightsData.push(currentWeightInfo);
        } else {
          // Enhance existing weight info for editing context
          currentWeightInfo = {
            ...currentWeightInfo,
            // Add current bags back to available count for editing
            total_bags:
              (currentWeightInfo.total_bags || 0) +
              parseInt(productToEdit.bags_count || 0),
            max_bags_available:
              (currentWeightInfo.max_bags_available ||
                currentWeightInfo.total_bags ||
                0) + parseInt(productToEdit.bags_count || 0),
            display_text: `${currentWeightInfo.weight_per_bag}kg (${currentWeightInfo.total_bags} bags available)`,
          };
        }
      }

      // Step 5: Set all weight-related states sequentially
      setAvailableWeights(availableWeightsData);
      await new Promise((resolve) => setTimeout(resolve, 50));

      if (currentWeightInfo) {
        setSelectedWeight(currentWeightInfo);
        setWarehouseBagsInfo(currentWeightInfo);

        await new Promise((resolve) => setTimeout(resolve, 50));
      }

      // Step 6: Update form fields with proper validation
      setNewProduct((prev) => {
        const formData = {
          ...prev,
          supply_warehouse_id: productToEdit.warehouse_id
            ? productToEdit.warehouse_id.toString()
            : "",
          supply_product_id: productToEdit.supply_product_id
            ? productToEdit.supply_product_id.toString()
            : "",
          supply_product_quantity: productToEdit.quantity
            ? productToEdit.quantity.toString()
            : "",
          bags_count: productToEdit.bags_count
            ? productToEdit.bags_count.toString()
            : "",
          weight_per_bag: productToEdit.weight_per_bag
            ? productToEdit.weight_per_bag.toString()
            : "",
          editIndex: index,
        };

        return formData;
      });

      // Step 7: Final state cleanup and UI refresh with weight verification

      setLoadingProducts(false);
      setFieldUpdateStatus(
        isBanglaMode
          ? "পণ্য সম্পাদনার জন্য প্রস্তুত"
          : "Product ready for editing"
      );

      // Force UI refresh after a short delay to ensure all states are synchronized
      setTimeout(() => {
        // Verify all states are properly set

        // Force weight dropdown to show correct selection by updating UI state
        if (currentWeightInfo && currentWeightInfo.weight_per_bag) {
          setSelectedWeight(currentWeightInfo);
          setWarehouseBagsInfo(currentWeightInfo);

          // Also ensure the form field reflects the correct weight
          setNewProduct((prev) => ({
            ...prev,
            weight_per_bag: currentWeightInfo.weight_per_bag.toString(),
          }));
        }

        // Clear status message
        setFieldUpdateStatus("");

        // DISABLED: Validation trigger in edit mode - only bag validation should be active
        // if (productToEdit.supply_product_id && productToEdit.quantity) {
        //   validateQuantity(
        //     productToEdit.supply_product_id.toString(),
        //     productToEdit.quantity.toString(),
        //     productToEdit.bags_count,
        //     productToEdit.weight_per_bag
        //   );
        // }
      }, 500); // Increased delay significantly for better UI synchronization
    } catch (error) {
      console.error("❌ Error in sequential edit preparation:", error);
      setFieldUpdateStatus(
        isBanglaMode
          ? "পণ্য সম্পাদনায় সমস্যা হয়েছে"
          : "Error preparing product for editing"
      );
      setLoadingProducts(false);
      setTimeout(() => setFieldUpdateStatus(""), 3000);
    }
  };

  // Update product in the list
  const handleUpdateProductInList = () => {
    if (newProduct.editIndex === null) return;

    if (
      !newProduct.supply_product_id ||
      !newProduct.bags_count ||
      !newProduct.weight_per_bag ||
      !newProduct.supply_warehouse_id
    ) {
      setRequiredFildMessage(
        isBanglaMode
          ? "পণ্য আপডেট করার আগে সব তথ্য পূরণ করুন। বস্তার সংখ্যা এবং প্রতি বস্তার ওজন আবশ্যক।"
          : "Please fill in all product details before updating. Number of Bags and Weight per Bag are required."
      );
      return;
    }

    const quantity = Number(newProduct.supply_product_quantity);
    if (quantity <= 0) {
      setRequiredFildMessage(
        isBanglaMode
          ? "পরিমাণ ০ এর চেয়ে বেশি হতে হবে। বস্তার সংখ্যা এবং ওজন সঠিকভাবে লিখুন।"
          : "Quantity must be greater than 0. Please check Number of Bags and Weight per Bag."
      );
      return;
    }

    const selectedProduct = supplyProductNameList.find(
      (p) => p.id === parseInt(newProduct.supply_product_id)
    );

    if (!selectedProduct) {
      setRequiredFildMessage(
        isBanglaMode
          ? "নির্বাচিত পণ্য পাওয়া যায়নি। পণ্য তালিকা রিফ্রেশ করুন।"
          : "Selected product not found. Please refresh the product list."
      );
      return;
    }

    const existingQuantityForProduct = (newProduct.production_all_products || [])
      .filter(
        (p, index) =>
          p.supply_product_id === newProduct.supply_product_id &&
          index !== newProduct.editIndex
      )
      .reduce((sum, p) => sum + (p.quantity || 0), 0);

    const totalQuantityForProduct = existingQuantityForProduct + quantity;
    const availableStock = Number(selectedProduct.quantity);

    if (totalQuantityForProduct > availableStock) {
      const message =
        isBanglaMode
          ? `এই পণ্যের জন্য পর্যাপ্ত স্টক নেই। উপলব্ধ: ${availableStock} কেজি, অন্যান্য এন্ট্রিতে ব্যবহৃত: ${existingQuantityForProduct} কেজি, মোট প্রয়োজন: ${totalQuantityForProduct} কেজি।`
          : `Insufficient stock for this product. Available: ${availableStock} kg, Used in other entries: ${existingQuantityForProduct} kg, Total required: ${totalQuantityForProduct} kg.`;
      setRequiredFildMessage(message);
      window.alert(message);
      return;
    }

    const updatedProductData = {
      supply_product_id: newProduct.supply_product_id,
      product_name: selectedProduct?.supply_product_name || "Unknown Product",
      package_variant: 1,
      quantity: quantity,
      bags_count: Number(newProduct.bags_count),
      weight_per_bag: Number(newProduct.weight_per_bag),
      warehouse_id: newProduct.supply_warehouse_id,
      warehouse_name:
        warehouses.find(
          (w) => w.id === parseInt(newProduct.supply_warehouse_id)
        )?.warehouse_name || "",
    };

    setNewProduct((prev) => {
      const updatedProducts = [...(prev.production_all_products || [])];
      updatedProducts[prev.editIndex] = updatedProductData;
      const totalQuantity = updatedProducts.reduce(
        (sum, p) => sum + (p.quantity || 0),
        0
      );

      return {
        ...prev,
        production_all_products: updatedProducts,
        total_quantity: totalQuantity,
        // Reset individual product fields
        supply_product_id: "",
        supply_product_quantity: "",
        bags_count: "",
        weight_per_bag: "",
        editIndex: null,
      };
    });

    setRequiredFildMessage("");
  };

  // Enhanced validation function for quantity and bags with proper calculation checks
  const validateQuantity = (
    productId,
    quantity,
    bagsCount = null,
    weightPerBag = null
  ) => {
    if (!productId || !quantity || quantity === "0" || quantity === "") {
      setValidationErrors((prev) => ({ ...prev, quantity: null }));
      return;
    }

    const selectedProduct = supplyProductNameList.find(
      (p) => p.id === parseInt(productId)
    );

    if (!selectedProduct) {
      setValidationErrors((prev) => ({ ...prev, quantity: null }));
      return;
    }

    const requestedQuantity = parseFloat(quantity);

    // Use provided values or fall back to current form state
    const currentWeightPerBag = parseFloat(
      weightPerBag || newProduct.weight_per_bag || 0
    );

    if (currentWeightPerBag > 0 && selectedWeight) {
      // Validate against selected weight's available quantity.
      let availableQuantity = selectedWeight.total_quantity || 0;

      // If editing, add back the current item's quantity since it will be replaced.
      if (newProduct.editIndex !== null) {
        const currentEditingProduct = (newProduct.production_all_products ||
          [])[newProduct.editIndex];
        if (
          currentEditingProduct &&
          currentEditingProduct.supply_product_id === productId &&
          Math.abs(
            parseFloat(currentEditingProduct.weight_per_bag || 0) -
            parseFloat(currentWeightPerBag)
          ) < 0.01
        ) {
          // Add back the quantity from the item being edited.
          availableQuantity += parseFloat(currentEditingProduct.quantity || 0);
        }
      }

      if (requestedQuantity > availableQuantity) {
        setValidationErrors((prev) => ({
          ...prev,
          quantity: isBanglaMode
            ? `এই ওজনের জন্য সর্বোচ্চ ${availableQuantity} কেজি পাওয়া যাবে।`
            : `Maximum ${availableQuantity} kg available for this selected weight.`,
        }));
        return;
      }
    }

    // Calculate already used quantity for this product (excluding current edit if any)
    const alreadyUsedQuantity = (newProduct.production_all_products || [])
      .filter(
        (p, index) =>
          p.supply_product_id === productId && index !== newProduct.editIndex
      )
      .reduce((sum, p) => sum + (p.quantity || 0), 0);

    const availableQuantity = parseFloat(selectedProduct.quantity);
    const totalRequiredQuantity = alreadyUsedQuantity + requestedQuantity;

    if (totalRequiredQuantity > availableQuantity) {
      const remainingStock = Math.max(availableQuantity - alreadyUsedQuantity, 0);
      setValidationErrors((prev) => ({
        ...prev,
        quantity: isBanglaMode
          ? `এই পণ্যের জন্য সর্বোচ্চ ${remainingStock.toFixed(2)} কেজি বাকি আছে।`
          : `Only ${remainingStock.toFixed(2)} kg remaining for this product.`,
      }));
      return;
    }

    setValidationErrors((prev) => ({ ...prev, quantity: null }));
  };

  // Function to format date to "YYYY-MM-DDTHH:MM"
  const formatDateTime = (dateString) => {
    if (!dateString) return "";

    const date = new Date(dateString);
    return date.toISOString().slice(0, 16); // "YYYY-MM-DDTHH:MM"
  };

  const handleSaveProduct = async () => {
    if (!newProduct.production_date) {
      setRequiredFildMessage(
        isBanglaMode ? "উৎপাদনের তারিখ আবশ্যক।" : "Production Date is required."
      );
      return;
    }

    if ((newProduct.production_all_products?.length || 0) === 0) {
      setRequiredFildMessage(
        isBanglaMode
          ? "অন্তত একটি পণ্য যোগ করুন।"
          : "Please add at least one product."
      );
      return;
    }

    // Check validation errors before proceeding
    if (validationErrors.quantity) {
      setRequiredFildMessage(validationErrors.quantity);
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();

      // Format the date properly for MySQL
      let formattedDate = newProduct.production_date;
      if (formattedDate) {
        // Check if it's already in ISO format
        if (formattedDate.includes("T")) {
          // Convert ISO date to MySQL format YYYY-MM-DD HH:MM:SS
          const date = new Date(formattedDate);
          formattedDate = date.toISOString().slice(0, 19).replace("T", " ");
        }
      }

      formData.append("production_date", formattedDate);
      // production_chalan is auto-generated by backend, don't send it
      formData.append("factory_id", newProduct.factory_id || "");
      formData.append("total_quantity", newProduct.total_quantity || 0);
      formData.append(
        "total_bags_count",
        (newProduct.production_all_products || []).reduce(
          (sum, p) => sum + Number(p.bags_count || 0),
          0
        )
      );
      formData.append(
        "total_weight",
        (newProduct.production_all_products || []).reduce(
          (sum, p) => sum + Number(p.quantity || 0),
          0
        )
      );
      formData.append("remarks", newProduct.remarks || "");

      // Add all products as JSON string
      formData.append(
        "production_all_products",
        JSON.stringify(newProduct.production_all_products || [])
      );

      const url = isAdding
        ? "/api/auth/stock/prod_stock"
        : `/api/auth/stock/prod_stock?id=${editProductId}`;

      const method = isAdding ? "post" : "put";

      // Handle user IDs for created_by and updated_by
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
        await fetchProducts(token, currentPage);
        setFeedbackMessage(
          isAdding
            ? "Product added successfully!"
            : "Product updated successfully!"
        );
        setIsModalOpen(false);
        setEditProductId(null);
        setIsAdding(false);
        setRequiredFildMessage("");
      } else {
        window.alert(
          `Data not ${isAdding ? "inserted" : "updated"} successfully.`
        );
      }
    } catch (error) {
      console.error("Error saving product:", error);
      setFeedbackMessage(
        `Failed to ${isAdding ? "add" : "update"} product: ${error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/stock/prod_stock?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchProducts(token, currentPage);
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

  // FIXED: Single-click edit with immediate field population
  const handleEditProduct = async (product) => {
    // Step 1: Immediately open modal and show loading
    setIsEditLoading(true);
    setIsModalOpen(true);
    setRequiredFildMessage("");

    // Step 2: Set basic product data IMMEDIATELY from what we already have

    setIsAdding(false);

    // Use existing data immediately to populate basic fields
    const production_packages = product.production_packages || [];
    const immediate_total_quantity = production_packages.reduce(
      (sum, p) => sum + (p.quantity || 0),
      0
    );
    const immediate_total_bags = production_packages.reduce(
      (sum, p) => sum + (p.bags_count || 0),
      0
    );

    // Set form data IMMEDIATELY with available data
    setNewProduct({
      production_date: product.production_date
        ? String(product.production_date)
        : "",
      production_chalan: product.production_chalan || "",
      factory_id: (product.factory_id || "").toString(),
      total_quantity: immediate_total_quantity,
      total_bags_count: immediate_total_bags,
      total_weight: production_packages.reduce(
        (sum, p) => sum + (p.quantity || 0),
        0
      ),
      remarks: product.remarks || "",
      production_all_products: production_packages,
      supply_warehouse_id: "",
      supply_product_id: "",
      supply_product_quantity: "",
      bags_count: "",
      weight_per_bag: "",
      product_package_id: "",
      product_unit_price: "",
      product_total_price: 0,
      warehouse_id: "",
      total_production_amount: 0,
      editIndex: null,
      updated_by: (product.updated_by || "").toString(),
      created_by: (product.created_by || "").toString(),
    });

    setEditProductId(product.id);
    try {
      // Step 3: Load additional data in background (for dropdowns)

      // Load factories if not loaded
      if (factories.length === 0) {
        await fetchFactories(token);
      }

      // Load warehouses if not loaded
      if (warehouses.length === 0) {
        await fetchWarehouses(token);
      }

      // Step 4: Pre-load products for better warehouse selection experience
      const currentWarehouses =
        warehouses.length > 0 ? warehouses : await fetchWarehousesSync();

      if (currentWarehouses.length > 0) {
        // Load products for all warehouses to ensure smooth dropdown experience
        const productPromises = currentWarehouses
          .slice(0, 5)
          .map(async (warehouse) => {
            // Limit to first 5 warehouses for performance
            try {
              const response = await axios.get(
                "/api/auth/supplier/product_cat/",
                {
                  params: { page: 1, flag: 1, warehouse_id: warehouse.id },
                  headers: { Authorization: `Bearer ${token}` },
                }
              );
              return response.data?.products || [];
            } catch (error) {
              console.error(
                `Error loading products for warehouse ${warehouse.id}:`,
                error
              );
              return [];
            }
          });

        const allProducts = await Promise.all(productPromises);
        const flatProducts = allProducts.flat();

        // Update products list
        setsupplyProductNameList((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const newProducts = flatProducts.filter(
            (p) => !existingIds.has(p.id)
          );
          return [...prev, ...newProducts];
        });
      }

      // Step 5: Fetch fresh product data if needed
      try {
        const response = await axios.get(
          `/api/auth/stock/prod_stock?id=${product.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (response.data?.success && response.data.productions?.length > 0) {
          const freshProduct = response.data.productions[0];
          const freshPackages = freshProduct.production_packages || [];

          // Update with fresh data
          setNewProduct((prev) => ({
            ...prev,
            production_date: freshProduct.production_date
              ? String(freshProduct.production_date)
              : prev.production_date,
            production_chalan:
              freshProduct.production_chalan || prev.production_chalan,
            factory_id: (freshProduct.factory_id || prev.factory_id).toString(),
            remarks: freshProduct.remarks || prev.remarks,
            production_all_products: freshPackages,
            total_quantity: freshPackages.reduce(
              (sum, p) => sum + (p.quantity || 0),
              0
            ),
            total_bags_count: freshPackages.reduce(
              (sum, p) => sum + (p.bags_count || 0),
              0
            ),
            total_weight: freshPackages.reduce(
              (sum, p) => sum + (p.quantity || 0),
              0
            ),
          }));
        }
      } catch (error) {
        console.error("⚠️ Could not fetch fresh product data:", error);
        // Continue with existing data - form is already populated
      }
    } catch (error) {
      console.error("❌ Error loading additional data:", error);
      // Form is already populated with basic data, so this is not critical
    } finally {
      setIsEditLoading(false);
    }
  };

  // Helper function to fetch warehouses synchronously
  const fetchWarehousesSync = async () => {
    try {
      const response = await axios.get(
        "/api/auth/administration/warehouse?action=warehouses",
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const warehouseData = response.data?.data || [];
      setWarehouses(warehouseData);
      return warehouseData;
    } catch (error) {
      console.error("Error fetching warehouses:", error);
      return [];
    }
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredProducts = products.filter((product) => {
    const { production_date, production_date_end, chalan, product_name } =
      filters;

    // Date range filtering
    let dateMatch = true;
    if (production_date) {
      const productDate = product.production_date
        ? product.production_date.slice(0, 10)
        : null;
      if (production_date_end) {
        // Date range filter
        dateMatch =
          productDate &&
          productDate >= production_date &&
          productDate <= production_date_end;
      } else {
        // Single date filter
        dateMatch = productDate === production_date;
      }
    }

    return (
      dateMatch &&
      (!chalan ||
        product.production_chalan
          ?.toLowerCase()
          .includes(chalan.toLowerCase())) &&
      (!product_name ||
        (product.production_packages || []).some((pkg) =>
          pkg.supply_product_name
            ?.toLowerCase()
            .includes(product_name.toLowerCase())
        ))
    );
  });

  // Helper function to create a print-ready version using CompanyHeader logic
  const createPrintableCompanyHeader = async (title, customContent) => {
    try {
      // Fetch company data using the same logic as CompanyHeader
      const companyId =
        getLocalStorage("company_id") || getLocalStorage("user_id");
      console.log(
        "PDF CompanyHeader: CompanyId:",
        companyId,
        "Token available:",
        !!token
      );

      let companyData = {
        company_name: "",
        address: "",
        logo: "",
        phones: [],
        emails: [],
      };

      if (token && companyId) {
        try {
          console.log(
            "PDF CompanyHeader: Making API call to fetch company data..."
          );
          const response = await axios.get(
            "/api/auth/administration/company_profile",
            {
              params: { company_id: companyId },
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          console.log("PDF CompanyHeader: API Response:", response.data);

          if (response.data && response.data.success) {
            const { company_info, phones, emails } = response.data.data;
            companyData = {
              company_name: company_info.company_name || "",
              address: company_info.address || "",
              logo: company_info.logo || "",
              phones: phones || [],
              emails: emails || [],
            };
            console.log(
              "PDF CompanyHeader: Successfully fetched company data:",
              companyData
            );
          } else {
            console.log("PDF CompanyHeader: No company data found in response");
          }
        } catch (error) {
          console.error("Error fetching company data for PDF:", error);
          // No fallback data - use empty values if API fails
        }
      }

      // Create a temporary container to render the actual CompanyHeader component
      const tempContainer = document.createElement("div");
      tempContainer.style.position = "absolute";
      tempContainer.style.left = "-9999px";
      tempContainer.style.top = "-9999px";
      tempContainer.style.visibility = "hidden";
      tempContainer.style.width = "200mm";
      tempContainer.style.fontFamily = "Arial, sans-serif";
      document.body.appendChild(tempContainer);

      // Create a React root and render the CompanyHeader with pre-fetched data
      const React = await import("react");
      const ReactDOM = await import("react-dom/client");

      // Create a version of CompanyHeader that doesn't use hooks but uses the pre-fetched data
      const StaticCompanyHeader = () => {
        const companyContactText = `${companyData.address || ""}${companyData.phones.length > 0
          ? ` || মোবাইল নং ${companyData.phones.map(p => p.phone_number).join(", ")}`
          : ""
        }`.trim();

        return React.createElement(
          "div",
          {
            className: "text-center mb-6",
            style: {
              textAlign: "center",
              marginBottom: "16px",
              fontFamily: "Arial, sans-serif",
            },
          },
          [
            // Company logo - always show if available
            React.createElement("img", {
              key: "logo",
              src: companyData.logo || "/asset/logo.jpg",
              alt: "company logo",
              style: {
                width: "96px",
                height: "96px",
                margin: "0 auto 10px auto",
                display: "block",
                objectFit: "contain",
              },
              onError: (e) => {
                e.target.style.display = "none";
              },
            }),

            // Company name - show if available, otherwise show empty space
            companyData.company_name &&
            React.createElement(
              "h1",
              {
                key: "name",
                style: {
                  fontSize: "24px",
                  fontWeight: "bold",
                  margin: "8px 0 6px 0",
                  color: "#333",
                },
              },
              companyData.company_name
            ),

            // Company address and phone - show if available
            companyContactText &&
              React.createElement(
                "p",
                {
                  key: "address",
                  style: {
                    color: "#000",
                    fontSize: "14px",
                    margin: "4px 0 8px 0",
                  },
                },
                companyContactText
              ),

            // Custom title
            title &&
            React.createElement(
              "p",
              {
                key: "title",
                style: {
                  fontSize: "16px",
                  fontWeight: "600",
                  margin: "6px 0 4px 0",
                  color: "#333",
                },
              },
              title
            ),

            // Custom content
            customContent &&
            React.createElement(
              "div",
              {
                key: "customContent",
                style: {
                  fontSize: "10px",
                  margin: "6px 0",
                  color: "#000",
                },
              },
              customContent
            ),

            // Bottom dotted line separator
            React.createElement(
              "p",
              {
                key: "separator2",
                style: { margin: "6px 0 0 0", fontSize: "12px" },
              },
              "......................................................................................................."
            ),
          ]
        );
      };

      const root = ReactDOM.createRoot(tempContainer);

      // Render the component and wait for it to complete
      await new Promise((resolve) => {
        root.render(React.createElement(StaticCompanyHeader));
        setTimeout(resolve, 300); // Give time for rendering
      });

      // Get the rendered HTML
      const renderedHTML = tempContainer.innerHTML;
      console.log(
        "PDF CompanyHeader: Generated HTML length:",
        renderedHTML.length
      );
      console.log(
        "PDF CompanyHeader: Generated HTML preview:",
        renderedHTML.substring(0, 200) + "..."
      );

      // Clean up
      root.unmount();
      document.body.removeChild(tempContainer);

      return renderedHTML;
    } catch (error) {
      console.error("Error creating printable company header:", error);
      // Return minimal HTML structure without fallback data
      return `
        <div style="text-align: center; margin-bottom: 16px; font-family: Arial, sans-serif;">
          <img 
            src="/asset/logo.jpg" 
            alt="company logo" 
            style="width: 96px; height: 96px; object-fit: contain; margin: 0 auto 10px auto; display: block;"
            onerror="this.style.display='none'" 
          />
          ${title
          ? `<p style="font-size: 16px; font-weight: 600; margin: 6px 0 4px 0; color: #333;">${title}</p>`
          : ""
        }
          ${customContent
          ? `<div style="font-size: 10px; margin: 6px 0; color: #000;">${customContent}</div>`
          : ""
        }
          <p style="margin: 6px 0 0 0; font-size: 12px;">
            .......................................................................................................
          </p>
        </div>
      `;
    }
  };

  // PDF Print Function - Updated to use CompanyHeader component
  const handlePrintPDF = async () => {
    if (!isMounted || typeof window === "undefined") return;

    try {
      setFeedbackMessage("Preparing PDF data...");

      let allProducts = [];

      // Check if we have any active filters
      const hasActiveFilters =
        filters.production_date ||
        filters.production_date_end ||
        (filters.chalan && filters.chalan.trim() !== "") ||
        (filters.product_name && filters.product_name.trim() !== "");

      if (hasActiveFilters) {
        // When filters are active, use the current filtered data from the UI
        // This ensures we get exactly what the user sees
        setFeedbackMessage(
          `Using filtered data from current view: ${filteredProducts.length} records...`
        );
        allProducts = filteredProducts;
      } else {
        // No filters active, fetch all data
        try {
          setFeedbackMessage("Fetching all data for PDF...");

          let currentPage = 1;
          let hasMoreData = true;

          while (hasMoreData) {
            const response = await axios.get("/api/auth/stock/prod_stock", {
              params: { currentPage },
              headers: {
                Authorization: `Bearer ${token}`,
              },
            });

            if (
              response.data &&
              Array.isArray(response.data.productions) &&
              response.data.productions.length > 0
            ) {
              allProducts = [...allProducts, ...response.data.productions];

              // Check if there are more pages
              const totalCount = response.data.productions[0]?.total || 0;
              const totalPages = Math.ceil(totalCount / 10);

              if (currentPage >= totalPages) {
                hasMoreData = false;
              } else {
                currentPage++;
              }
            } else {
              hasMoreData = false;
            }
          }

          setFeedbackMessage(
            `Loaded ${allProducts.length} records for PDF generation...`
          );
        } catch (error) {
          console.error("Error fetching all data for PDF:", error);
          setFeedbackMessage("Using current page data for PDF...");
          allProducts = products; // Fallback to current products
        }
      }

      const html2pdf = (await import("html2pdf.js")).default;

      const currentDate = new Date();
      const formatDateConsistently = (date = new Date()) => {
        try {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, "0");
          const day = String(date.getDate()).padStart(2, "0");
          return `${day}/${month}/${year}`; // DD/MM/YYYY format
        } catch (error) {
          console.error("Error formatting date:", error);
          return "";
        }
      };

      const formatTimeConsistently = (date = new Date()) => {
        try {
          const hours = String(date.getHours()).padStart(2, "0");
          const minutes = String(date.getMinutes()).padStart(2, "0");
          const seconds = String(date.getSeconds()).padStart(2, "0");
          return `${hours}:${minutes}:${seconds}`;
        } catch (error) {
          console.error("Error formatting time:", error);
          return "";
        }
      };

      const formattedDate = formatDateConsistently(currentDate);
      const formattedTime = formatTimeConsistently(currentDate);

      // Render CompanyHeader for PDF using the reusable component
      setFeedbackMessage("Generating header...");

      const companyHeaderHTML = await createPrintableCompanyHeader(
        isBanglaMode ? "উৎপাদন স্টক রিপোর্ট" : "Production Stock Report",
        null // No custom content for now
      );

      // Create PDF content element
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "200mm";
      pdfElement.style.padding = "5px 20px 18px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";

      pdfElement.innerHTML = `
      <!-- Company Header -->
      <div style="margin-bottom: 15px;">
        ${companyHeaderHTML}
      </div>

      <!-- Data Table -->
      <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px;">
        <thead>
          <tr style="background-color: #f5f5f5;">
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 5%;">
              ${isBanglaMode ? "ক্রমিক" : "SL"}
            </th>
            <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 12%;">
              ${isBanglaMode ? "তারিখ" : "Date"}
            </th>
            <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 12%;">
              ${isBanglaMode ? "চালান" : "Chalan"}
            </th>
            <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 15%;">
              ${isBanglaMode ? "কারখানা" : "Factory"}
            </th>
            <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 20%;">
              ${isBanglaMode ? "সরবরাহকৃত পণ্যের নাম" : "Supply Products"}
            </th>
            <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 10%;">
              ${isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (kg)"}
            </th>
            <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "বস্তা" : "Bags"}
            </th>
            <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 10%;">
              ${isBanglaMode ? "মোট ওজন (কেজি)" : "Total Weight (kg)"}
            </th>
            <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "মন্তব্য" : "Remarks"}
            </th>
          </tr>
        </thead>
        <tbody>
          ${allProducts
          .map((product, index) => {
            // Get factory name
            const factory = factories.find(
              (f) => f.id === parseInt(product?.factory_id || 0)
            );
            const factoryName =
              product?.factory_name ||
              factory?.factory_name ||
              factory?.name ||
              (isBanglaMode ? "অনুপলব্ধ" : "N/A");

            // Get all product names from production_packages
            const productNames =
              (product?.production_packages || [])
                .map((pkg) => pkg.supply_product_name || "")
                .filter((name) => name)
                .join(", ") || (isBanglaMode ? "অনুপলব্ধ" : "N/A");

            return `
              <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""
              }">
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center;">
                  ${index + 1}
                </td>
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center; font-size: 8px;">
                  ${formatReadableDate(product?.production_date)}
                </td>
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center;">
                  ${product?.production_chalan ||
              (isBanglaMode ? "অনুপলব্ধ" : "N/A")
              }
                </td>
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center; font-size: 8px;">
                  ${factoryName}
                </td>
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center; font-size: 8px;">
                  ${productNames}
                </td>
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center;">
                  ${parseFloat(product?.total_quantity || 0).toLocaleString()}
                </td>
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center;">
                  ${parseInt(product?.total_bags_count || 0).toLocaleString()}
                </td>
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center;">
                  ${parseFloat(product?.total_weight || 0).toLocaleString()}
                </td>
                <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center; font-size: 7px;">
                  ${product?.remarks ||
              (isBanglaMode ? "কোন মন্তব্য নেই" : "No remarks")
              }
                </td>
              </tr>
              `;
          })
          .join("")}
        </tbody>
        <tfoot>
          <tr style="background-color: #e9e9e9; font-weight: bold;">
            <td colspan="5" style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">
              ${isBanglaMode ? "মোট" : "TOTAL"}
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">
              ${allProducts
          .reduce(
            (sum, product) =>
              sum + parseFloat(product?.total_quantity || 0),
            0
          )
          .toLocaleString()} kg
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">
              ${allProducts
          .reduce(
            (sum, product) =>
              sum + parseInt(product?.total_bags_count || 0),
            0
          )
          .toLocaleString()}
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">
              ${allProducts
          .reduce(
            (sum, product) =>
              sum + parseFloat(product?.total_weight || 0),
            0
          )
          .toLocaleString()} kg
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd;"></td>
          </tr>
        </tfoot>
      </table>

      <!-- Applied Filters Section (if any) -->
      ${filters.production_date ||
          filters.production_date_end ||
          filters.chalan ||
          filters.product_name
          ? `
        <div style="margin-top: 15px; padding: 10px; background-color: #f9f9f9; border: 1px solid #ddd; font-size: 9px;">
          <p style="margin: 0 0 5px 0; font-weight: bold;">${isBanglaMode ? "প্রয়োগকৃত ফিল্টার:" : "Applied Filters:"
          }</p>
          ${filters.production_date
            ? `<p style="margin: 2px 0;">${isBanglaMode ? "শুরুর তারিখ:" : "Start Date:"
            } ${filters.production_date}</p>`
            : ""
          }
          ${filters.production_date_end
            ? `<p style="margin: 2px 0;">${isBanglaMode ? "শেষ তারিখ:" : "End Date:"
            } ${filters.production_date_end}</p>`
            : ""
          }
          ${filters.chalan
            ? `<p style="margin: 2px 0;">${isBanglaMode ? "চালান:" : "Chalan:"
            } ${filters.chalan}</p>`
            : ""
          }
          ${filters.product_name
            ? `<p style="margin: 2px 0;">${isBanglaMode ? "পণ্যের নাম:" : "Product Name:"
            } ${filters.product_name}</p>`
            : ""
          }
          <p style="margin: 2px 0; font-weight: bold; color: #007bff;">${isBanglaMode ? "ফিল্টারকৃত রেকর্ড:" : "Filtered Records:"
          } ${allProducts.length}</p>
        </div>
      `
          : ""
        }
    `;

      // Append to body temporarily for rendering
      document.body.appendChild(pdfElement);

      // PDF generation options - Increased top margin to ensure header visibility
      const opt = {
        margin: [0.45, 0.3, 0.45, 0.3],
        filename: `production-stock-report-${currentDate.getFullYear()}-${String(
          currentDate.getMonth() + 1
        ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
          2,
          "0"
        )}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        pagebreak: {
          mode: ["css", "legacy"],
        },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          letterRendering: true,
          logging: false,
          windowWidth: 1200, // Added explicit window width
          scrollY: 0,
        },
        jsPDF: {
          unit: "in",
          format: "a4",
          orientation: "portrait",
        },
      };

      // Generate PDF
      const pdfBlob = await html2pdf().set(opt).from(pdfElement).output("blob");

      // Remove temporary element
      document.body.removeChild(pdfElement);

      // Create blob URL and open for printing
      const pdfUrl = URL.createObjectURL(pdfBlob);

      const printWindow = window.open(pdfUrl, "_blank");
      if (printWindow) {
        printWindow.onload = function () {
          printWindow.focus();
          printWindow.print();
          setTimeout(() => URL.revokeObjectURL(pdfUrl), 5000);
        };
      } else {
        // Fallback: download the PDF if popup blocked
        const downloadLink = document.createElement("a");
        downloadLink.href = pdfUrl;
        downloadLink.download = opt.filename;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
        URL.revokeObjectURL(pdfUrl);
      }

      setFeedbackMessage("");
    } catch (error) {
      console.error("❌ Error generating PDF:", error);
      setFeedbackMessage("❌ Failed to generate PDF. Please try again.");
    }
  };

  const handlePageChange = (page) => {
    sessionStorage.setItem("manufacture_prod_stock_page", page);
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

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${isBarMode ? "md:left-[50px]" : "md:left-[200px]"
          }`}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "উৎপাদন" : "Production"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          {/* Filter by Production Start Date */}
            <input
              type="date"
              name="production_date"
              value={filters.production_date || ""}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
              placeholder={isBanglaMode ? "শুরুর তারিখ" : "Start Date"}
              title={isBanglaMode ? "শুরুর তারিখ" : "Start Date"}
            />

            {/* Filter by Production End Date */}
            <input
              type="date"
              name="production_date_end"
              value={filters.production_date_end || ""}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
              placeholder={isBanglaMode ? "শেষ তারিখ" : "End Date"}
              title={isBanglaMode ? "শেষ তারিখ" : "End Date"}
            />

            {/* Filter by Chalan */}
            <input
              type="text"
              name="chalan"
              placeholder={
                isBanglaMode ? "চালান দিয়ে ছাঁকুন" : "Filter by Chalan"
              }
              value={filters.chalan}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

            {/* Filter by Product Name */}
            <input
              type="text"
              name="product_name"
              placeholder={
                isBanglaMode
                  ? "পণ্যের নাম দিয়ে ছাঁকুন"
                  : "Filter by Product Name"
              }
              value={filters.product_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

          {/* Apply Filter Button */}
            <button
              onClick={() => {
                setCurrentPage(1);
                fetchProducts();
              }}
              className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors h-10 whitespace-nowrap"
              title={isBanglaMode ? "ফিল্টার প্রয়োগ করুন" : "Apply Filters"}
            >
              {isBanglaMode ? "ফিল্টার" : "Filter"}
            </button>

            {/* PDF Print Button */}
            <button
              onClick={handlePrintPDF}
              className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors h-10 whitespace-nowrap"
              title={isBanglaMode ? "পিডিএফ প্রিন্ট করুন" : "Print PDF"}
            >
              {isBanglaMode ? "প্রিন্ট" : "Print"}
            </button>

            {/* Add Production Button */}
            {canAdd && (
            <button
              onClick={handleAddProduct}
              className="bg-purple-500 text-white px-4 py-2 rounded hover:bg-purple-600 transition-colors h-10 whitespace-nowrap"
            >
              {isBanglaMode ? "উৎপাদন যুক্ত করুন" : "Add Production"}
            </button>
            )}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="py-2 px-2 sm:px-4 text-left">
                      {isBanglaMode ? "তারিখ" : "Date"}
                    </th>
                    <th className="py-2 px-2 sm:px-4 text-center">
                      {isBanglaMode ? "চালান" : "Chalan"}
                    </th>
                    <th className="py-2 px-2 sm:px-4 text-center">
                      {isBanglaMode ? "উৎপাদিত পণ্যসমূহ" : "Produced Products"}
                    </th>
                    <th className="py-2 px-2 sm:px-4 text-center">
                      {isBanglaMode ? "মোট বস্তা" : "Total Bags"}
                    </th>
                    <th className="py-2 px-2 sm:px-4 text-center">
                      {isBanglaMode ? "প্রতি বস্তার ওজন" : "Weight per Bag"}
                    </th>

                    {/* ✅ Quantity (kg) */}
                    <th className="py-2 px-2 sm:px-4 text-center">
                      {isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (kg)"}
                    </th>

                    {/* ✅ Quantity (Mon) */}
                    <th className="py-2 px-2 sm:px-4 text-center">
                      {isBanglaMode ? "পরিমাণ (মন)" : "Quantity (Mon)"}
                    </th>
                    <th className="py-2 px-2 sm:px-4 text-center">
                      {isBanglaMode ? "তৈরি করেছেন" : "Created By"}
                    </th>
                    <th className="py-2 px-2 sm:px-4 text-right">
                      {isBanglaMode ? "অ্যাকশন" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product, index) => (
                    <tr key={index} className="border-t hover:bg-gray-100">
                      <td className="py-2 px-2 sm:px-4 text-left">
                        {formatReadableDate(product?.production_date)}
                      </td>
                      <td className="py-2 px-2 sm:px-4 text-center">
                        {product?.production_chalan ||
                          (isBanglaMode ? "অনুপলব্ধ" : "N/A")}
                      </td>
                      <td className="py-2 px-2 sm:px-4 text-center">
                        <div className="space-y-1">
                          {(product?.production_packages || []).map(
                            (pkg, pkgIndex) => (
                              <div key={pkgIndex}>
                                <span className="font-medium">
                                  {pkg.supply_product_name || "Unknown"}
                                </span>
                              </div>
                            )
                          )}
                          {(!product?.production_packages ||
                            product.production_packages.length === 0) && (
                              <span className="text-gray-500 italic">
                                {isBanglaMode ? "কোন পণ্য নেই" : "No products"}
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="py-2 px-2 sm:px-4 text-center">
                        {isBanglaMode ? convertToBengaliNumbers(product?.total_bags_count || 0) : (product?.total_bags_count || 0)}
                      </td>
                      <td className="py-2 px-2 sm:px-4 font-medium text-center">
                        {product?.total_bags_count > 0
                          ? isBanglaMode 
                            ? convertToBengaliNumbers((product.total_quantity / product.total_bags_count).toFixed(2)) + " কেজি"
                            : (product.total_quantity / product.total_bags_count).toFixed(2) + " kg"
                          : "N/A"}
                      </td>

                      {/* ✅ Quantity in KG */}
                      <td className="py-2 px-2 sm:px-4 font-medium text-center">
                        {isBanglaMode ? convertToBengaliNumbers(product?.total_quantity || 0) + " কেজি" : (product?.total_quantity || 0) + " kg"}
                      </td>

                      {/* ✅ Quantity in Mon (1 mon = 40 kg) */}
                      <td className="py-2 px-2 sm:px-4 font-medium text-center">
                        {isBanglaMode 
                          ? convertToBengaliNumbers((product?.total_quantity / 40).toFixed(2)) + " মন"
                          : (product?.total_quantity / 40).toFixed(2) + " Mon"}
                      </td>
                      <td className="py-2 px-2 sm:px-4 text-center">{product?.created_by_name || "N/A"}</td>
                      {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditProduct(product)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট করুন" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(product.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "মুছে ফেলুন" : "Delete"}
                      </button>
                    </td> */}

                      <td className="py-2 px-2 sm:px-4 space-x-1 text-right">
                        <div className="justify-center space-x-2 sm:space-x-4 w-[80px]">
                          {canEdit && (
                          <button
                            onClick={() => handleEditProduct(product)}
                            title="Update"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-4 w-4 sm:h-5 sm:w-5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>
                          )}
                          {canDelete && (
                          <button
                            onClick={() => handleDeleteProduct(product.id)}
                            title="Delete"
                            className="p-1 text-red-600 rounded hover:bg-red-100"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-4 w-4 sm:h-5 sm:w-5"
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
            </div>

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
        <div className="fixed inset-0 flex justify-center items-center bg-black bg-opacity-50 p-4 z-50">
          <div className="bg-white p-4 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto relative shadow-xl">
            {isEditLoading ? (
              <div className="text-center py-12">
                <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                <div className="text-sm mt-2">Loading...</div>
              </div>
            ) : (
              <>
                {/* Close Button */}
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="absolute top-2 right-2 text-red-500 text-lg font-bold"
                >
                  ✖
                </button>
                <h2 className="text-lg text-center font-semibold mb-3">
                  {isAdding
                    ? isBanglaMode
                      ? "প্রোডাকশন"
                      : "Production"
                    : isBanglaMode
                      ? "এডিট প্রোডাক্ট"
                      : "Edit Product"}
                </h2>

                {fieldUpdateStatus && (
                  <div className="mb-3 p-2 bg-yellow-100 text-center text-yellow-800 rounded text-sm">
                    {fieldUpdateStatus}
                  </div>
                )}

                {requiredFildMessage && (
                  <div className="mb-3 p-2 bg-blue-100 text-center text-blue-800 rounded text-sm">
                    {requiredFildMessage}
                  </div>
                )}
                <form autoComplete="off" className="space-y-4">
                  {/* Production Chalan (only for adding) */}
                  {isAdding && (
                    <div className="flex items-center">
                      <label className="w-1/3 text-right pr-2 text-sm">
                        {isBanglaMode ? "চালান" : "Chalan"}
                      </label>
                      <input
                        type="text"
                        name="production_chalan"
                        value={newChalan || ""}
                        onChange={handleChange}
                        className="border border-gray-300 rounded w-2/3 p-2"
                        placeholder={
                          isBanglaMode ? "চালান নম্বর" : "Chalan Number"
                        }
                      />
                    </div>
                  )}

                  {/* Production Date */}
                  <div className="flex items-center">
                    <label className="w-1/3 text-right pr-2 text-sm">
                      {isBanglaMode ? "প্রোডাকশন তারিখ" : "Production Date"}
                    </label>
                    <input
                      ref={dateInputRef}
                      type="date"
                      name="production_date"
                      value={
                        newProduct.production_date
                          ? newProduct.production_date.slice(0, 10)
                          : ""
                      }
                      onChange={handleChange}
                      className="border border-gray-300 rounded w-2/3 p-2"
                    />
                  </div>

                  {/* Factory */}
                  <div className="flex items-center">
                    <label className="w-1/3 text-right pr-2 text-sm">
                      {isBanglaMode ? "ফ্যাক্টরি" : "Factory"}
                    </label>
                    <select
                      name="factory_id"
                      value={newProduct.factory_id}
                      onChange={handleChange}
                      className="border border-gray-300 rounded w-2/3 p-2"
                    >
                      <option value="" disabled>
                        {isBanglaMode
                          ? "ফ্যাক্টরি নির্বাচন করুন"
                          : "Select Factory"}
                      </option>
                      {factories.map((factory) => (
                        <option key={factory.id} value={factory.id}>
                          {factory.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Supply Warehouse */}
                  <div className="flex items-center">
                    <label className="w-1/3 text-right pr-2 text-sm">
                      {isBanglaMode ? "গুদাম" : "Warehouse"}
                    </label>
                    <select
                      name="supply_warehouse_id"
                      value={newProduct.supply_warehouse_id}
                      onChange={(e) => {
                        handleChange(e);
                      }}
                      className="border border-gray-300 rounded w-2/3 p-2"
                    >
                      <option value="" disabled>
                        {isBanglaMode
                          ? "গুদাম নির্বাচন করুন"
                          : "Select Warehouse"}
                      </option>
                      {warehouses.map((warehouse) => (
                        <option key={warehouse.id} value={warehouse.id}>
                          {warehouse.warehouse_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Warehouse Info */}
                  {/* {newProduct.supply_warehouse_id && (
                    <div className="bg-blue-50 p-2 rounded border-l-4 border-blue-400">
                      <div className="text-xs flex justify-between">
                        <span>
                          {isBanglaMode ? "উপলব্ধ পণ্য:" : "Products:"} <span className="font-bold text-green-600">{supplyProductNameList.length}</span>
                        </span>
                        {(newProduct.production_all_products?.length || 0) > 0 && (
                          <span>
                            {isBanglaMode ? "নির্বাচিত:" : "Selected:"} <span className="font-bold">{newProduct.production_all_products?.length || 0}</span> | <span className="font-bold text-green-600">{newProduct.total_quantity} kg</span>
                          </span>
                        )}
                      </div>
                    </div>
                  )} */}



                  {/* Supply Product Name */}
                  <div className="flex items-center">
                    <label className="w-1/3 text-right pr-2 text-sm">
                      {isBanglaMode ? "সরবরাহ পণ্য নাম" : "Supply Product Name"}
                    </label>
                    <div className="w-2/3">
                      {loadingProducts ? (
                        <div className="border border-gray-300 rounded w-full p-2">
                          {isBanglaMode
                            ? "পণ্য লোড হচ্ছে..."
                            : "Loading products..."}
                        </div>
                      ) : (
                        <select
                          name="supply_product_id"
                          value={newProduct.supply_product_id}
                          onChange={handleChange}
                          className="border border-gray-300 rounded w-full p-2"
                          disabled={
                            loadingProducts || !newProduct.supply_warehouse_id
                          }
                        >
                          <option value="">
                            {!newProduct.supply_warehouse_id
                              ? isBanglaMode
                                ? "প্রথমে গুদাম নির্বাচন করুন"
                                : "Select Warehouse First"
                              : supplyProductNameList.length === 0
                                ? isBanglaMode
                                  ? "এই গুদামে কোন পণ্য নেই"
                                  : "No products in this warehouse"
                                : isBanglaMode
                                  ? "সরবরাহ পণ্য নির্বাচন করুন"
                                  : "Select Supply Product"}
                          </option>
                          {supplyProductNameList.map((product) => {
                            const alreadyUsed =
                              newProduct.production_all_products
                                .filter(
                                  (p, index) =>
                                    p.supply_product_id ===
                                    product.id.toString() &&
                                    index !== newProduct.editIndex
                                )
                                .reduce((sum, p) => sum + p.quantity, 0);
                            const remaining = product.quantity - alreadyUsed;

                            return (
                              <option
                                key={product.id}
                                value={product.id}
                                disabled={remaining <= 0}
                                className={remaining <= 0 ? "text-red-500" : ""}
                              >
                                {product.supply_product_name}
                                {` (${isBanglaMode ? "স্টক" : "Stock"
                                  }: ${remaining}${isBanglaMode ? "কেজি" : "kg"}${remaining <= 0
                                    ? ` - ${isBanglaMode ? "শেষ" : "Out of Stock"
                                    }`
                                    : ""
                                  })`}
                              </option>
                            );
                          })}
                        </select>
                      )}

                      {newProduct.supply_product_id && (
                        <div className="mt-2 text-sm text-gray-700">
                          {(() => {
                            const selectedProduct = supplyProductNameList.find(
                              (p) => p.id === parseInt(newProduct.supply_product_id)
                            );

                            return (
                              <div>
                                <span className="font-medium">
                                  {isBanglaMode ? "উপলব্ধ ব্যাগ:" : "Available Bags:"}
                                </span>{" "}
                                <span className="font-semibold text-blue-700">
                                  {availableWeights.reduce((sum, w) => sum + (w.total_bags || 0), 0)}
                                </span>
                                <span className="mx-2 text-gray-400">|</span>
                                <span className="font-medium">
                                  {isBanglaMode
                                    ? "উপলব্ধ পরিমাণ (কেজি):"
                                    : "Available Quantity (kg):"}
                                </span>{" "}
                                <span className="font-semibold text-blue-700">
                                  {availableWeights.reduce((sum, w) => sum + (w.total_quantity || 0), 0)} kg
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Number of Bags */}
                  <div className="flex items-center">
                    <label className="w-1/3 text-right pr-2">
                      {isBanglaMode ? "বস্তার সংখ্যা" : "Number of Bags"}
                      <span className="text-red-500 ml-1">*</span>
                    </label>
                    <div className="w-2/3">
                      <MultiLangNumberInput
                        name="bags_count"
                        placeholder={isBanglaMode ? "বস্তার সংখ্যা" : "Number of Bags"}
                        value={newProduct.bags_count}
                        onChange={handleChange}
                        className="border border-gray-300 rounded w-full p-3"
                        required
                        min={1}
                        max={selectedWeight?.total_bags || undefined}
                        allowDecimals={false}
                        allowNegative={false}
                        enabledLanguages={['bn', 'en']}
                        preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                      />
                      {selectedWeight && (
                        <div className="text-xs text-blue-600 mt-1">
                          {isBanglaMode
                            ? `সর্বোচ্চ ${selectedWeight.total_bags} বস্তা পাওয়া যায় (${selectedWeight.weight_per_bag}kg প্রতি বস্তা)`
                            : `Max ${selectedWeight.total_bags} bags available (${selectedWeight.weight_per_bag}kg per bag)`}
                        </div>
                      )}
                      {newProduct.weight_per_bag && !selectedWeight && (
                        <div className="text-xs text-orange-600 mt-1">
                          {isBanglaMode
                            ? "ওজন নির্বাচন করুন সর্বোচ্চ বস্তা দেখতে"
                            : "Select weight to see max available bags"}
                        </div>
                      )}
                      {validationErrors.bags && (
                        <p className="text-red-500 text-sm mt-1">
                          {validationErrors.bags}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Product Quantity (Manual) */}
                  <div className="flex items-center">
                    <label className="w-1/3 text-right pr-2">
                      {isBanglaMode
                        ? "পণ্য পরিমাণ (কেজি)"
                        : "Product Quantity (kg)"}
                      <span className="text-red-500 ml-1">*</span>
                    </label>
                    <div className="w-2/3">
                      <MultiLangNumberInput
                        name="supply_product_quantity"
                        placeholder={
                          isBanglaMode
                            ? "পণ্য পরিমাণ লিখুন"
                            : "Enter product quantity"
                        }
                        value={newProduct.supply_product_quantity}
                        onChange={handleChange}
                        className="border border-gray-300 rounded w-full p-3"
                        enabledLanguages={['bn', 'en']}
                        preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                        allowDecimals={true}
                        allowNegative={false}
                      />
                      {validationErrors.quantity && (
                        <p className="text-red-500 text-sm mt-1">
                          {validationErrors.quantity}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Add Product Button */}
                  <div className="flex items-center">
                    <div className="w-1/3"></div>
                    <button
                      type="button"
                      onClick={
                        newProduct.editIndex !== null
                          ? handleUpdateProductInList
                          : handleAddProductToList
                      }
                      className={`px-6 py-2 rounded text-white ${newProduct.editIndex !== null
                          ? "bg-green-500 hover:bg-green-600"
                          : "bg-blue-500 hover:bg-blue-600"
                        }`}
                    >
                      {newProduct.editIndex !== null
                        ? isBanglaMode
                          ? "পণ্য আপডেট করুন"
                          : "Update Product"
                        : isBanglaMode
                          ? "পণ্য যোগ করুন"
                          : "Add Product"}
                    </button>
                  </div>

                  {/* Enhanced Production Products List with Better Bag/Weight Display */}
                  {(newProduct.production_all_products?.length || 0) > 0 && (
                    <div className="border-t pt-4 mt-4">
                      <h4 className="font-semibold mb-3 text-sm">
                        {isBanglaMode ? "নির্বাচিত পণ্য" : "Selected Products"}
                        {` (${newProduct.production_all_products?.length || 0})`}
                      </h4>
                      <div className="overflow-x-auto max-h-56 overflow-y-auto">
                        <table className="w-full text-sm border border-gray-200 rounded">
                          <thead className="bg-gray-100 sticky top-0">
                            <tr>
                              <th className="px-3 py-2 border-b font-medium text-gray-700 text-left">
                                {isBanglaMode ? "পণ্য" : "Product"}
                              </th>
                              <th className="px-3 py-2 border-b font-medium text-gray-700 text-center">
                                {isBanglaMode ? "গুদাম" : "Warehouse"}
                              </th>
                              <th className="px-3 py-2 border-b font-medium text-gray-700 text-center">
                                {isBanglaMode ? "বস্তা" : "Bags"}
                              </th>
                              <th className="px-3 py-2 border-b font-medium text-gray-700 text-center">
                                {isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (kg)"}
                              </th>
                              <th className="px-3 py-2 border-b font-medium text-gray-700 text-right">
                                {isBanglaMode ? "অ্যাকশন" : "Action"}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {(newProduct.production_all_products || []).map(
                              (product, index) => (
                                <tr
                                  key={index}
                                  className="border-b last:border-b-0 hover:bg-gray-50"
                                >
                                  <td className="px-3 py-2 font-medium text-gray-800">
                                    {product.product_name}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600 text-xs">
                                    {product.warehouse_name}
                                  </td>
                                  <td className="px-3 py-2 text-center font-bold text-blue-600">
                                    {product.bags_count}
                                  </td>
                                  <td className="px-3 py-2 text-center font-bold text-blue-600">
                                    {product.quantity}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <button
                                        type="button"
                                        title={isBanglaMode ? "সম্পাদনা" : "Edit"}
                                        onClick={() => handleEditProductInList(index)}
                                        className="p-1 text-blue-600 rounded hover:bg-blue-100 transition-colors"
                                      >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                        </svg>
                                      </button>
                                      <button
                                        type="button"
                                        title={isBanglaMode ? "মুছুন" : "Remove"}
                                        onClick={() => handleRemoveProductFromList(index)}
                                        className="p-1 text-red-600 rounded hover:bg-red-100 transition-colors"
                                      >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                          <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                        </svg>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              )
                            )}
                          </tbody>
                          <tfoot className="bg-blue-50">
                            <tr>
                              <td colSpan={2} className="px-3 py-2 text-sm font-semibold text-gray-700">
                                {isBanglaMode ? "সর্বমোট সারাংশ:" : "Grand Total Summary:"}
                              </td>
                              <td className="px-3 py-2 text-center font-bold text-blue-600">
                                {(newProduct.production_all_products || []).reduce(
                                  (sum, p) => sum + (p.bags_count || 0),
                                  0
                                )}
                              </td>
                              <td className="px-3 py-2 text-center font-bold text-blue-600">
                                {(newProduct.production_all_products || [])
                                  .reduce((sum, p) => sum + (p.quantity || 0), 0)
                                  .toFixed(2)}
                              </td>
                              <td></td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Remark TextField */}
                  <div className="flex items-center">
                    <label className="w-1/3 text-right pr-2">
                      {isBanglaMode ? "মন্তব্য" : "Remarks"}
                    </label>
                    <input
                      type="text"
                      name="remarks"
                      placeholder={isBanglaMode ? "মন্তব্য" : "Remarks"}
                      value={newProduct.remarks}
                      onChange={handleChange}
                      className="border border-gray-300 rounded w-2/3 p-3"
                    />
                  </div>
                </form>
                {/* Action Buttons */}
                <div className="flex justify-end space-x-4 mt-4">
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="bg-gray-500 text-white px-4 py-2 rounded"
                  >
                    {isBanglaMode ? "বাতিল" : "Cancel"}
                  </button>
                  <button
                    onClick={handleSaveProduct}
                    className="bg-green-500 text-white px-4 py-2 rounded"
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
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default ProductionStock;
