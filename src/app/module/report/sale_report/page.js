"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
// Import the reusable company header utility from hatchery report
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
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

const formatCustomerDisplayName = (customer = {}) => {
  const orgName = customer?.customer_organization_name?.toString().trim();
  const customerName = customer?.customer_name?.toString().trim();
  const ownerName = customer?.owner_name?.toString().trim();
  const personName = customerName || ownerName;

  if (orgName && personName) return `${orgName} (${personName})`;
  return orgName || personName || "N/A";
};

const getOrganizationName = (sale = {}) =>
  sale?.customer_organization_name?.toString().trim() || "N/A";

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeSaleProducts = (products = []) => {
  if (!Array.isArray(products)) return [];

  return products.map((product) => ({
    ...product,
    quantity: toNumber(product?.quantity),
    product_unit_price: toNumber(product?.product_unit_price),
    product_total_price: toNumber(product?.product_total_price),
    product_unit_additional_price: toNumber(product?.product_unit_additional_price),
    product_unit_discount_price: toNumber(product?.product_unit_discount_price),
  }));
};

const normalizeSaleNumericFields = (sale = {}) => ({
  ...sale,
  customer_balance: toNumber(sale?.customer_balance),
  total_quantity: toNumber(sale?.total_quantity),
  total_sale_amount: toNumber(sale?.total_sale_amount),
  total_amount: toNumber(sale?.total_amount),
  paid_amount: toNumber(sale?.paid_amount),
  due_amount: toNumber(sale?.due_amount),
  other_cost: toNumber(sale?.other_cost),
  additional_cost: toNumber(sale?.additional_cost),
  overall_discount: toNumber(sale?.overall_discount),
  discount: toNumber(sale?.discount),
  transportion_cost: toNumber(sale?.transportion_cost ?? sale?.transport_cost),
  transport_cost: toNumber(sale?.transport_cost ?? sale?.transportion_cost),
});

const SaleReport = () => {
  // UPDATED: Using reusable company header utility from hatchery report
  // This replaces the old custom createPrintableCompanyHeader function with 
  // the centralized utility from companyHeaderUtils.js for consistency
  
  const [sales, setSales] = useState([]);
  const [allSales, setAllSales] = useState([]); // Add this for PDF generation
  const [filters, setFilters] = useState({
    customer_name: "",
    invoice_number: "",
    startDate: "",
    endDate: "",
    detailsFilter: "without",
    filterType: "all", // 'all', 'product', or 'customer'
    product_id: "",
    customer_id: "",
    category_id: "",
  });
  const [selectedSale, setSelectedSale] = useState(null);

  // States for sidebar collapse and dark mode
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("report_sale_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("report_sale_report_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "sale_report");
  const [areaInfo, setAreaInfo] = useState([]);

  // State to track if component is mounted (client-side)
  const [isMounted, setIsMounted] = useState(false);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);

  // Add ref for PDF generation
  const componentRef = useRef(null);
  const debounceTimeout = useRef(null);

  useEffect(() => {
    // Set mounted to true and run only in the client
    setIsMounted(true);

    // Only access localStorage after component is mounted (client-side)
    if (typeof window !== "undefined") {
      const savedBarMode = localStorage.getItem("isBarMode") === "true";
      const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
      setIsBarMode(savedBarMode);
      setIsBanglaMode(savedBanglaMode);
    }
  }, []);

  // Fixed date formatting function to prevent hydration errors
  const formatDateConsistently = (date = new Date()) => {
    if (!isMounted || typeof window === "undefined") {
      // Return a consistent format during SSR
      return "";
    }

    try {
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
    } catch (error) {
      console.error("Error formatting date:", error);
      return "";
    }
  };

  // Fixed time formatting function
  const formatTimeConsistently = (date = new Date()) => {
    if (!isMounted || typeof window === "undefined") {
      return "";
    }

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

  // ENHANCED PDF GENERATION FUNCTION for Sale Report
  // Alternative: Separate function to fetch all data on-demand
  const fetchAllDataForPDF = async () => {
    if (!token) {
      setFeedbackMessage("Authentication token not available");
      return [];
    }

    setLoading(true);
    setFeedbackMessage("Loading all data for PDF generation...");

    try {
      const params = {
        all: true,
      };

      // Apply current filters to PDF data
      if (filters.customer_name) {
        params.customer_name = filters.customer_name;
      }
      if (filters.invoice_number) {
        params.invoice_number = filters.invoice_number;
      }
      if (filters.startDate) {
        params.startDate = filters.startDate;
      }
      if (filters.endDate) {
        params.endDate = filters.endDate;
      }

      // New filters
      if (filters.filterType === "product" && filters.product_id) {
        params.product_id = filters.product_id;
      }
      if (filters.filterType === "customer" && filters.customer_id) {
        params.customer_id = filters.customer_id;
      }
      if (filters.filterType === "category") {
        params.filter_mode = "category";
      }
      if (filters.filterType === "category" && filters.category_id) {
        params.category_id = filters.category_id;
      }

      const response = await axios.get("/api/auth/report/sale_report", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      let processedSales = [];

      if (response.data && Array.isArray(response.data.sales)) {
        // Handle product/customer filtered response shape
        if (
          (filters.filterType === "product" && filters.product_id) ||
          (filters.filterType === "customer" && filters.customer_id) ||
          filters.filterType === "category"
        ) {
          processedSales = response.data.sales.map((sale) => {
            const normalizedProducts = normalizeSaleProducts([
              {
                product_code: sale.product_code || "",
                product_package: sale.product_name || "Product",
                product_unit_price: sale.product_unit_price || 0,
                quantity: sale.quantity || 0,
                product_total_price: sale.product_total_price || 0,
              },
            ]);

            return normalizeSaleNumericFields({
              id: sale.sale_id || sale.id,
              invoice_number:
                sale.invoice_number || `INV-${sale.sale_id || sale.id || "N/A"}`,
              customer_organization_name: sale.customer_organization_name || "",
              customer_name: sale.customer_name || sale.owner_name || "N/A",
              customer_mobile: sale.customer_mobile || "N/A",
              area_id: sale.area_id || null,
              sale_date:
                sale.sale_date ||
                sale.created_at ||
                sale.updated_at ||
                new Date().toISOString(),
              product_code: sale.product_code || "",
              product_name: sale.product_name || "Product",
              product_package_id: sale.product_package_id || null,
              quantity: sale.quantity || 0,
              product_total_price: sale.product_total_price || 0,
              total_quantity: sale.quantity,
              total_sale_amount: sale.product_total_price,
              total_amount: sale.product_total_price,
              sale_products: normalizedProducts,
              sale_products_all: JSON.stringify(normalizedProducts),
            });
          });
        } else {
          // Handle regular response
          processedSales = response.data.sales.map((sale) => {
            let parsedProducts = [];
            try {
              parsedProducts = JSON.parse(sale.sale_products_all || "[]");
            } catch (error) {
              console.error(
                "Error parsing sale_products_all for sale:",
                sale.id,
                error
              );
            }

            return normalizeSaleNumericFields({
              ...sale,
              customer_organization_name: sale.customer_organization_name || "",
              customer_name: sale.customer_name || sale.owner_name || "N/A",
              sale_products: normalizeSaleProducts(parsedProducts),
            });
          });
        }

        setAllSales(processedSales);
        setFeedbackMessage(
          `✅ Loaded ${processedSales.length} records for PDF`
        );
        console.log("✅ All sales loaded for PDF:", processedSales.length);

        return processedSales;
      } else {
        throw new Error("Invalid response format from server");
      }
    } catch (error) {
      console.error("❌ Error fetching all sales for PDF:", error);
      setFeedbackMessage(`Failed to load data for PDF: ${error.message}`);
      setAllSales([]);
      return [];
    } finally {
      setLoading(false);
    }
  };

  // ENHANCED PDF generation function
  const handleDownloadPDF = async () => {
    if (!isMounted || typeof window === "undefined") return;

    try {
      let salesData = [];

      // Method 1: Use existing allSales if available and recent
      if (allSales && allSales.length > 0) {
        salesData = allSales;
        console.log("📄 Using existing allSales data:", salesData.length);
      } else {
        // Method 2: Fetch fresh data for PDF
        console.log("📄 Fetching fresh data for PDF...");
        salesData = await fetchAllDataForPDF();
      }

      // Verify we have data
      if (!salesData || salesData.length === 0) {
        setFeedbackMessage("❌ No data available for PDF generation");
        return;
      }

      console.log("📄 Generating PDF with", salesData.length, "records");
      setFeedbackMessage(
        `📄 Generating PDF with ${salesData.length} records...`
      );

      const html2pdf = (await import("html2pdf.js")).default;

      const currentDate = new Date();
      const formattedDate = isMounted
        ? formatDateConsistently(currentDate)
        : "";
      const formattedTime = isMounted
        ? formatTimeConsistently(currentDate)
        : "";

      // Determine report title based on filter
      const reportTitle = isBanglaMode ? "বিক্রয় রিপোর্ট" : "Sales Report";

      // Generate dynamic company header using the reusable utility from hatchery report
      setFeedbackMessage("Generating header...");
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      // Create PDF content element
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "100%";
      pdfElement.style.maxWidth = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.boxSizing = "border-box";
      pdfElement.style.margin = "0 auto";

      // Determine if we need to show details based on filter
      const showDetails = filters.detailsFilter === "with";

      // Ensure we have consistent values for PDF generation
      const currentBanglaMode = isMounted ? isBanglaMode : false;
      const isCategoryFilter = filters.filterType === "category";

      const selectedCategory = categories.find(
        (category) =>
          String(category.product_cat_id) === String(filters.category_id)
      );
      const selectedCategoryName =
        selectedCategory?.product_cat_name ||
        (currentBanglaMode ? "সকল ক্যাটাগরি" : "All Categories");

      const categoryMap = new Map();
      if (isCategoryFilter) {
        salesData.forEach((sale) => {
          const saleProducts = Array.isArray(sale.sale_products) && sale.sale_products.length > 0
            ? sale.sale_products
            : [
                {
                  product_package: sale.product_name,
                  quantity: sale.quantity ?? sale.total_quantity,
                  product_total_price: sale.product_total_price ?? sale.total_sale_amount,
                  product_unit_price: sale.product_unit_price,
                },
              ];

          saleProducts.forEach((product) => {
            const productName =
              product.product_package ||
              product.product_name ||
              sale.product_name ||
              "N/A";
            const quantity = toNumber(product.quantity);
            const totalAmount = toNumber(
              product.product_total_price ??
                toNumber(product.product_unit_price) * toNumber(product.quantity)
            );
            const key = productName;

            if (!categoryMap.has(key)) {
              categoryMap.set(key, {
                productName,
                quantity: 0,
                totalAmount: 0,
              });
            }

            const current = categoryMap.get(key);
            current.quantity += quantity;
            current.totalAmount += totalAmount;
          });
        });
      }

      const categoryRows = Array.from(categoryMap.values());
      const categoryTotalQuantity = categoryRows.reduce(
        (sum, row) => sum + toNumber(row.quantity),
        0
      );
      const categoryTotalAmount = categoryRows.reduce(
        (sum, row) => sum + toNumber(row.totalAmount),
        0
      );

      // Only proceed with PDF generation if we're on the client side
      if (!isMounted || typeof window === "undefined") {
        setFeedbackMessage(
          "PDF generation is only available on the client side"
        );
        return;
      }

      const categoryPDFTableHTML = `
      <div style="margin-bottom: 8px; font-size: 12px; font-weight: bold; color: #374151;">
        ${currentBanglaMode ? "নির্বাচিত ক্যাটাগরি:" : "Selected Category:"} ${selectedCategoryName}
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 20px;">
        <thead>
          <tr style="background-color: #f5f5f5;">
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 50%;">
              ${currentBanglaMode ? "পণ্যের তথ্য" : "Product Information"}
            </th>
            <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 20%;">
              ${currentBanglaMode ? "পরিমাণ (ব্যাগ)" : "Quantity (Bag)"}
            </th>
            <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 30%;">
              ${currentBanglaMode ? "মোট" : "Total"}
            </th>
          </tr>
        </thead>
        <tbody>
          ${categoryRows
            .map(
              (row, index) => `
            <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
              <td style="padding: 6px 4px; border: 1px solid #ddd;">
                ${row.productName}
              </td>
              <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">
                ${
                  currentBanglaMode
                    ? convertToBengaliNumbers(row.quantity.toLocaleString())
                    : row.quantity.toLocaleString()
                }
              </td>
              <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">
                ${
                  currentBanglaMode
                    ? convertToBengaliNumbers(row.totalAmount.toLocaleString())
                    : row.totalAmount.toLocaleString()
                }
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
        <tfoot>
          <tr style="background-color: #e9e9e9; font-weight: bold;">
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">
              ${currentBanglaMode ? "মোট" : "TOTAL"}
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">
              ${
                currentBanglaMode
                  ? convertToBengaliNumbers(categoryTotalQuantity.toLocaleString())
                  : categoryTotalQuantity.toLocaleString()
              }
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">
              ${
                currentBanglaMode
                  ? convertToBengaliNumbers(categoryTotalAmount.toLocaleString())
                  : categoryTotalAmount.toLocaleString()
              }
            </td>
          </tr>
        </tfoot>
      </table>`;

      pdfElement.innerHTML = `
<!-- Dynamic Company Header -->
<div style="text-align: center; margin-bottom: 15px;">
${companyHeaderHTML}
</div>

  ${isCategoryFilter ? categoryPDFTableHTML : `
  <!-- Data Table -->
  <table style="width: 100%; border-collapse: collapse; font-size: ${
        showDetails ? "7px" : "10px"
      }; margin-bottom: 20px;">
        <thead>
          <tr style="background-color: #f5f5f5;">
            ${
              showDetails
                ? `
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "ইনভয়েস নং" : "Invoice No"}
            </th>
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "তারিখ" : "Date"}
            </th>
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 12%;">
              ${isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
            </th>
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 12%;">
              ${isBanglaMode ? "গ্রাহকের নাম" : "Customer Name"}
            </th>
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 10%;">
              ${isBanglaMode ? "কর্মচারীর নাম" : "Employee Name"}
            </th>
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 12%;">
              ${isBanglaMode ? "পণ্যের নাম" : "Product Name"}
            </th>
            <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "দর" : "Price"}
            </th>
            <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "পরিমাণ" : "Quantity"}
            </th>
            <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "অতিরিক্ত খরচ" : "Additional Cost"}
            </th>
            <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "পরিবহন খরচ" : "Transport Cost"}
            </th>
            <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "ছাড়" : "Discount"}
            </th>
            <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 10%;">
              ${isBanglaMode ? "মোট" : "Total"}
            </th>`
                : `
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 6%;">
              ${isBanglaMode ? "ক্রমিক" : "SL"}
            </th>
            <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 12%;">
              ${isBanglaMode ? "তারিখ" : "Date"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 15%;">
              ${isBanglaMode ? "ইনভয়েস নং" : "Invoice No"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 20%;">
              ${isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 20%;">
              ${isBanglaMode ? "গ্রাহকের নাম" : "Customer Name"}
            </th>
            <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 15%;">
              ${isBanglaMode ? "মোট টাকা" : "Total Amount"}
            </th>`
            }
          </tr>
        </thead>
        <tbody>
          ${salesData
            .map((sale, index) => {
              const saleProducts = Array.isArray(sale.sale_products)
                ? sale.sale_products
                : sale.sale_products_all
                ? JSON.parse(sale.sale_products_all || "[]")
                : [];

              if (showDetails) {
                // Generate rows for detailed view - one row per product
                const productRows =
                  saleProducts.length > 0
                    ? saleProducts
                        .map((product, productIndex) => {
                          const productTotal =
                            (product.quantity || 0) *
                            (product.product_unit_price || 0);
                          const additionalCosts =
                            sale.other_cost || sale.additional_cost || 0;
                          const transportCost = sale.transportion_cost || 0;
                          const discount =
                            sale.overall_discount || sale.discount || 0;
                          const correctTotal =
                            productTotal +
                            additionalCosts +
                            discount -
                            transportCost;

                          return `
                      <tr style="${
                        index % 2 === 0 ? "background-color: #fafafa;" : ""
                      }">
                        <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? sale?.invoice_number || "N/A"
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? sale?.sale_date
                                ? formatDateConsistently(
                                    new Date(sale.sale_date)
                                  )
                                : "N/A"
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? (sale?.customer_organization_name || "N/A").substring(0, 15)
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? (sale?.customer_name || "N/A").substring(0, 15)
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? (sale?.employee_name || "N/A").substring(0, 10)
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                          ${
                            product.product_package ||
                            product.product_name ||
                            "N/A"
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${parseFloat(
                            product.product_unit_price || 0
                          ).toLocaleString()}
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            isBanglaMode 
                              ? convertToBengaliNumbers(parseFloat(product.quantity || 0).toLocaleString())
                              : parseFloat(product.quantity || 0).toLocaleString()
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? parseFloat(additionalCosts).toLocaleString()
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? parseFloat(transportCost).toLocaleString()
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? parseFloat(discount).toLocaleString()
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? parseFloat(correctTotal).toLocaleString()
                              : parseFloat(productTotal).toLocaleString()
                          }
                        </td>
                      </tr>`;
                        })
                        .join("")
                    : `
                  <tr style="${
                    index % 2 === 0 ? "background-color: #fafafa;" : ""
                  }">
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                      ${sale?.invoice_number || "N/A"}
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                      ${
                        sale?.sale_date
                          ? formatDateConsistently(new Date(sale.sale_date))
                          : "N/A"
                      }
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                      ${(sale?.customer_organization_name || "N/A").substring(0, 15)}
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                      ${(sale?.customer_name || "N/A").substring(0, 15)}
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                      ${(sale?.employee_name || "N/A").substring(0, 10)}
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">—</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">0</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">0</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${parseFloat(
                      sale.other_cost || sale.additional_cost || 0
                    ).toLocaleString()}</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${parseFloat(
                      sale.transportion_cost || 0
                    ).toLocaleString()}</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${parseFloat(
                      sale.overall_discount || sale.discount || 0
                    ).toLocaleString()}</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${parseFloat(
                      sale?.total_amount || 0
                    ).toLocaleString()}</td>
                  </tr>`;

                // Add total row for this sale
                const totalPriceSum = saleProducts.reduce(
                  (acc, p) => acc + (Number(p.product_unit_price) || 0),
                  0
                );
                const totalQuantitySum = saleProducts.reduce(
                  (acc, p) => acc + (Number(p.quantity) || 0),
                  0
                );
                const additionalCosts =
                  sale.other_cost || sale.additional_cost || 0;
                const transportCost = sale.transportion_cost || 0;
                const discount = sale.overall_discount || sale.discount || 0;
                const productTotal = saleProducts.reduce(
                  (acc, p) =>
                    acc +
                    (Number(p.product_unit_price) || 0) *
                      (Number(p.quantity) || 0),
                  0
                );
                const correctTotal =
                  productTotal + additionalCosts + discount - transportCost;

                const totalRow = `
                <tr style="background-color: #f0f0f0; font-weight: bold;">
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;" colspan="6">
                    ${isBanglaMode ? "মোট" : "Total"}
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${totalPriceSum.toLocaleString()}
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${totalQuantitySum.toLocaleString()}
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${parseFloat(additionalCosts).toLocaleString()}
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${parseFloat(transportCost).toLocaleString()}
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${parseFloat(discount).toLocaleString()}
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${parseFloat(correctTotal).toLocaleString()}
                  </td>
                </tr>`;

                return productRows + totalRow;
              } else {
                // Summary view
                return `
                <tr style="${
                  index % 2 === 0 ? "background-color: #fafafa;" : ""
                }">
                  <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">
                    ${isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1}
                  </td>
                  <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">
                    ${
                      sale?.sale_date
                        ? (isBanglaMode 
                            ? convertToBengaliNumbers(formatDateConsistently(new Date(sale.sale_date)))
                            : formatDateConsistently(new Date(sale.sale_date)))
                        : "N/A"
                    }
                  </td>
                  <td style="padding: 6px 4px; border: 1px solid #ddd;">
                    ${sale?.invoice_number || "N/A"}
                  </td>
                  <td style="padding: 6px 4px; border: 1px solid #ddd;">
                    ${(sale?.customer_organization_name || "N/A").substring(0, 25)}${
                  (sale?.customer_organization_name || "").length > 25 ? "..." : ""
                }
                  </td>
                  <td style="padding: 6px 4px; border: 1px solid #ddd;">
                    ${(sale?.customer_name || "N/A").substring(0, 25)}${
                  (sale?.customer_name || "").length > 25 ? "..." : ""
                }
                  </td>
                  <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode 
                        ? convertToBengaliNumbers(parseFloat(sale?.total_sale_amount || 0).toLocaleString())
                        : parseFloat(sale?.total_sale_amount || 0).toLocaleString()
                    }
                  </td>
                </tr>`;
              }
            })
            .join("")}
        </tbody>
        <tfoot>
          <tr style="background-color: #e9e9e9; font-weight: bold;">
            <td colspan="${
              showDetails ? "11" : "5"
            }" style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">
              ${isBanglaMode ? "মোট" : "TOTAL"}
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">
              ${
                isBanglaMode 
                  ? convertToBengaliNumbers(salesData
                      .reduce(
                        (sum, sale) => sum + parseFloat(sale?.total_sale_amount || 0),
                        0
                      )
                      .toLocaleString())
                  : salesData
                      .reduce(
                        (sum, sale) => sum + parseFloat(sale?.total_sale_amount || 0),
                        0
                      )
                      .toLocaleString()
              }
            </td>
          </tr>
        </tfoot>
      </table>
      `}


      <!-- Footer Section -->
      <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
        <div>
        </div>
        <div>
          <p style="margin: 0;">
            ${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${formattedDate}
          </p>
        </div>
      </div>

      <!-- Applied Filters Section (if any) -->
      ${
        filters.customer_name ||
        filters.invoice_number ||
        filters.startDate ||
        filters.endDate
          ? `
        <div style="margin-top: 15px; padding: 10px; background-color: #f9f9f9; border: 1px solid #ddd; font-size: 9px;">
          <p style="margin: 0 0 5px 0; font-weight: bold;">${
            isBanglaMode ? "প্রয়োগকৃত ফিল্টার:" : "Applied Filters:"
          }</p>
          ${
            filters.customer_name
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "গ্রাহকের নাম:" : "Customer Name:"
                } ${filters.customer_name}</p>`
              : ""
          }
          ${
            filters.invoice_number
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "ইনভয়েস নং:" : "Invoice No:"
                } ${filters.invoice_number}</p>`
              : ""
          }
          ${
            filters.startDate
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "শুরুর তারিখ:" : "Start Date:"
                } ${formatDateConsistently(new Date(filters.startDate))}</p>`
              : ""
          }
          ${
            filters.endDate
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "শেষ তারিখ:" : "End Date:"
                } ${formatDateConsistently(new Date(filters.endDate))}</p>`
              : ""
          }
        </div>
      `
          : ""
      }
    `;

      // Append to body temporarily for rendering
      document.body.appendChild(pdfElement);

      // PDF generation options
      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `sale-report-complete-${currentDate.getFullYear()}-${String(
          currentDate.getMonth() + 1
        ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
          2,
          "0"
        )}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          letterRendering: true,
          logging: false,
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

      setFeedbackMessage(
        `✅ PDF generated successfully with ${salesData.length} records!`
      );
      // Auto-clear success message after 2 seconds
      setTimeout(() => {
        setFeedbackMessage("");
      }, 2000);
    } catch (error) {
      console.error("❌ Error generating PDF:", error);
      setFeedbackMessage("❌ Failed to generate PDF. Please try again.");
    }
  };

  const handleDownloadXLSX = () => {
    try {
      const sourceForExport = allSales && allSales.length > 0 ? allSales : sales;

      const exportSales = sourceForExport.filter((sale) => {
        const { customer_name, invoice_number, startDate, endDate } = filters;
        const saleDateValue = sale.sale_date
          ? new Date(sale.sale_date).toISOString().slice(0, 10)
          : null;
        const matchesStartDate =
          !startDate || !saleDateValue || saleDateValue >= startDate;
        const matchesEndDate = !endDate || !saleDateValue || saleDateValue <= endDate;

        return (
          matchesStartDate &&
          matchesEndDate &&
          (!customer_name ||
            `${sale.customer_organization_name || ""} ${sale.customer_name || ""}`
              .toLowerCase()
              .includes(customer_name.toLowerCase())) &&
          (!invoice_number ||
            sale.invoice_number?.toLowerCase().includes(invoice_number.toLowerCase()))
        );
      });

      if (!exportSales || exportSales.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      let rows = [];

      if (filters.filterType === "category") {
        const productMap = new Map();

        exportSales.forEach((sale) => {
          const products = normalizeSaleProducts(sale?.sale_products || []);
          products.forEach((product) => {
            const productCode = product?.product_code || "N/A";
            const productName = product?.product_package || "N/A";
            const key = `${productCode}-${productName}`;
            const quantity = toNumber(product?.quantity);
            const totalAmount =
              toNumber(product?.product_total_price) ||
              toNumber(product?.product_unit_price) * quantity;

            if (!productMap.has(key)) {
              productMap.set(key, {
                "Product Code": productCode,
                "Product Name": productName,
                Quantity: 0,
                Total: 0,
              });
            }

            const current = productMap.get(key);
            current.Quantity += quantity;
            current.Total += totalAmount;
          });
        });

        rows = Array.from(productMap.values()).map((row, index) => ({
          SL: index + 1,
          ...row,
        }));

        rows.push({
          SL: "",
          "Product Code": "",
          "Product Name": "TOTAL",
          Quantity: rows.reduce((sum, row) => sum + toNumber(row.Quantity), 0),
          Total: rows.reduce((sum, row) => sum + toNumber(row.Total), 0),
        });
      } else if (filters.detailsFilter === "with") {
        rows = exportSales.flatMap((sale, saleIndex) => {
          const products = normalizeSaleProducts(sale?.sale_products || []);
          const safeProducts =
            products.length > 0
              ? products
              : [
                  {
                    product_package: "-",
                    product_unit_price: 0,
                    quantity: 0,
                    product_total_price: 0,
                  },
                ];

          const productTotal = safeProducts.reduce(
            (sum, p) => sum + toNumber(p.product_total_price),
            0
          );
          const transportCost =
            toNumber(sale?.transportion_cost) || toNumber(sale?.transport_cost);
          const grandTotal = productTotal + transportCost;

          return safeProducts.map((product, idx) => ({
            SL: idx === 0 ? saleIndex + 1 : "",
            "Invoice No": idx === 0 ? sale?.invoice_number || "N/A" : "",
            Date: idx === 0 ? formatDate(sale?.sale_date) : "",
            "Organization Name": idx === 0 ? getOrganizationName(sale) : "",
            "Customer Name": idx === 0 ? sale?.customer_name || "N/A" : "",
            "Employee Name": idx === 0 ? sale?.employee_name || "N/A" : "",
            "Product Name": product?.product_package || "N/A",
            Price: toNumber(product?.product_unit_price),
            Quantity: toNumber(product?.quantity),
            Total: toNumber(product?.product_total_price),
            Transport: idx === 0 ? transportCost : "",
            "Grand Total": idx === 0 ? grandTotal : "",
          }));
        });
      } else {
        rows = exportSales.map((sale, index) => ({
          SL: index + 1,
          Date: formatDate(sale?.sale_date),
          "Invoice No": sale?.invoice_number || "N/A",
          "Organization Name": getOrganizationName(sale),
          "Customer Name": sale?.customer_name || "N/A",
          Mobile: sale?.customer_mobile || "N/A",
          Quantity: toNumber(sale?.total_quantity),
          "Total Sale": toNumber(sale?.total_sale_amount),
        }));

        rows.push({
          SL: "",
          Date: "",
          "Invoice No": "",
          "Organization Name": "",
          "Customer Name": "",
          Mobile: "TOTAL",
          Quantity: rows.reduce((sum, row) => sum + toNumber(row.Quantity), 0),
          "Total Sale": rows.reduce((sum, row) => sum + toNumber(row["Total Sale"]), 0),
        });
      }

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Sale Report");

      const currentDate = new Date();
      const filename = `sale-report-${currentDate.getFullYear()}-${String(
        currentDate.getMonth() + 1
      ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
        2,
        "0"
      )}.xlsx`;

      XLSX.writeFile(workbook, filename);
      setFeedbackMessage(
        isBanglaMode ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে" : "XLSX exported successfully"
      );

      setTimeout(() => {
        setFeedbackMessage("");
      }, 2000);
    } catch (error) {
      console.error("XLSX export error:", error);
      setFeedbackMessage(
        isBanglaMode ? "XLSX এক্সপোর্ট ব্যর্থ হয়েছে" : "Failed to export XLSX"
      );
    }
  };

  // Fetch the token
  useEffect(() => {
    if (!isMounted) return;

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
  }, [isMounted]);

  // UPDATED useEffect to ensure data loading
  useEffect(() => {
    if (token && isMounted) {
      // Fetch paginated data for screen display
      fetchSales(token, currentPage, false);
      // Fetch all data for PDF generation
      fetchSales(token, null, true);
      fetchAllAreaInfo(token);
    }
  }, [token, currentPage, isMounted]);

  const fetchAllAreaInfo = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/customer/area_info", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setAreaInfo(response.data.data);
        console.log("Area info loaded:", response.data.data);
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error("Error fetching Area:", error.response || error.message);
      setFeedbackMessage("Failed to fetch area");
    } finally {
      setLoading(false);
    }
  };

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

  const fetchCustomers = async (name = "") => {
    if (token) {
      try {
        const response = await axios.get("/api/auth/customer", {
          params: { name },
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

  const fetchCategories = async () => {
    if (!token) return;
    try {
      const response = await axios.get("/api/auth/product/products/product_cat", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.products)) {
        setCategories(response.data.products);
      }
    } catch (error) {
      console.error("Error fetching categories:", error.message);
    }
  };

  const fetchSales = async (token, page, fetchAll = false) => {
    setLoading(true);
    try {
      const params = {};

      if (!fetchAll && page) {
        params.page = page;
      }

      if (fetchAll) {
        params.fetchAll = "true";
      }

      // Filters
      if (filters.customer_name) {
        params.customer_name = filters.customer_name;
      }
      if (filters.invoice_number) {
        params.invoice_number = filters.invoice_number;
      }
      if (filters.startDate) {
        params.startDate = filters.startDate;
      }
      if (filters.endDate) {
        params.endDate = filters.endDate;
      }

      // Only include product_id filter if filterType is 'product'
      if (filters.filterType === "product" && filters.product_id) {
        params.product_id = filters.product_id;
      }

      // Only include customer_id filter if filterType is 'customer'
      if (filters.filterType === "customer" && filters.customer_id) {
        params.customer_id = filters.customer_id;
      }
      if (filters.filterType === "category") {
        params.filter_mode = "category";
      }
      if (filters.filterType === "category" && filters.category_id) {
        params.category_id = filters.category_id;
      }

      const response = await axios.get("/api/auth/report/sale_report", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      let processedSales = [];

      if (response.data && Array.isArray(response.data.sales)) {
        // Check if this is a product/customer-filtered response (different structure)
        if (
          (filters.filterType === "product" && filters.product_id) ||
          (filters.filterType === "customer" && filters.customer_id) ||
          filters.filterType === "category"
        ) {
          // Handle product/customer-filtered response format
          processedSales = response.data.sales.map((sale) => {
            const normalizedProducts = normalizeSaleProducts([
              {
                product_code: sale.product_code || "",
                product_package: sale.product_name || "Product",
                product_unit_price: sale.product_unit_price || 0,
                quantity: sale.quantity || 0,
                product_total_price: sale.product_total_price || 0,
              },
            ]);

            return normalizeSaleNumericFields({
              id: sale.sale_id || sale.id,
              invoice_number:
                sale.invoice_number || `INV-${sale.sale_id || sale.id || "N/A"}`,
              customer_organization_name: sale.customer_organization_name || "",
              customer_name: sale.customer_name || sale.owner_name || "N/A",
              customer_mobile: sale.customer_mobile || "N/A",
              area_id: sale.area_id || null,
              sale_date:
                sale.sale_date ||
                sale.created_at ||
                sale.updated_at ||
                new Date().toISOString(),
              product_code: sale.product_code || "",
              product_name: sale.product_name || "Product",
              product_package_id: sale.product_package_id || null,
              quantity: sale.quantity || 0,
              product_total_price: sale.product_total_price || 0,
              total_quantity: sale.quantity,
              total_sale_amount: sale.product_total_price,
              total_amount: sale.product_total_price,
              sale_products: normalizedProducts,
              sale_products_all: JSON.stringify(normalizedProducts),
            });
          });
        } else {
          // Handle regular sales response format
          processedSales = response.data.sales.map((sale) => {
            let parsedProducts = [];
            try {
              parsedProducts = JSON.parse(sale.sale_products_all || "[]");
            } catch (error) {
              console.error(
                "Error parsing sale_products_all for sale:",
                sale.id,
                error
              );
            }

            return normalizeSaleNumericFields({
              ...sale,
              customer_organization_name: sale.customer_organization_name || "",
              customer_name: sale.customer_name || sale.owner_name || "N/A",
              sale_products: normalizeSaleProducts(parsedProducts),
            });
          });
        }

        if (fetchAll) {
          setAllSales(processedSales);
          console.log("✅ All sales loaded:", processedSales.length);
        } else {
          setSales(processedSales);
          const total =
            response.data.sales[0]?.total ||
            response.data.total ||
            response.data.total_count ||
            0;
          setTotalPages(Math.ceil(total / 10) || 1);
          console.log("✅ Paginated sales loaded:", processedSales.length);
        }
      } else {
        console.warn("⚠️ Unexpected sales format:", response.data);
        if (fetchAll) setAllSales([]);
        else {
          setSales([]);
          setTotalPages(0);
        }
      }
    } catch (error) {
      console.error(
        "❌ Error fetching sales:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch sales");
      if (fetchAll) setAllSales([]);
      else {
        setSales([]);
        setTotalPages(0);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRowClick = (sale) => {
    const targetId = sale?.id || sale?.sale_id;
    if (!targetId) return;
    window.open(`/module/sale/view/${targetId}`, "_blank");
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    if (name === "filterType") {
      setFilters((prevFilters) => ({
        ...prevFilters,
        filterType: value,
        product_id: "",
        customer_id: "",
        category_id: "",
      }));
      return;
    }

    setFilters((prevFilters) => ({
      ...prevFilters,
      [name]: value,
    }));
  };

  useEffect(() => {
    if (token) {
      fetchProducts();
      fetchCustomers();
      fetchCategories();
    }
  }, [token]);

  // Debounced filter effect
  useEffect(() => {
    if (!token || !isMounted) return;
    // Clear previous debounce
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    debounceTimeout.current = setTimeout(() => {
      setCurrentPage(1);
      fetchSales(token, 1, false);
      fetchSales(token, null, true); // Also update all data for PDF
    }, 300); // 300ms debounce
    return () => clearTimeout(debounceTimeout.current);
  }, [
    filters.customer_name,
    filters.invoice_number,
    filters.startDate,
    filters.endDate,
    filters.filterType,
    filters.product_id,
    filters.customer_id,
    filters.category_id,
    token,
    isMounted,
  ]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchSales(token, 1, false); // Reset to page 1 when applying new filters
    fetchSales(token, null, true); // Also fetch all data for PDF
  };

  const salesSource = filters.filterType === "category" ? allSales : sales;

  const filteredSales = salesSource.filter((sale) => {
    const { customer_name, invoice_number, startDate, endDate } = filters;

    const saleDateValue = sale.sale_date
      ? new Date(sale.sale_date).toISOString().slice(0, 10)
      : null;
    const matchesStartDate = !startDate || !saleDateValue || saleDateValue >= startDate;
    const matchesEndDate = !endDate || !saleDateValue || saleDateValue <= endDate;

    return (
      matchesStartDate &&
      matchesEndDate &&
      (!customer_name ||
        `${sale.customer_organization_name || ""} ${sale.customer_name || ""}`
          .toLowerCase()
          .includes(customer_name.toLowerCase())) &&
      (!invoice_number ||
        sale.invoice_number
          ?.toLowerCase()
          .includes(invoice_number.toLowerCase()))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("report_sale_report_page", page);
    setCurrentPage(page);
    fetchSales(token, page, false);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    if (typeof window !== "undefined") {
      localStorage.setItem("isBarMode", newBarMode);
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    if (typeof window !== "undefined") {
      localStorage.setItem("isBanglaMode", newLanguageMode);
    }
  };

  const getAreaName = (areaId) => {
    if (!areaId || !areaInfo.length) {
      return "N/A";
    }

    const area = areaInfo.find(
      (area) => Number(area.area_id) === Number(areaId)
    );
    return area ? area.name : "N/A";
  };

  const formatDate = (dateString) => {
    if (!dateString || !isMounted || typeof window === "undefined")
      return "N/A";
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
    } catch (error) {
      console.error("Error formatting date:", error);
      return "N/A";
    }
  };

  // Parse sale_products_all for each sale after fetching
  useEffect(() => {
    if (sales && sales.length > 0) {
      setSales((prevSales) =>
        prevSales.map((sale) => ({
          ...normalizeSaleNumericFields(sale),
          sale_products: (() => {
            try {
              return normalizeSaleProducts(JSON.parse(sale.sale_products_all));
            } catch {
              return [];
            }
          })(),
        }))
      );
    }
  }, [sales.length]);

  // Function to render detailed sales table - FIXED VERSION
  // Function to render detailed sales table with Action column
  const renderDetailedSalesTable = () => {
    // Helper function to calculate product total
    const getProductTotal = (sale) =>
      (sale.sale_products ?? []).reduce(
        (acc, p) =>
          acc + (Number(p.product_unit_price) || 0) * (Number(p.quantity) || 0),
        0
      );

    return (
      <div className="overflow-x-auto">
        <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
          {/* ===== HEAD ===== */}
          <thead className="bg-gray-200">
            <tr>
              <th className="py-2 px-2 sm:px-4 text-left">
                {isBanglaMode ? "তারিখ" : "Date"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-left">
                {isBanglaMode ? "ইনভয়েস নম্বর" : "Invoice No"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "দর" : "Price"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "পরিমাণ (ব্যাগ)" : "Quantity (bag)"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "অতিরিক্ত খরচ" : "Additional Cost"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "পরিবহন খরচ" : "Transport Cost"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "ছাড়" : "Discount"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "মোট" : "Total"}
              </th>
              {/* Action Column Header */}
              <th className="py-2 px-2 sm:px-4 text-right">
                {isBanglaMode ? "অ্যাকশন" : "Actions"}
              </th>
            </tr>
          </thead>

          {/* ===== BODY ===== */}
          <tbody>
            {filteredSales.map((sale) => {
              const productTotal = getProductTotal(sale);
              const grandTotal = productTotal + (sale.transportion_cost || 0);

              /* -------- product rows for this sale -------- */
              const productRows =
                sale.sale_products && sale.sale_products.length > 0
                  ? sale.sale_products.map((product, idx) => (
                      <tr
                        key={`${sale.invoice_number}-${idx}`}
                        className="border-t hover:bg-gray-100 transition-colors duration-200"
                      >
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {idx === 0 ? formatDate(sale.sale_date) : ""}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {idx === 0 ? sale.invoice_number || "N/A" : ""}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {idx === 0
                            ? getOrganizationName(sale)
                            : ""}
                        </td>

                        {/* Product-specific cells */}
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {product.product_package || "N/A"}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {(product.product_unit_price || 0).toLocaleString()}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {product.quantity || 0}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {idx === 0
                            ? (
                                sale.other_cost ||
                                sale.additional_cost ||
                                0
                              ).toLocaleString()
                            : ""}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {idx === 0
                            ? (sale.transportion_cost || 0).toLocaleString()
                            : ""}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {idx === 0
                            ? (
                                sale.overall_discount ||
                                sale.discount ||
                                0
                              ).toLocaleString()
                            : ""}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center font-medium">
                          {idx === 0
                            ? (
                                productTotal +
                                (sale.other_cost || sale.additional_cost || 0) +
                                (sale.overall_discount || sale.discount || 0) -
                                (sale.transportion_cost || 0)
                              ).toLocaleString()
                            : (
                                (product.product_unit_price || 0) *
                                (product.quantity || 0)
                              ).toLocaleString()}
                        </td>

                        {/* Action Button - Only show on first row */}
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {idx === 0 && (
                            <button
                              onClick={() => handleRowClick(sale)}
                              title="View"
                              className="p-1 text-blue-600 rounded hover:bg-blue-100"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-4 w-4 sm:h-5 sm:w-5"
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
                          )}
                        </td>
                      </tr>
                    ))
                  : [
                      /* Show one empty-product row if none exist */
                      <tr
                        key={`${sale.invoice_number}-empty`}
                        className="border-t hover:bg-gray-100 transition-colors duration-200"
                      >
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {sale.invoice_number || "N/A"}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {formatDate(sale.sale_date)}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {getOrganizationName(sale)}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          —
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          0
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          0
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {(
                            sale.other_cost ||
                            sale.additional_cost ||
                            0
                          ).toLocaleString()}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {(sale.transportion_cost || 0).toLocaleString()}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center">
                          {(
                            sale.overall_discount ||
                            sale.discount ||
                            0
                          ).toLocaleString()}
                        </td>
                        <td className="py-2 px-2 sm:px-4 text-center font-medium">
                          {(
                            (sale.other_cost || sale.additional_cost || 0) +
                            (sale.overall_discount || sale.discount || 0) -
                            (sale.transportion_cost || 0)
                          ).toLocaleString()}
                        </td>
                        {/* Action Button for empty product row */}
                        <td className="py-2 px-2 sm:px-4 text-center">
                          <button
                            onClick={() => handleRowClick(sale)}
                            title="View"
                            className="p-1 text-blue-600 rounded hover:bg-blue-100"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-4 w-4 sm:h-5 sm:w-5"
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
                        </td>
                      </tr>,
                    ];

              /* -------- summary row for this sale -------- */
              const summaryRow = (
                <tr
                  key={`summary-${sale.invoice_number}`}
                  className="font-semibold bg-gray-50 border-t"
                >
                  {/* Span up to Product column for the 'Total' label */}
                  <td
                    className="py-2 px-2 sm:px-4 text-right text-xs sm:text-sm"
                    colSpan={4}
                  >
                    {isBanglaMode ? "মোট" : "Total"}
                  </td>

                  {/* Price column - sum of all product prices */}
                  <td className="py-2 px-2 sm:px-4 text-center">
                    {(sale.sale_products ?? [])
                      .reduce(
                        (acc, p) => acc + (Number(p.product_unit_price) || 0),
                        0
                      )
                      .toLocaleString()}
                  </td>

                  {/* Quantity column - sum of all product quantities */}
                  <td className="py-2 px-2 sm:px-4 text-center">
                    {(sale.sale_products ?? [])
                      .reduce((acc, p) => acc + (Number(p.quantity) || 0), 0)
                      .toLocaleString()}
                  </td>

                  <td className="py-2 px-2 sm:px-4 text-center">
                    {(
                      sale.other_cost ||
                      sale.additional_cost ||
                      0
                    ).toLocaleString()}
                  </td>
                  <td className="py-2 px-2 sm:px-4 text-center">
                    {(sale.transportion_cost || 0).toLocaleString()}
                  </td>
                  <td className="py-2 px-2 sm:px-4 text-center">
                    {(
                      sale.overall_discount ||
                      sale.discount ||
                      0
                    ).toLocaleString()}
                  </td>
                  <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm font-bold">
                    {(
                      productTotal +
                      (sale.other_cost || sale.additional_cost || 0) +
                      (sale.overall_discount || sale.discount || 0) -
                      (sale.transportion_cost || 0)
                    ).toLocaleString()}
                  </td>
                  {/* Empty cell for action column in summary row */}
                  <td className="py-2 px-2 sm:px-4 text-center"></td>
                </tr>
              );

              /* -------- return product rows + summary row -------- */
              return (
                <React.Fragment key={sale.invoice_number}>
                  {productRows}
                  {summaryRow}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // Function to render summary sales table
  const renderSummarySalesTable = () => {
    return (
      <div className="overflow-x-auto">
        <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
          <thead className="bg-gray-200">
            <tr>
              <th className="py-2 px-2 sm:px-4 text-left">
                {isBanglaMode ? "তারিখ" : "Date"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-left">
                {isBanglaMode ? "ইনভয়েস নম্বর" : "Invoice No"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "পরিমাণ (ব্যাগ)" : "Quantity (bag)"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-center">
                {isBanglaMode ? "মন্তব্য" : "Remarks"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-right">
                {isBanglaMode ? "অ্যাকশন" : "Actions"}
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredSales.map((sale, index) => (
              <tr
                key={index}
                className="border-t hover:bg-gray-100 transition-colors duration-200"
              >
                <td className="py-2 px-2 sm:px-4 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(formatDate(sale?.sale_date)) : formatDate(sale?.sale_date)}
                </td>
                <td className="py-2 px-2 sm:px-4 text-center">
                  {sale?.invoice_number || "N/A"}
                </td>
                <td className="py-2 px-2 sm:px-4 text-center">
                  {getOrganizationName(sale)}
                </td>
                <td className="py-2 px-2 sm:px-4 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(sale?.total_quantity || "0") : (sale?.total_quantity || "0")}
                </td>
                <td className="py-2 px-2 sm:px-4 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(sale?.total_sale_amount?.toLocaleString() || "0") : (sale?.total_sale_amount?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 sm:px-4 text-center" title={sale?.remarks || ""}>
                  {sale?.remarks && sale.remarks.length > 20
                    ? sale.remarks.slice(0, 20) + ".."
                    : sale?.remarks || ""}
                </td>
                <td className="py-2 px-2 sm:px-4 text-center">
                  <button
                    onClick={() => handleRowClick(sale)}
                    title="View"
                    className="p-1 text-blue-600 rounded hover:bg-blue-100"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4 sm:h-5 sm:w-5"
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderCategorySummaryTable = () => {
    const productMap = new Map();

    filteredSales.forEach((sale) => {
      const saleProducts = Array.isArray(sale.sale_products) && sale.sale_products.length > 0
        ? sale.sale_products
        : [
            {
              product_code: sale.product_code,
              product_package: sale.product_name,
              quantity: sale.quantity ?? sale.total_quantity,
              product_total_price: sale.product_total_price ?? sale.total_sale_amount,
            },
          ];

      saleProducts.forEach((product) => {
        const productCode =
          product.product_code ||
          sale.product_code ||
          product.product_package_id ||
          sale.product_package_id ||
          "N/A";
        const productName =
          product.product_package ||
          product.product_name ||
          sale.product_name ||
          "N/A";
        const quantity = toNumber(product.quantity);
        const totalAmount = toNumber(
          product.product_total_price ??
            toNumber(product.product_unit_price) * toNumber(product.quantity)
        );
        const key = `${productCode}__${productName}`;

        if (!productMap.has(key)) {
          productMap.set(key, {
            productCode,
            productName,
            quantity: 0,
            totalAmount: 0,
          });
        }

        const current = productMap.get(key);
        current.quantity += quantity;
        current.totalAmount += totalAmount;
      });
    });

    const rows = Array.from(productMap.values());
    const selectedCategory = categories.find(
      (category) =>
        String(category.product_cat_id) === String(filters.category_id)
    );
    const selectedCategoryName =
      selectedCategory?.product_cat_name ||
      (isBanglaMode ? "সকল ক্যাটাগরি" : "All Categories");

    const totalQuantity = rows.reduce(
      (sum, row) => sum + toNumber(row.quantity),
      0
    );
    const totalAmount = rows.reduce(
      (sum, row) => sum + toNumber(row.totalAmount),
      0
    );

    return (
      <div className="overflow-x-auto">
        <div className="mb-2 px-2 sm:px-4 text-sm sm:text-base font-semibold text-gray-700">
          {isBanglaMode ? "নির্বাচিত ক্যাটাগরি:" : "Selected Category:"} {selectedCategoryName}
        </div>
        <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
          <thead className="bg-gray-200">
            <tr>
              <th className="py-2 px-2 sm:px-4 text-left">
                {isBanglaMode ? "পণ্যের তথ্য" : "Product Information"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">
                {isBanglaMode ? "পরিমাণ (ব্যাগ)" : "Quantity (Bag)"}
              </th>
              <th className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-right">
                {isBanglaMode ? "মোট" : "Total"}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={`${row.productCode}-${index}`}
                className="border-t hover:bg-gray-100 transition-colors duration-200"
              >
                <td className="py-2 px-2 sm:px-4 text-center">
                  {row.productName}
                </td>
                <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-right">
                  {isBanglaMode
                    ? convertToBengaliNumbers(row.quantity.toLocaleString())
                    : row.quantity.toLocaleString()}
                </td>
                <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-right">
                  {isBanglaMode
                    ? convertToBengaliNumbers(row.totalAmount.toLocaleString())
                    : row.totalAmount.toLocaleString()}
                </td>
              </tr>
            ))}

            <tr className="font-semibold bg-gray-50 border-t">
              <td
                className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-left"
                colSpan={1}
              >
                {isBanglaMode ? "মোট" : "Total"}
              </td>
              <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-center">
                {isBanglaMode
                  ? convertToBengaliNumbers(totalQuantity.toLocaleString())
                  : totalQuantity.toLocaleString()}
              </td>
              <td className="py-2 px-2 sm:px-4 text-xs sm:text-sm text-right">
                {isBanglaMode
                  ? convertToBengaliNumbers(totalAmount.toLocaleString())
                  : totalAmount.toLocaleString()}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  };

  // Don't render anything until mounted to prevent hydration errors
  if (!isMounted) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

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
        <h1 className="text-2xl font-bold mb-6 text-center">
          {isMounted && isBanglaMode ? "বিক্রয় রিপোর্ট" : "Sale Report"}
        </h1>

        {isMounted && feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex justify-between items-center mb-4 sm:mb-6 w-11/12 max-w-7xl px-2 sm:px-4">
          {isMounted && (
            <form
              onSubmit={handleFilterSubmit}
              className={`flex flex-col sm:flex-row gap-2.5 w-full items-center justify-start ${
                ["customer", "category", "product"].includes(filters.filterType)
                  ? "sm:flex-nowrap"
                  : "sm:flex-wrap"
              }`}
            >
              {/* Filter Type Selector */}
              <select
                name="filterType"
                value={filters.filterType}
                onChange={handleFilterChange}
                className={`border border-gray-300 rounded p-2 w-full flex-none text-sm ${
                  ["customer", "category", "product"].includes(filters.filterType)
                    ? "sm:w-[120px] md:w-[130px]"
                    : "sm:w-[170px] md:w-[190px]"
                }`}
              >
                <option value="all">{isBanglaMode ? "সকল" : "All"}</option>
                <option value="product">
                  {isBanglaMode ? "পণ্য দ্বারা" : "By Product"}
                </option>
                <option value="customer">
                  {isBanglaMode ? "গ্রাহক দ্বারা" : "By Customer"}
                </option>
                <option value="category">
                  {isBanglaMode ? "ক্যাটাগরি দ্বারা" : "By Category"}
                </option>
              </select>

              {/* Conditionally render Product or Customer filter based on selection */}
              {filters.filterType === "product" && (
                <select
                  name="product_id"
                  value={filters.product_id}
                  onChange={handleFilterChange}
                  className="border border-gray-300 rounded p-2 w-full sm:w-[165px] md:w-[180px] sm:max-w-[180px] min-w-0 flex-none truncate"
                >
                  <option value="">
                    {isBanglaMode ? "পণ্য নির্বাচন করুন" : "Select Product"}
                  </option>
                  {products.map((product) => (
                    <option key={product.product_id} value={product.product_id}>
                      {product.product_name || product.product_package}
                    </option>
                  ))}
                </select>
              )}

              {filters.filterType === "customer" && (
                <select
                  name="customer_id"
                  value={filters.customer_id}
                  onChange={handleFilterChange}
                  className="border border-gray-300 rounded p-2 w-full sm:w-[165px] md:w-[180px] sm:max-w-[180px] min-w-0 flex-none truncate"
                >
                  <option value="">
                    {isBanglaMode ? "গ্রাহক নির্বাচন করুন" : "Select Customer"}
                  </option>
                  {customers.map((customer) => (
                    <option
                      key={customer.id || customer.customer_id}
                      value={customer.id || customer.customer_id}
                    >
                      {formatCustomerDisplayName(customer)}
                    </option>
                  ))}
                </select>
              )}

              {filters.filterType === "category" && (
                <select
                  name="category_id"
                  value={filters.category_id}
                  onChange={handleFilterChange}
                  className="border border-gray-300 rounded p-2 w-full sm:w-[165px] md:w-[180px] sm:max-w-[180px] min-w-0 flex-none truncate"
                >
                  <option value="">
                    {isBanglaMode ? "ক্যাটাগরি নির্বাচন করুন" : "Select Category"}
                  </option>
                  {categories.map((category) => (
                    <option
                      key={category.product_cat_id}
                      value={category.product_cat_id}
                    >
                      {category.product_cat_name}
                    </option>
                  ))}
                </select>
              )}

              {/* Date filters (always visible) */}
              <input
                type="date"
                name="startDate"
                placeholder={isBanglaMode ? "শুরুর তারিখ" : "Start Date"}
                value={filters.startDate}
                onChange={handleFilterChange}
                className="border border-gray-300 rounded p-2 w-full flex-1 min-w-[120px] text-sm"
              />
              <input
                type="date"
                name="endDate"
                placeholder={isBanglaMode ? "শেষ তারিখ" : "End Date"}
                value={filters.endDate}
                onChange={handleFilterChange}
                className="border border-gray-300 rounded p-2 w-full flex-1 min-w-[120px] text-sm"
              />

              {/* Details Filter Dropdown */}
              {filters.filterType !== "category" && (
                <select
                  name="detailsFilter"
                  value={filters.detailsFilter}
                  onChange={handleFilterChange}
                  className={`border border-gray-300 rounded p-2 w-full flex-none text-sm ${
                    ["customer", "category", "product"].includes(filters.filterType)
                      ? "sm:w-[145px] md:w-[160px]"
                      : "sm:w-[190px] md:w-[220px]"
                  }`}
                >
                  <option value="without">
                    {isBanglaMode
                      ? "বিস্তারিত ছাড়া বিক্রয়"
                      : "Sale without details"}
                  </option>
                  <option value="with">
                    {isBanglaMode ? "বিস্তারিত সহ বিক্রয়" : "Sale with details"}
                  </option>
                </select>
              )}

              <div
                className="flex w-full sm:w-auto gap-2.5 sm:ml-auto"
              >
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  className="flex-1 sm:flex-none bg-green-500 text-white px-3 sm:px-3.5 h-10 rounded hover:bg-green-600 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadXLSX}
                  className="flex-1 sm:flex-none bg-emerald-600 text-white px-3 sm:px-3.5 h-10 rounded hover:bg-emerald-700 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  XLSX
                </button>
              </div>
            </form>
          )}
        </div>

        {!isMounted ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl px-2 sm:px-4">
            {/* PDF Content - Hidden from screen but visible to PDF generator */}
            <div
              ref={componentRef}
              className="bg-white p-4 shadow-md print-container hidden-screen"
              style={{ display: "none" }}
            >
              {/* Date and time on the top left side */}
              <div className="flex justify-between items-center mb-4">
                {/* Date will left side */}
                <div>
                  <p className="text-xs">
                    {new Date().toLocaleDateString()},{" "}
                    {new Date().toLocaleTimeString()}
                  </p>
                </div>
                {/* Report number will right side */}
                <div>
                  <p className="text-xs">
                    {isBanglaMode ? "রিপোর্ট নম্বর" : "Report No"}: SAL-
                    {new Date().getFullYear()}-
                    {String(new Date().getMonth() + 1).padStart(2, "0")}-
                    {String(new Date().getDate()).padStart(2, "0")}
                  </p>
                </div>
              </div>

              {/* Logo and title will be center */}
              <div className="text-center mb-4">
                <img
                  src="/asset/logo.jpg"
                  alt="logo"
                  className="w-16 mx-auto"
                />
                <h1 className="text-2xl font-bold">
                  {isBanglaMode ? "কোম্পানির নাম" : "Company Name"}
                </h1>
                <p className="text-xs text-gray-600">
                  {isBanglaMode ? "ঠিকানা বিস্তারিত" : "Address Details"}
                </p>
                <div className="border-t border-dotted border-gray-400 my-2"></div>
                <p className="text-sm font-medium">
                  {isBanglaMode ? "বিক্রয় রিপোর্ট" : "Sale Report"}
                  {filters.detailsFilter === "with" && (
                    <span className="text-xs">
                      {" "}
                      - {isBanglaMode ? "বিস্তারিত সহ" : "With Details"}
                    </span>
                  )}
                </p>
                <div className="border-t border-dotted border-gray-400 my-2"></div>
              </div>

              {/* Conditional Table Rendering based on filter */}
              {filters.detailsFilter === "with" ? (
                // Detailed PDF Table
                <table className="w-full border mb-3 text-xs">
                  <thead className="bg-gray-200">
                    <tr>
                      <th className="py-2 px-2 border text-left">
                        {isBanglaMode ? "ইনভয়েস নম্বর" : "Invoice No"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "তারিখ" : "Date"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "গ্রাহকের নাম" : "Customer Name"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "কর্মচারীর নাম" : "Employee Name"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "দর" : "Price"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "পরিমাণ" : "Quantity"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "মোট" : "Total"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "পরিবহন" : "Transport"}
                      </th>
                      <th className="py-2 px-2 border text-right">
                        {isBanglaMode ? "সর্বমোট" : "Grand Total"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSales.map((sale) => {
                      const getProductTotal = (sale) =>
                        (sale.sale_products ?? []).reduce(
                          (acc, p) =>
                            acc +
                            (Number(p.product_unit_price) || 0) *
                              (Number(p.quantity) || 0),
                          0
                        );

                      const productTotal = getProductTotal(sale);
                      const grandTotal =
                        productTotal + (sale.transportion_cost || 0);

                      const productRows =
                        sale.sale_products && sale.sale_products.length > 0
                          ? sale.sale_products.map((product, idx) => (
                              <tr
                                key={`${sale.invoice_number}-${idx}`}
                                className="border"
                              >
                                <td className="py-2 px-2 border">
                                  {idx === 0
                                    ? sale.invoice_number || "N/A"
                                    : ""}
                                </td>
                                <td className="py-2 px-2 border">
                                  {idx === 0 ? formatDate(sale.sale_date) : ""}
                                </td>
                                <td className="py-2 px-2 border">
                                  {idx === 0
                                    ? getOrganizationName(sale)
                                    : ""}
                                </td>
                                <td className="py-2 px-2 border">
                                  {idx === 0 ? sale.customer_name || "N/A" : ""}
                                </td>
                                <td className="py-2 px-2 border">
                                  {idx === 0 ? sale.employee_name || "N/A" : ""}
                                </td>
                                <td className="py-2 px-2 border">
                                  {product.product_package || "N/A"}
                                </td>
                                <td className="py-2 px-2 border">
                                  {(
                                    product.product_unit_price || 0
                                  ).toLocaleString()}
                                </td>
                                <td className="py-2 px-2 border">
                                  {product.quantity || 0}
                                </td>
                                <td className="py-2 px-2 border">
                                  {(
                                    (product.product_unit_price || 0) *
                                    (product.quantity || 0)
                                  ).toLocaleString()}
                                </td>
                                <td className="py-2 px-2 border"></td>
                                <td className="py-2 px-2 border"></td>
                              </tr>
                            ))
                          : [
                              <tr
                                key={`${sale.invoice_number}-empty`}
                                className="border"
                              >
                                <td className="py-2 px-2 border">
                                  {sale.invoice_number || "N/A"}
                                </td>
                                <td className="py-2 px-2 border">
                                  {formatDate(sale.sale_date)}
                                </td>
                                <td className="py-2 px-2 border">
                                  {getOrganizationName(sale)}
                                </td>
                                <td className="py-2 px-2 border">
                                  {sale.customer_name || "N/A"}
                                </td>
                                <td className="py-2 px-2 border">
                                  {sale.employee_name || "N/A"}
                                </td>
                                <td className="py-2 px-2 border">—</td>
                                <td className="py-2 px-2 border">0</td>
                                <td className="py-2 px-2 border">0</td>
                                <td className="py-2 px-2 border">0</td>
                                <td className="py-2 px-2 border"></td>
                                <td className="py-2 px-2 border"></td>
                              </tr>,
                            ];

                      const summaryRow = (
                        <tr
                          key={`summary-${sale.invoice_number}`}
                          className="font-semibold bg-gray-50 border"
                        >
                          <td
                            className="py-2 px-2 text-right border"
                            colSpan={8}
                          >
                            {isBanglaMode ? "মোট" : "Total"}
                          </td>
                          <td className="py-2 px-2 border">
                            {productTotal.toLocaleString()}
                          </td>
                          <td className="py-2 px-2 border">
                            {(sale.transportion_cost || 0).toLocaleString()}
                          </td>
                          <td className="py-2 px-2 border">
                            {grandTotal.toLocaleString()}
                          </td>
                        </tr>
                      );

                      return (
                        <React.Fragment key={sale.invoice_number}>
                          {productRows}
                          {summaryRow}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                // Summary PDF Table (existing code)
                <table className="w-full border mb-3 text-xs">
                  <thead className="bg-gray-200">
                    <tr>
                      <th className="py-2 px-2 border text-left">
                        {isBanglaMode ? "ক্রমিক" : "SL"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "তারিখ" : "Date"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "ইনভয়েস নম্বর" : "Invoice No"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "গ্রাহকের নাম" : "Customer Name"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "মোবাইল" : "Mobile"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "পরিমাণ" : "Quantity"}
                      </th>
                      <th className="py-2 px-2 border text-right">
                        {isBanglaMode ? "মোট বিক্রয়" : "Total Sale"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSales.map((sale, index) => (
                      <tr key={index} className="border">
                        <td className="py-2 px-2 border text-left">{isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1}</td>
                        <td className="py-2 px-2 border text-center">
                          {isBanglaMode ? convertToBengaliNumbers(formatDate(sale?.sale_date)) : formatDate(sale?.sale_date)}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {sale?.invoice_number || "N/A"}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {getOrganizationName(sale)}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {sale?.customer_name || "N/A"}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {isBanglaMode ? convertToBengaliNumbers(sale?.customer_mobile || "N/A") : (sale?.customer_mobile || "N/A")}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {isBanglaMode ? convertToBengaliNumbers(sale?.total_quantity || "0") : (sale?.total_quantity || "0")}
                        </td>
                        <td className="py-2 px-2 border text-right">
                          {isBanglaMode ? convertToBengaliNumbers(sale?.total_sale_amount?.toLocaleString() || "0") : (sale?.total_sale_amount?.toLocaleString() || "0")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {/* Footer */}
              <div className="mt-6 text-xs">
                <div className="flex justify-between">
                  <div>
                    <p>
                      {isBanglaMode ? "মোট বিক্রয়:" : "Total Sales:"}{" "}
                      {filteredSales.length}
                    </p>
                    <p>
                      {isBanglaMode ? "মোট পরিমাণ:" : "Total Quantity:"}{" "}
                      {filteredSales.reduce(
                        (sum, sale) => sum + (sale.total_quantity || 0),
                        0
                      )}
                    </p>
                    <p>
                      {isBanglaMode
                        ? "মোট বিক্রয় মূল্য:"
                        : "Total Sale Amount:"}{" "}
                      {filteredSales
                        .reduce(
                          (sum, sale) => sum + (sale.total_sale_amount || 0),
                          0
                        )
                        .toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p>
                      {isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"}{" "}
                      {new Date().toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Screen Display Table - Conditional rendering based on filter */}
            <div className="overflow-x-auto">
              {filters.filterType === "category"
                ? renderCategorySummaryTable()
                : filters.detailsFilter === "with"
                ? renderDetailedSalesTable()
                : renderSummarySalesTable()}
            </div>

            {/* Pagination */}
            {isMounted && filters.filterType !== "category" && (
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
            )}
          </div>
        )}
      </div>

      {/* View Modal */}
      {isMounted && isModalOpen && selectedSale && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "বিক্রয় বিবরণ" : "Sale Details"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ইনভয়েস নম্বর:" : "Invoice Number:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedSale.invoice_number || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "গ্রাহকের নাম:" : "Customer Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedSale.customer_name || "N/A"}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোবাইল:" : "Mobile:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedSale.customer_mobile || "N/A") : (selectedSale.customer_mobile || "N/A")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "এলাকা:" : "Area:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {getAreaName(selectedSale.area_id)}
                  </span>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "তারিখ:" : "Date:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(formatDate(selectedSale.sale_date)) : formatDate(selectedSale.sale_date)}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট পরিমাণ:" : "Total Quantity:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedSale.total_quantity || "0") : (selectedSale.total_quantity || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট বিক্রয়:" : "Total Sale:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedSale.total_sale_amount?.toLocaleString() || "0") : (selectedSale.total_sale_amount?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "পরিবহন খরচ:" : "Transportation Cost:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedSale.transportion_cost?.toLocaleString() || "0"}
                  </span>
                </div>
              </div>
            </div>

            {/* Product Details Table */}
            {selectedSale.sale_products &&
              selectedSale.sale_products.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-2">
                    {isBanglaMode ? "পণ্য বিবরণ" : "Product Details"}
                  </h3>
                  <table className="min-w-full bg-white border">
                    <thead>
                      <tr>
                        <th className="py-1 px-2 border text-left">
                          {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                        </th>
                        <th className="py-1 px-2 border text-center">
                          {isBanglaMode ? "দর" : "Price"}
                        </th>
                        <th className="py-1 px-2 border text-center">
                          {isBanglaMode ? "পরিমাণ" : "Quantity"}
                        </th>
                        <th className="py-1 px-2 border text-right">
                          {isBanglaMode ? "মোট" : "Total"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedSale.sale_products.map((prod, idx) => (
                        <tr key={idx}>
                          <td className="py-1 px-2 border text-left">
                            {prod.product_package}
                          </td>
                          <td className="py-1 px-2 border text-center">
                            {isBanglaMode ? convertToBengaliNumbers(prod.product_unit_price) : prod.product_unit_price}
                          </td>
                          <td className="py-1 px-2 border text-center">{isBanglaMode ? convertToBengaliNumbers(prod.quantity) : prod.quantity}</td>
                          <td className="py-1 px-2 border text-right">
                            {isBanglaMode ? convertToBengaliNumbers((prod.product_unit_price * prod.quantity).toLocaleString()) : (prod.product_unit_price * prod.quantity).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            {/* Close Button */}
            <div className="flex justify-center mt-6">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600"
              >
                {isBanglaMode ? "বন্ধ করুন" : "Close"}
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

export default SaleReport;
