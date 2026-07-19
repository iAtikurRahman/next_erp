"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const SupplyReport = () => {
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
  });
  const [selectedSale, setSelectedSale] = useState(null);

  // States for sidebar collapse and dark mode
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("report_supply_report_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("report_supply_report_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "supply_report");
  const [areaInfo, setAreaInfo] = useState([]);

  // State to track if component is mounted (client-side)
  const [isMounted, setIsMounted] = useState(false);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);

  // Add ref for PDF generation
  const componentRef = useRef(null);
  const debounceTimeout = useRef(null);

  useEffect(() => {
    // Set mounted to true and run only in the client
    setIsMounted(true);
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  // Fixed date formatting function to prevent hydration errors
  const formatDateConsistently = (date = new Date()) => {
    if (!isMounted) {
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
    if (!isMounted) {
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

  // Function to convert English numbers to Bengali numbers
  const convertToBengaliNumbers = (text) => {
    if (!text) return text;

    const bengaliNumerals = {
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

    return text
      .toString()
      .replace(/[0-9]/g, (digit) => bengaliNumerals[digit] || digit);
  };

  // Normalize product rows for both aggregated and filter-specific API responses.
  const getSaleProducts = (sale) => {
    if (Array.isArray(sale?.sale_products) && sale.sale_products.length > 0) {
      return sale.sale_products;
    }

    if (Array.isArray(sale?.sale_products_all)) {
      return sale.sale_products_all;
    }

    if (typeof sale?.sale_products_all === "string") {
      try {
        const parsed = JSON.parse(sale.sale_products_all || "[]");
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch (error) {
        console.error("Error parsing sale_products_all:", sale?.id, error);
      }
    }

    const hasInlineProductData =
      sale?.product_name ||
      sale?.product_package ||
      sale?.product_package_id ||
      sale?.product_unit_price !== undefined ||
      sale?.quantity !== undefined;

    if (hasInlineProductData) {
      return [
        {
          id: sale?.id || sale?.sale_id,
          product_package_id: sale?.product_package_id || sale?.supply_product_id,
          product_package: sale?.product_package || sale?.product_name || "N/A",
          product_name: sale?.product_name || sale?.product_package || "N/A",
          quantity: Number(sale?.quantity || 0),
          product_unit_price: Number(sale?.product_unit_price || 0),
        },
      ];
    }

    return [];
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
        all: true, // Tell backend to return all records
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
      if (filters.product_id) {
        params.product_id = filters.product_id;
      }
      if (filters.customer_id) {
        params.customer_id = filters.customer_id;
      }

      const response = await axios.get("/api/auth/report/supply_report", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.sales)) {
        const salesWithParsedProducts = response.data.sales.map((sale) => ({
          ...sale,
          sale_products: getSaleProducts(sale),
        }));

        setAllSales(salesWithParsedProducts);
        setFeedbackMessage(
          `✅ Loaded ${salesWithParsedProducts.length} records for PDF`
        );
        console.log(
          "✅ All sales loaded for PDF:",
          salesWithParsedProducts.length
        );

        return salesWithParsedProducts;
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
    if (!isMounted) return;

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
      const formattedDate = formatDateConsistently(currentDate);
      const formattedTime = formatTimeConsistently(currentDate);

      const reportTitle = isBanglaMode ? "সরবরাহ প্রতিবেদন" : "Supply Report";
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      // Create PDF content element
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";

      // Determine if we need to show details based on filter
      const showDetails = filters.detailsFilter === "with";

      pdfElement.innerHTML = `
<!-- Logo and Title Section -->
<div style="text-align: center; margin-bottom: 15px;">
  ${companyHeaderHTML}
</div>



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
              ${isBanglaMode ? "তারিখ" : "Date"}
            </th>
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 12%;">
              ${isBanglaMode ? "মালিকের নাম" : "Owner Name"}
            </th>
            <th style="padding: 4px 2px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 12%;">
              ${isBanglaMode ? "সংস্থার নাম" : "Organization Name"}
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
              ${isBanglaMode ? "অতিরিক্ত খরচ" : "Additional Costs"}
            </th>
            <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "পরিবহন" : "Transportation"}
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
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 15%;">
              ${isBanglaMode ? "তারিখ" : "Date"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 20%;">
              ${isBanglaMode ? "সংস্থার নাম" : "Organization Name"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 20%;">
              ${isBanglaMode ? "মালিকের নাম" : "Owner Name"}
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
                          const additionalCosts = sale.other_cost || 0;
                          const transportation = sale.transportion_cost || 0;
                          const discount = sale.overall_discount || 0;
                          const correctTotal =
                            productTotal +
                            additionalCosts +
                            transportation -
                            discount;

                          return `
                      <tr style="${
                        index % 2 === 0 ? "background-color: #fafafa;" : ""
                      }">
                        <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? sale?.chalan_date
                                ? isBanglaMode
                                  ? convertToBengaliNumbers(
                                      formatDateConsistently(
                                        new Date(sale.chalan_date)
                                      )
                                    )
                                  : formatDateConsistently(
                                      new Date(sale.chalan_date)
                                    )
                                : "N/A"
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
                              ? (sale?.customer_organization_name || sale?.organization_name || "N/A").substring(0, 15)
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
                          ${
                            isBanglaMode
                              ? convertToBengaliNumbers(
                                  parseFloat(
                                    product.product_unit_price || 0
                                  ).toLocaleString()
                                )
                              : parseFloat(
                                  product.product_unit_price || 0
                                ).toLocaleString()
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            isBanglaMode
                              ? convertToBengaliNumbers(
                                  parseFloat(
                                    product.quantity || 0
                                  ).toLocaleString()
                                )
                              : parseFloat(
                                  product.quantity || 0
                                ).toLocaleString()
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? isBanglaMode
                                ? convertToBengaliNumbers(
                                    parseFloat(additionalCosts).toLocaleString()
                                  )
                                : parseFloat(additionalCosts).toLocaleString()
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? isBanglaMode
                                ? convertToBengaliNumbers(
                                    parseFloat(transportation).toLocaleString()
                                  )
                                : parseFloat(transportation).toLocaleString()
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? isBanglaMode
                                ? convertToBengaliNumbers(
                                    parseFloat(discount).toLocaleString()
                                  )
                                : parseFloat(discount).toLocaleString()
                              : ""
                          }
                        </td>
                        <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                          ${
                            productIndex === 0
                              ? isBanglaMode
                                ? convertToBengaliNumbers(
                                    parseFloat(correctTotal).toLocaleString()
                                  )
                                : parseFloat(correctTotal).toLocaleString()
                              : isBanglaMode
                              ? convertToBengaliNumbers(
                                  parseFloat(productTotal).toLocaleString()
                                )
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
                        sale?.chalan_date
                          ? isBanglaMode
                            ? convertToBengaliNumbers(
                                formatDateConsistently(new Date(sale.chalan_date))
                              )
                            : formatDateConsistently(new Date(sale.chalan_date))
                          : "N/A"
                      }
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                      ${(sale?.customer_name || "N/A").substring(0, 15)}
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                      ${(sale?.customer_organization_name || sale?.organization_name || "N/A").substring(0, 15)}
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; font-size: 7px;">
                      —
                    </td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${
                      isBanglaMode ? convertToBengaliNumbers("0") : "0"
                    }</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${
                      isBanglaMode ? convertToBengaliNumbers("0") : "0"
                    }</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            parseFloat(sale.other_cost || 0).toLocaleString()
                          )
                        : parseFloat(sale.other_cost || 0).toLocaleString()
                    }</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            parseFloat(
                              sale.transportion_cost || 0
                            ).toLocaleString()
                          )
                        : parseFloat(
                            sale.transportion_cost || 0
                          ).toLocaleString()
                    }</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            parseFloat(
                              sale.overall_discount || 0
                            ).toLocaleString()
                          )
                        : parseFloat(
                            sale.overall_discount || 0
                          ).toLocaleString()
                    }</td>
                    <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            parseFloat(sale?.total_amount || 0).toLocaleString()
                          )
                        : parseFloat(sale?.total_amount || 0).toLocaleString()
                    }</td>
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
                const additionalCosts = sale.other_cost || 0;
                const transportation = sale.transportion_cost || 0;
                const discount = sale.overall_discount || 0;
                const productTotal = saleProducts.reduce(
                  (acc, p) =>
                    acc +
                    (Number(p.product_unit_price) || 0) *
                      (Number(p.quantity) || 0),
                  0
                );
                const correctTotal =
                  productTotal + additionalCosts + transportation - discount;

                const totalRow = `
                <tr style="background-color: #f0f0f0; font-weight: bold;">
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;" colspan="4">
                    ${isBanglaMode ? "মোট" : "Total"}
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            totalPriceSum.toLocaleString()
                          )
                        : totalPriceSum.toLocaleString()
                    }
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            totalQuantitySum.toLocaleString()
                          )
                        : totalQuantitySum.toLocaleString()
                    }
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            parseFloat(additionalCosts).toLocaleString()
                          )
                        : parseFloat(additionalCosts).toLocaleString()
                    }
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            parseFloat(transportation).toLocaleString()
                          )
                        : parseFloat(transportation).toLocaleString()
                    }
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            parseFloat(discount).toLocaleString()
                          )
                        : parseFloat(discount).toLocaleString()
                    }
                  </td>
                  <td style="padding: 3px 2px; border: 1px solid #ddd; text-align: right; font-size: 7px;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            parseFloat(correctTotal).toLocaleString()
                          )
                        : parseFloat(correctTotal).toLocaleString()
                    }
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
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers((index + 1).toString())
                        : index + 1
                    }
                  </td>
                  <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">
                    ${
                      sale?.chalan_date
                        ? isBanglaMode
                          ? convertToBengaliNumbers(
                              formatDateConsistently(new Date(sale.chalan_date))
                            )
                          : formatDateConsistently(new Date(sale.chalan_date))
                        : "N/A"
                    }
                  </td>
                  <td style="padding: 6px 4px; border: 1px solid #ddd;">
                    ${(sale?.customer_organization_name || sale?.organization_name || "N/A").substring(0, 25)}${
                  (sale?.customer_organization_name || sale?.organization_name || "").length > 25 ? "..." : ""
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
                        ? convertToBengaliNumbers(
                            parseFloat(sale?.total_amount || 0).toLocaleString()
                          )
                        : parseFloat(sale?.total_amount || 0).toLocaleString()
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
              showDetails ? "10" : "5"
            }" style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">
              ${isBanglaMode ? "মোট" : "TOTAL"}
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">
              ${
                isBanglaMode
                  ? convertToBengaliNumbers(
                      salesData
                        .reduce(
                          (sum, sale) =>
                            sum + parseFloat(sale?.total_amount || 0),
                          0
                        )
                        .toLocaleString()
                    )
                  : salesData
                      .reduce(
                        (sum, sale) =>
                          sum + parseFloat(sale?.total_amount || 0),
                        0
                      )
                      .toLocaleString()
              }
            </td>
          </tr>
        </tfoot>
      </table>

      <!-- Footer Section -->
      <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
        <div>
          <p style="margin: 0; font-weight: bold;">
            ${isBanglaMode ? "মোট রেকর্ড:" : "Total Records:"} ${
        isBanglaMode
          ? convertToBengaliNumbers(salesData.length.toString())
          : salesData.length
      } ${isBanglaMode ? "(সম্পূর্ণ ডেটা)" : "(Complete Data)"}
          </p>
        </div>
        <div>
          <p style="margin: 0;">
            ${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${
        isBanglaMode ? convertToBengaliNumbers(formattedDate) : formattedDate
      }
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
                  isBanglaMode ? "গ্রাহকের নাম:" : "Supplier Name:"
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
                } ${
                  isBanglaMode
                    ? convertToBengaliNumbers(
                        formatDateConsistently(new Date(filters.startDate))
                      )
                    : formatDateConsistently(new Date(filters.startDate))
                }</p>`
              : ""
          }
          ${
            filters.endDate
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "শেষ তারিখ:" : "End Date:"
                } ${
                  isBanglaMode
                    ? convertToBengaliNumbers(
                        formatDateConsistently(new Date(filters.endDate))
                      )
                    : formatDateConsistently(new Date(filters.endDate))
                }</p>`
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
    } catch (error) {
      console.error("❌ Error generating PDF:", error);
      setFeedbackMessage("❌ Failed to generate PDF. Please try again.");
    }
  };

  const handleDownloadXLSX = () => {
    if (!filteredSales || filteredSales.length === 0) {
      setFeedbackMessage(
        isBanglaMode
          ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
          : "No data available for XLSX export"
      );
      return;
    }

    const isDetailed = filters.detailsFilter === "with";
    const rows = isDetailed
      ? filteredSales.flatMap((sale, saleIndex) => {
          const products = sale?.sale_products?.length
            ? sale.sale_products
            : [
                {
                  product_package: "N/A",
                  product_unit_price: 0,
                  quantity: 0,
                },
              ];

          return products.map((product, productIndex) => ({
            SL: productIndex === 0 ? saleIndex + 1 : "",
            Date:
              productIndex === 0
                ? formatDate(sale?.chalan_date)
                : "",
            "Organization Name":
              productIndex === 0
                ? sale?.customer_organization_name || sale?.organization_name || "N/A"
                : "",
            "Owner Name":
              productIndex === 0
                ? sale?.customer_name || sale?.customer_organization_name || "N/A"
                : "",
            "Product Name": product?.product_package || "N/A",
            "Unit Price": Number(product?.product_unit_price || 0),
            Quantity: Number(product?.quantity || 0),
            "Line Total":
              Number(product?.product_unit_price || 0) * Number(product?.quantity || 0),
            "Additional Cost": productIndex === 0 ? Number(sale?.other_cost || 0) : "",
            Transportation:
              productIndex === 0
                ? Number(sale?.transport_cost || sale?.transportion_cost || 0)
                : "",
            Discount: productIndex === 0 ? Number(sale?.overall_discount || 0) : "",
          }));
        })
      : filteredSales.map((sale, index) => ({
          SL: index + 1,
          Date: formatDate(sale?.chalan_date),
          "Organization Name": sale?.customer_organization_name || sale?.organization_name || "N/A",
          "Owner Name": sale?.customer_name || sale?.customer_organization_name || "N/A",
          Quantity: Number(sale?.total_quantity || sale?.quantity || 0),
          "Total Supply": Number(sale?.total_sale_amount || sale?.product_total_price || 0),
        }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Supply Report");
    XLSX.writeFile(workbook, `supply-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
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
        const response = await axios.get("/api/auth/supplier/product_cat/", {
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
        const response = await axios.get("/api/auth/supplier", {
          params: { name },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data && Array.isArray(response.data.suppliers)) {
          setCustomers(response.data.suppliers);
        }
      } catch (error) {
        console.error("Error fetching customers:", error.message);
      }
    }
  };

  const fetchSales = async (token, page, fetchAll = false, retryCount = 0) => {
    setLoading(true);
    try {
      const params = {};

      if (!fetchAll && page) {
        params.page = page;
      }

      if (fetchAll) {
        params.fetchAll = "true"; // 👈 Must include this for all-data fetch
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

      const response = await axios.get("/api/auth/report/supply_report", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.sales)) {
        const salesWithParsedProducts = response.data.sales.map((sale) => ({
          ...sale,
          sale_products: getSaleProducts(sale),
        }));

        if (fetchAll) {
          setAllSales(salesWithParsedProducts);
          console.log("✅ All sales loaded:", salesWithParsedProducts.length);
        } else {
          setSales(salesWithParsedProducts);
          console.log("✅ Sample sale data:", salesWithParsedProducts[0]); // Debug log
          const total =
            response.data.sales[0]?.total ||
            response.data.total ||
            response.data.total_count ||
            0;
          setTotalPages(Math.ceil(total / 10) || 1);
          console.log(
            "✅ Paginated sales loaded:",
            salesWithParsedProducts.length
          );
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

      // Retry logic for connection errors
      if (error.response?.status === 503 && retryCount < 3) {
        console.log(`🔄 Retrying request (attempt ${retryCount + 1}/3)...`);
        setFeedbackMessage(`Database busy, retrying... (${retryCount + 1}/3)`);

        // Wait before retrying (exponential backoff)
        await new Promise((resolve) =>
          setTimeout(resolve, (retryCount + 1) * 1000)
        );

        return fetchSales(token, page, fetchAll, retryCount + 1);
      }

      setFeedbackMessage(
        error.response?.status === 503
          ? "Database is temporarily busy. Please try again in a moment."
          : "Failed to fetch sales"
      );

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
    window.open(`/module/supply/add_supply_product/${targetId}`, "_blank");
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;

    // Debug logging for detailsFilter changes
    if (name === "detailsFilter") {
      console.log("🔄 Details filter changed:", {
        from: filters.detailsFilter,
        to: value,
        isMounted: isMounted,
      });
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
    }
  }, [token]);

  // Debug effect to track filter state
  useEffect(() => {
    console.log("🔍 Filter state updated:", {
      detailsFilter: filters.detailsFilter,
      isMounted: isMounted,
      shouldShowDetailed: filters.detailsFilter === "with",
      filtersObject: filters,
    });

    // Force re-render when filter changes
    if (filters.detailsFilter === "without") {
      console.log("✅ Forcing summary table render");
    } else {
      console.log("📋 Forcing detailed table render");
    }
  }, [filters.detailsFilter, isMounted]);

  // Debounced filter effect
  useEffect(() => {
    if (!token || !isMounted) return;
    // Clear previous debounce
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    debounceTimeout.current = setTimeout(() => {
      setCurrentPage(1);
      fetchSales(token, 1, false); // Only fetch paginated data
      // Note: PDF data will be fetched only when needed in handleDownloadPDF
    }, 500); // Increased debounce to 500ms to reduce rapid calls
    return () => clearTimeout(debounceTimeout.current);
  }, [
    filters.customer_name,
    filters.invoice_number,
    filters.startDate,
    filters.endDate,
    filters.product_id,
    filters.customer_id,
    token,
    isMounted,
  ]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchSales(token, 1, false); // Only reset to page 1 when applying new filters
    // PDF data will be fetched only when PDF is generated
  };

  // Always prefer chalan date for date values in this report.
  const getChalanDateValue = (sale) => sale?.chalan_date;

  // Replace the existing filteredSales definition (around line 882) with this:
  const filteredSales = sales.filter((sale) => {
    const { customer_name, invoice_number, startDate, endDate } = filters;

    // Use chalan date for filtering.
    let saleDate = null;
    const chalanDate = getChalanDateValue(sale);
    if (chalanDate) {
      const parsedDate = new Date(chalanDate);
      // Check if the date is valid
      if (!isNaN(parsedDate.getTime())) {
        saleDate = parsedDate.toISOString().split("T")[0];
      }
    }

    // If no valid date found and date filters are applied, exclude this record
    if ((startDate || endDate) && !saleDate) {
      return false;
    }

    return (
      (!customer_name ||
        (sale.customer_name || sale.customer_organization_name || "")
          .toLowerCase()
          .includes(customer_name.toLowerCase())) &&
      (!invoice_number ||
        (sale.invoice_number || "")
          .toLowerCase()
          .includes(invoice_number.toLowerCase())) &&
      (!startDate || (saleDate && saleDate >= startDate)) &&
      (!endDate || (saleDate && saleDate <= endDate))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("report_supply_report_page", page);
    setCurrentPage(page);
    fetchSales(token, page, false);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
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

  const getDisplayProductName = (sale) => {
    if (sale?.product_name) return sale.product_name;
    if (sale?.sale_products?.[0]?.product_package) {
      return sale.sale_products[0].product_package;
    }
    if (sale?.sale_products?.[0]?.product_name) {
      return sale.sale_products[0].product_name;
    }
    return "N/A";
  };

  // Replace the existing formatDate function (around line 648) with this:
  const formatDate = (dateString) => {
    if (!dateString || !isMounted) return "N/A";

    try {
      const date = new Date(dateString);

      // Check if the date is valid
      if (isNaN(date.getTime())) {
        return "N/A";
      }
      return formatDateConsistently(date);
    } catch (error) {
      console.error("Error formatting date:", error);
      return "N/A";
    }
  };

  // Function to render detailed sales table - FIXED VERSION
  const renderDetailedSalesTable = () => {
    // 1. Prepare a helper that totals the line items of a sale
    const getProductTotal = (sale) =>
      (sale.sale_products ?? []).reduce(
        (acc, p) =>
          acc + (Number(p.product_unit_price) || 0) * (Number(p.quantity) || 0),
        0
      );

    return (
      <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
        {/* ===== HEAD ===== */}
        <thead className="bg-gray-200">
          <tr>
            <th className="py-2 px-4 text-left">
              {isBanglaMode ? "তারিখ" : "Date"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "সংস্থার নাম" : "Organization Name"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "দর" : "Price"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "পরিমাণ (ব্যাগ)" : "Quantity (bag)"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "অতিরিক্ত খরচ" : "Additional Costs"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "পরিবহন" : "Transportation"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "ছাড়" : "Discount"}
            </th>
            <th className="py-2 px-4 text-right">
              {isBanglaMode ? "মোট" : "Total"}
            </th>
          </tr>
        </thead>

        {/* ===== BODY ===== */}
        <tbody>
          {filteredSales.map((sale) => {
            const productTotal = getProductTotal(sale);
            const additionalCosts = Number(sale.other_cost) || 0;
            const transportation = Number(sale.transportion_cost) || 0;
            const discount = Number(sale.overall_discount) || 0;
            // Fixed calculation: (Price * Quantity) + Additional Costs + Transportation - Discount
            const correctTotal =
              productTotal + additionalCosts + transportation - discount;

            console.log("🔍 Sale debug:", {
              invoice: sale.invoice_number,
              productTotal,
              additionalCosts,
              transportation,
              discount,
              correctTotal,
            });

            /* -------- product rows for this sale -------- */
            const productRows =
              sale.sale_products && sale.sale_products.length > 0
                ? sale.sale_products.map((product, idx) => (
                    <tr
                      key={`${sale.invoice_number}-${idx}`}
                      className="border-t hover:bg-gray-100 transition-colors duration-200"
                    >
                      <td className="py-2 px-4 text-center">
                        {idx === 0 ? (isBanglaMode ? convertToBengaliNumbers(formatDate(getChalanDateValue(sale))) : formatDate(getChalanDateValue(sale))) : ""}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {idx === 0 ? sale.customer_organization_name || sale.organization_name || "N/A" : ""}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {product.product_package || "N/A"}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode ? convertToBengaliNumbers((product.product_unit_price || 0).toLocaleString()) : (product.product_unit_price || 0).toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(product.quantity || 0) : (product.quantity || 0)}</td>
                      <td className="py-2 px-4 text-center">
                        {idx === 0
                          ? (isBanglaMode ? convertToBengaliNumbers((sale.other_cost || 0).toLocaleString()) : (sale.other_cost || 0).toLocaleString())
                          : ""}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {idx === 0
                          ? (isBanglaMode ? convertToBengaliNumbers((sale.transportion_cost || 0).toLocaleString()) : (sale.transportion_cost || 0).toLocaleString())
                          : ""}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {idx === 0
                          ? (isBanglaMode ? convertToBengaliNumbers((sale.overall_discount || 0).toLocaleString()) : (sale.overall_discount || 0).toLocaleString())
                          : ""}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {idx === 0
                          ? (isBanglaMode ? convertToBengaliNumbers(correctTotal.toLocaleString()) : correctTotal.toLocaleString())
                          : (isBanglaMode ? convertToBengaliNumbers((
                              (product.product_unit_price || 0) *
                              (product.quantity || 0)
                            ).toLocaleString()) : (
                              (product.product_unit_price || 0) *
                              (product.quantity || 0)
                            ).toLocaleString())}
                      </td>

                      {/* Empty placeholders for alignment */}
                      {/* <td className="py-2 px-4 text-center"></td> */}
                    </tr>
                  ))
                : [
                    /* still show one empty-product row if none exist */
                    <tr
                      key={`${sale.invoice_number}-empty`}
                      className="border-t hover:bg-gray-100 transition-colors duration-200"
                    >
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode ? convertToBengaliNumbers(formatDate(getChalanDateValue(sale))) : formatDate(getChalanDateValue(sale))}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {sale.customer_organization_name || sale.organization_name || "N/A"}
                      </td>
                      <td className="py-2 px-4 text-center">—</td>
                      <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers("0") : "0"}</td>
                      <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers("0") : "0"}</td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode ? convertToBengaliNumbers(additionalCosts.toLocaleString()) : additionalCosts.toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode ? convertToBengaliNumbers(transportation.toLocaleString()) : transportation.toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(discount.toLocaleString()) : discount.toLocaleString()}</td>
                      <td className="py-2 px-4 text-center">
                        {isBanglaMode ? convertToBengaliNumbers(correctTotal.toLocaleString()) : correctTotal.toLocaleString()}
                      </td>
                      {/* <td className="py-2 px-4 text-center"></td> */}
                    </tr>,
                  ];

            /* -------- summary row for this sale -------- */
            const summaryRow = (
              <tr
                key={`summary-${sale.invoice_number}`}
                className="font-semibold bg-gray-50 border-t"
              >
                <td className="py-2 px-4 text-right" colSpan={3}>
                  {isBanglaMode ? "মোট" : "Total"}
                </td>
                <td className="py-2 px-4 text-center">
                  {isBanglaMode ? convertToBengaliNumbers((sale.sale_products ?? [])
                    .reduce(
                      (acc, p) => acc + (Number(p.product_unit_price) || 0),
                      0
                    )
                    .toLocaleString()) : (sale.sale_products ?? [])
                    .reduce(
                      (acc, p) => acc + (Number(p.product_unit_price) || 0),
                      0
                    )
                    .toLocaleString()}
                </td>
                <td className="py-2 px-4 text-center">
                  {isBanglaMode ? convertToBengaliNumbers((sale.sale_products ?? [])
                    .reduce((acc, p) => acc + (Number(p.quantity) || 0), 0)
                    .toLocaleString()) : (sale.sale_products ?? [])
                    .reduce((acc, p) => acc + (Number(p.quantity) || 0), 0)
                    .toLocaleString()}
                </td>

                <td className="py-2 px-4 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(additionalCosts.toLocaleString()) : additionalCosts.toLocaleString()}
                </td>
                <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(transportation.toLocaleString()) : transportation.toLocaleString()}</td>
                <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(discount.toLocaleString()) : discount.toLocaleString()}</td>
                <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(correctTotal.toLocaleString()) : correctTotal.toLocaleString()}</td>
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
    );
  };

  // Function to render summary sales table
  // Replace the renderSummarySalesTable function with this updated version:
  const renderSummarySalesTable = () => {
    return (
      <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
        <thead className="bg-gray-200">
          <tr>
            <th className="py-2 px-4 text-left">
              {isBanglaMode ? "তারিখ" : "Date"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "সংস্থার নাম" : "Organization Name"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "পরিমাণ (ব্যাগ)" : "Quantity (bag)"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}
            </th>
            <th className="py-2 px-4 text-center">
              {isBanglaMode ? "মন্তব্য" : "Remarks"}
            </th>
            <th className="py-2 px-4 text-right">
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
              <td className="py-2 px-4 text-center">
                {isBanglaMode ? convertToBengaliNumbers(formatDate(getChalanDateValue(sale))) : formatDate(getChalanDateValue(sale))}
              </td>
              <td className="py-2 px-4 text-center">
                {sale?.customer_organization_name ||
                  sale?.organization_name ||
                  "N/A"}
              </td>
              <td className="py-2 px-4 text-center">
                {sale?.customer_name || "N/A"}
              </td>
              <td className="py-2 px-4 text-center">
                {isBanglaMode ? convertToBengaliNumbers(sale?.total_quantity || sale?.quantity || "0") : (sale?.total_quantity || sale?.quantity || "0")}
              </td>
              <td className="py-2 px-4 text-center">
                {sale?.total_sale_amount || sale?.product_total_price
                  ? isBanglaMode ? convertToBengaliNumbers(parseFloat(
                      sale?.total_sale_amount || sale?.product_total_price
                    ).toLocaleString()) : parseFloat(
                      sale?.total_sale_amount || sale?.product_total_price
                    ).toLocaleString()
                  : "0"}
              </td>
              <td className="py-2 px-4 text-center" title={sale?.remarks || ""}>
                {sale?.remarks && sale.remarks.length > 20
                  ? sale.remarks.slice(0, 20) + ".."
                  : sale?.remarks || ""}
              </td>
              <td className="py-2 px-4 text-center">
                <button
                  onClick={() => handleRowClick(sale)}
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
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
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
          {isBanglaMode ? "সরবরাহ রিপোর্ট" : "Supply Report"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex justify-between items-center mb-6 w-11/12 max-w-7xl">
          <form autoComplete="off" onSubmit={handleFilterSubmit} className="flex flex-wrap gap-2 w-full">
            {/* Filter Type Selector */}
            <select
              name="filterType"
              value={filters.filterType}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow"
            >
              <option value="all">{isBanglaMode ? "সকল" : "All"}</option>
              <option value="product">
                {isBanglaMode ? "পণ্য দ্বারা" : "By Product"}
              </option>
              <option value="customer">
                {isBanglaMode ? "সরবরাহকারী দ্বারা" : "By Supplier"}
              </option>
            </select>

            {/* Conditionally render Product or Customer filter based on selection */}
            {filters.filterType === "product" && (
              <select
                name="product_id"
                value={filters.product_id}
                onChange={handleFilterChange}
                className="border border-gray-300 rounded p-2 flex-grow"
              >
                <option value="">
                  {isBanglaMode ? "পণ্য নির্বাচন করুন" : "Select Product"}
                </option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.supply_product_name || product.supply_product_id}
                  </option>
                ))}
              </select>
            )}

            {filters.filterType === "customer" && (
              <select
                name="customer_id"
                value={filters.customer_id}
                onChange={handleFilterChange}
                className="border border-gray-300 rounded p-2 flex-grow"
              >
                <option value="">
                  {isBanglaMode ? "সরবরাহকারী নির্বাচন করুন" : "Select Supplier"}
                </option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.supplier_organization_name || customer.owner_name}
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
              className="border border-gray-300 rounded p-2 flex-grow"
            />
            <input
              type="date"
              name="endDate"
              placeholder={isBanglaMode ? "শেষ তারিখ" : "End Date"}
              value={filters.endDate}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow"
            />

            {/* Details Filter Dropdown */}
            <select
              name="detailsFilter"
              value={filters.detailsFilter}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow"
            >
              <option value="without">
                {isBanglaMode
                  ? "বিস্তারিত ছাড়া সরবরাহ"
                  : "Supply without details"}
              </option>
              <option value="with">
                {isBanglaMode ? "বিস্তারিত সহ সরবরাহ" : "Supply with details"}
              </option>
            </select>

            <button
              type="button"
              onClick={handleDownloadPDF}
              className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadXLSX}
              className="bg-emerald-600 text-white px-4 py-2 rounded hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              XLSX
            </button>
          </form>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : !isMounted ? (
          <p className="text-center text-gray-500">Initializing...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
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
                  {isBanglaMode ? "সরবরাহ রিপোর্ট" : "Supply Report"}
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
                        {isBanglaMode ? "তারিখ" : "Date"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "সংস্থার নাম" : "Organization Name"}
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
                        productTotal + (sale.transport_cost || 0);

                      const productRows =
                        sale.sale_products && sale.sale_products.length > 0
                          ? sale.sale_products.map((product, idx) => (
                              <tr
                                key={`${sale.invoice_number}-${idx}`}
                                className="border"
                              >
                                <td className="py-2 px-2 border">
                                  {idx === 0 ? formatDate(getChalanDateValue(sale)) : ""}
                                </td>
                                <td className="py-2 px-2 border">
                                  {idx === 0 ? sale.customer_name || "N/A" : ""}
                                </td>
                                <td className="py-2 px-2 border">
                                  {idx === 0 ? sale.customer_organization_name || sale.organization_name || "N/A" : ""}
                                </td>
                                <td className="py-2 px-2 border">
                                  {product.product_package || "N/A"}
                                </td>
                                <td className="py-2 px-2 border">
                                  {(product.product_unit_price || 0).toLocaleString()}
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
                                  {formatDate(getChalanDateValue(sale))}
                                </td>
                                <td className="py-2 px-2 border">
                                  {sale.customer_name || "N/A"}
                                </td>
                                <td className="py-2 px-2 border">
                                  {sale.customer_organization_name || sale.organization_name || "N/A"}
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
                            colSpan={6}
                          >
                            {isBanglaMode ? "মোট" : "Total"}
                          </td>
                          <td className="py-2 px-2 border">
                            {productTotal.toLocaleString()}
                          </td>
                          <td className="py-2 px-2 border">
                            {(sale.transport_cost || 0).toLocaleString()}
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
                        {isBanglaMode ? "ইনভয়েস নম্বর" : "Invoice No"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "তারিখ" : "Date"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "মোবাইল" : "Mobile"}
                      </th>
                      <th className="py-2 px-2 border text-center">
                        {isBanglaMode ? "পরিমাণ" : "Quantity"}
                      </th>
                      <th className="py-2 px-2 border text-right">
                        {isBanglaMode ? "মোট পরিমাণ" : "Total Amount"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSales.map((sale, index) => (
                      <tr key={index} className="border">
                        <td className="py-2 px-2 border text-left">{index + 1}</td>
                        <td className="py-2 px-2 border text-center">
                          {sale?.invoice_number || "N/A"}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {formatDate(getChalanDateValue(sale))}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {sale?.customer_name || "N/A"}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {sale?.customer_mobile || "N/A"}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {sale?.total_quantity || "0"}
                        </td>
                        <td className="py-2 px-2 border text-right">
                          {sale?.total_sale_amount?.toLocaleString() || "0"}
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
                      {isBanglaMode ? "মোট সরবরাহ:" : "Total Supplies:"}{" "}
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
                        ? "মোট সরবরাহ মূল্য:"
                        : "Total Supply Amount:"}{" "}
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
            <div
              className="overflow-x-auto"
              key={`table-${filters.detailsFilter}-${Date.now()}`}
            >
              {filters.detailsFilter === "with"
                ? renderDetailedSalesTable()
                : renderSummarySalesTable()}
            </div>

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

      {/* View Modal */}
      {isModalOpen && selectedSale && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "ক্রয় বিবরণ" : "Buy Details"}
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
                    {isBanglaMode ? "গ্রাহকের নাম:" : "Supplier Name:"}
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
                    {selectedSale.customer_mobile || "N/A"}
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
                    {isBanglaMode ? convertToBengaliNumbers(formatDate(getChalanDateValue(selectedSale))) : formatDate(getChalanDateValue(selectedSale))}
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
                    {isBanglaMode ? "মোট সরবরাহ:" : "Total Supply:"}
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
                    {isBanglaMode ? convertToBengaliNumbers(selectedSale.transport_cost?.toLocaleString() || "0") : (selectedSale.transport_cost?.toLocaleString() || "0")}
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
                            {isBanglaMode ? convertToBengaliNumbers((
                              prod.product_unit_price * prod.quantity
                            ).toLocaleString()) : (
                              prod.product_unit_price * prod.quantity
                            ).toLocaleString()}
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

export default SupplyReport;
