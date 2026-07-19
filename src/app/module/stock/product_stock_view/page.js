"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { createRoot } from "react-dom/client";
import { useRouter } from "next/navigation";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import CompanyHeader from "../../../_components/CompanyHeader";
import { getLocalStorage } from "../../../_utils/localStorage";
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

const ProductStockView = () => {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [filters, setFilters] = useState({
    supply_product_name: "",
    package_variant: "",
    warehouse_name: "",
    min_quantity: "",
    max_quantity: "",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("stock", "product_stock_view");
  const [isClient, setIsClient] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!feedbackMessage) return;

    const shouldAutoHideMessage =
      feedbackMessage.includes("Preparing PDF data") ||
      feedbackMessage.includes("Generating header") ||
      feedbackMessage.includes("Generating PDF") ||
      feedbackMessage.includes("PDF generated successfully") ||
      feedbackMessage.includes("Preparing XLSX data") ||
      feedbackMessage.includes("XLSX exported successfully") ||
      feedbackMessage.includes("XLSX ডেটা প্রস্তুত হচ্ছে") ||
      feedbackMessage.includes("XLSX সফলভাবে এক্সপোর্ট হয়েছে");

    if (!shouldAutoHideMessage) return;

    const timeoutId = setTimeout(() => {
      setFeedbackMessage("");
    }, 2500);

    return () => clearTimeout(timeoutId);
  }, [feedbackMessage]);

  // Create printable company header using the reusable component
  const createPrintableCompanyHeader = async (title, customContent) => {
    if (!isMounted || typeof window === "undefined") return "";

    try {
      console.log("Creating printable company header...");

      // Create a static version of CompanyHeader for PDF
      const StaticCompanyHeader = ({ title, customContent }) => {
        const [companyData, setCompanyData] = React.useState({
          company_name: "",
          address: "",
          logo: "",
          phones: [],
          emails: [],
        });

        React.useEffect(() => {
          const fetchData = async () => {
            try {
              const savedCompanyId =
                getLocalStorage("company_id") || getLocalStorage("user_id");
              const tokenResponse = await axios.get("/api/auth/token");
              const token = tokenResponse.data?.token;

              if (token && savedCompanyId) {
                const response = await axios.get(
                  "/api/auth/administration/company_profile",
                  {
                    params: { company_id: savedCompanyId },
                    headers: { Authorization: `Bearer ${token}` },
                  }
                );

                if (response.data && response.data.success) {
                  const { company_info, phones, emails } = response.data.data;
                  setCompanyData({
                    company_name: company_info.company_name || "",
                    address: company_info.address || "",
                    logo: company_info.logo || "",
                    phones: phones || [],
                    emails: emails || [],
                  });
                }
              }
            } catch (error) {
              console.error("Error fetching company data for PDF:", error);
            }
          };
          fetchData();
        }, []);

        return (
          <div style={{ textAlign: "center", marginBottom: "20px" }}>
            <img
              src={companyData.logo || "/asset/logo.jpg"}
              alt="company logo"
              style={{
                width: "80px",
                height: "80px",
                objectFit: "contain",
                margin: "0 auto 10px auto",
                display: "block",
              }}
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
            <h1
              style={{
                fontSize: "24px",
                fontWeight: "bold",
                margin: "10px 0",
                color: "#333",
              }}
            >
              {companyData.company_name || "Loading..."}
            </h1>
            <p style={{ fontSize: "12px", color: "#000", margin: "8px 0" }}>
              {companyData.address || "Loading address..."}
              {companyData.phones.length > 0 && (
                <> || মোবাইল নং {companyData.phones.map(p => p.phone_number).join(", ")}</>
              )}
            </p>
            <div
              style={{ borderTop: "1px dotted #999", margin: "15px 0" }}
            ></div>
            {title && (
              <p
                style={{
                  fontSize: "18px",
                  fontWeight: "600",
                  margin: "15px 0",
                  color: "#333",
                }}
              >
                {title}
              </p>
            )}
            {customContent && (
              <div style={{ fontSize: "12px", margin: "10px 0" }}>
                {customContent}
              </div>
            )}
            <div
              style={{ borderTop: "1px dotted #999", margin: "15px 0" }}
            ></div>
          </div>
        );
      };

      // Create a temporary container
      const tempContainer = document.createElement("div");
      tempContainer.style.position = "absolute";
      tempContainer.style.left = "-9999px";
      tempContainer.style.top = "-9999px";
      document.body.appendChild(tempContainer);

      // Render the component
      const root = createRoot(tempContainer);

      return new Promise((resolve) => {
        root.render(
          React.createElement(StaticCompanyHeader, { title, customContent })
        );

        // Wait for the component to render and data to load
        setTimeout(() => {
          const html = tempContainer.innerHTML;
          console.log("Generated company header HTML:", html);

          // Cleanup
          root.unmount();
          document.body.removeChild(tempContainer);

          resolve(html);
        }, 2000); // Wait 2 seconds for data to load
      });
    } catch (error) {
      console.error("Error creating printable company header:", error);
      return "";
    }
  };

  useEffect(() => {
    setIsClient(true);
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    // Restore pagination page if returning from details
    const savedPage = sessionStorage.getItem("product_stock_view_page");
    if (savedPage) {
      setCurrentPage(Number(savedPage));
      sessionStorage.removeItem("product_stock_view_page");
    }
  }, []);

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
      fetchProducts(token, currentPage);
    }
  }, [token, currentPage]);

  const formatDateConsistently = (date = new Date()) => {
    if (!isClient) return "";
    try {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${day}/${month}/${year}`;
    } catch {
      return "";
    }
  };

  // Create a separate function to fetch with updated filters
  const fetchProductsWithFilters = async (token, page, currentFilters) => {
    setLoading(true);
    try {
      // Start with just the page parameter
      const params = { page: page };

      // Only add non-empty filters
      if (currentFilters.supply_product_name)
        params.supply_product_name = currentFilters.supply_product_name;
      if (currentFilters.package_variant !== "")
        params.package_variant = currentFilters.package_variant;
      if (currentFilters.warehouse_name)
        params.warehouse_name = currentFilters.warehouse_name;
      if (currentFilters.min_quantity)
        params.min_quantity = currentFilters.min_quantity;
      if (currentFilters.max_quantity)
        params.max_quantity = currentFilters.max_quantity;

      console.log("Fetching with params:", params); // Debug log to see what's being sent

      const response = await axios.get(
        "/api/auth/stock/stock_view/product_stock_view",
        {
          params,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data && Array.isArray(response.data.products)) {
        setProducts(response.data.products);
        // Use the total from API response or calculate from products length
        const total = response.data.total || response.data.products.length;
        setTotalPages(Math.ceil(total / 10));
      } else {
        setProducts([]);
        setTotalPages(0);
      }
    } catch (error) {
      console.error("Error fetching products:", error);
      setFeedbackMessage("Failed to fetch products");
      setProducts([]);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  };

  // Update the original fetchProducts function to use this new function
  const fetchProducts = async (token, page) => {
    fetchProductsWithFilters(token, page, filters);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    fetchProducts(token, page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;

    // Special handling for package_variant
    let newValue;
    if (name === "package_variant") {
      // If the user selects the empty option, set it to an empty string
      newValue = value === "" ? "" : Number(value);
    } else {
      newValue = value;
    }

    setFilters((prev) => ({ ...prev, [name]: newValue }));

    // Make sure to reset to the first page
    setCurrentPage(1);

    // Use the updated filters for fetching
    const updatedFilters = { ...filters, [name]: newValue };
    fetchProductsWithFilters(token, 1, updatedFilters);
  };

  const clearFilters = () => {
    setFilters({
      supply_product_name: "",
      package_variant: "",
      warehouse_name: "",
      min_quantity: "",
      max_quantity: "",
    });
    setCurrentPage(1);
    fetchProductsWithFilters(token, 1, {
      supply_product_name: "",
      package_variant: "",
      warehouse_name: "",
      min_quantity: "",
      max_quantity: "",
    });
  };

  // PDF Export functionality
  const handleDownloadPDF = async () => {
    if (!isClient || !isMounted || typeof window === "undefined") return;

    try {
      setFeedbackMessage(
        isBanglaMode ? "PDF ডেটা প্রস্তুত হচ্ছে..." : "Preparing PDF data..."
      );

      // Always fetch all data from the database, ignoring filters
      const response = await axios.get(
        "/api/auth/stock/stock_view/product_stock_view",
        {
          params: { currentPage: 1, limit: 100000 }, // fetch all records
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      const allData =
        response.data && Array.isArray(response.data.products)
          ? response.data.products
          : [];

      if (!allData || allData.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "PDF তৈরির জন্য কোনো ডেটা নেই"
            : "No data available for PDF generation"
        );
        return;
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

      // Calculate total quantities
      const totalQuantityBags = allData.reduce(
        (sum, item) => sum + parseFloat(item.remaining_quantity || 0),
        0
      );
      const totalQuantityMon = allData.reduce(
        (sum, item) =>
          sum +
          (parseFloat(item.remaining_quantity || 0) *
            parseFloat(item.quantity_in_package || 0)) /
            40,
        0
      );
      const totalQuantityKg = allData.reduce(
        (sum, item) =>
          sum +
          parseFloat(item.remaining_quantity || 0) *
            parseFloat(item.quantity_in_package || 0),
        0
      );

      // Render CompanyHeader for PDF using the reusable component
      setFeedbackMessage(
        isBanglaMode ? "হেডার তৈরি হচ্ছে..." : "Generating header..."
      );

      const companyHeaderHTML = await createPrintableCompanyHeader(
        isBanglaMode ? "পণ্য স্টক রিপোর্ট" : "Product Stock Report",
        null // No custom content for now
      );

      // Build table rows
      const tableRows = allData
        .map(
          (item, idx) => `
        <tr style="${
          idx % 2 === 0
            ? "background-color: #fafafa;"
            : "background-color: #ffffff;"
        }">
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            item?.product_name || "N/A"
          }</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            item?.quantity_in_package || 0
          } ${isBanglaMode ? "কেজি" : "KG"}</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            Number(item?.remaining_quantity || 0).toLocaleString()
          }</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            (((item?.remaining_quantity || 0) * (item?.quantity_in_package || 0)) / 40).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          }</td>
          <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; height: 50px;">${
            Number((item?.remaining_quantity || 0) * (item?.quantity_in_package || 0)).toLocaleString()
          }</td>
        </tr>
      `
        )
        .join("");

      // Create PDF content element
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "280mm"; // Increased width to accommodate more columns
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.minHeight = "100vh";

      pdfElement.innerHTML = `
        <style>
          @media print {
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; page-break-after: auto; }
            thead { display: table-header-group; }
            tfoot { display: table-footer-group; }
          }
        </style>
        
        <!-- Company Header -->
        <div style="margin-bottom: 15px;">
          ${companyHeaderHTML}
        </div>

        <!-- Data Table -->
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "নাম" : "Name"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "প্যাকেজ" : "Package (kg)"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "পরিমাণ (বস্তা)" : "Quantity (bag)"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "পরিমাণ (মণ)" : "Quantity (mon)"
              }</th>
              <th style="padding: 12px 4px; border: 1px solid #ddd; text-align: center !important; vertical-align: middle !important; font-weight: bold; height: 50px;">${
                isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (kg)"
              }</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
          <tfoot>
            <tr style="background-color: #d1fae5; font-weight: bold;">
              <td colspan="2" style="padding: 12px 4px; border: 1px solid #ddd; text-align: right; color: #059669; height: 50px;">${
                isBanglaMode ? "মোট পরিমাণ" : "Total Quantity"
              }</td>
              <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center; color: #059669; height: 50px;">${totalQuantityBags.toLocaleString()}</td>
              <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center; color: #059669; height: 50px;">${totalQuantityMon.toLocaleString()}</td>
              <td style="padding: 12px 4px; border: 1px solid #ddd; text-align: center; color: #059669; height: 50px;">${totalQuantityKg.toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>
        
        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div>
            <p style="margin: 0; font-weight: bold;">${
              isBanglaMode ? "মোট রেকর্ড" : "Total Records"
            }: ${allData.length}</p>
          </div>
          <div>
            <p style="margin: 0;">${
              isBanglaMode ? "প্রিন্ট তারিখ" : "Print Date"
            }: ${formattedDate}</p>
          </div>
        </div>
        
        <div style="margin-top: 40px; font-size: 10px;">
          <div style="display: flex; justify-content: space-between; margin-top: 50px;">
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"
            }</p></div>
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"
            }</p></div>
            <div style="text-align: center;"><div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div><p style="margin-top: 4px;">${
              isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"
            }</p></div>
          </div>
        </div>
      `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.8, 0.2, 0.5, 0.2], // Increased top margin for header
        filename: `product-stock-report-${currentDate.getFullYear()}-${String(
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
        jsPDF: { unit: "in", format: "a4", orientation: "landscape" }, // Changed to landscape to fit all columns
      };

      setFeedbackMessage(isBanglaMode ? "PDF তৈরি হচ্ছে..." : "Generating PDF...");
      const pdfBlob = await html2pdf().set(opt).from(pdfElement).output("blob");
      document.body.removeChild(pdfElement);

      const pdfUrl = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(pdfUrl, "_blank");

      if (printWindow) {
        printWindow.onload = () => {
          printWindow.focus();
          printWindow.print();
          setTimeout(() => URL.revokeObjectURL(pdfUrl), 5000);
        };
      } else {
        const downloadLink = document.createElement("a");
        downloadLink.href = pdfUrl;
        downloadLink.download = opt.filename;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
        URL.revokeObjectURL(pdfUrl);
      }

      setFeedbackMessage(
        isBanglaMode ? "PDF সফলভাবে তৈরি হয়েছে" : "PDF generated successfully"
      );
    } catch (error) {
      console.error("PDF generation error:", error);
      setFeedbackMessage(
        isBanglaMode
          ? "PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।"
          : "Failed to generate PDF. Please try again."
      );
    }
  };

  // XLSX Export functionality
  const handleDownloadXLSX = async () => {
    try {
      setFeedbackMessage(
        isBanglaMode ? "XLSX ডেটা প্রস্তুত হচ্ছে..." : "Preparing XLSX data..."
      );

      const response = await axios.get(
        "/api/auth/stock/stock_view/product_stock_view",
        {
          params: { currentPage: 1, limit: 100000 },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const allData =
        response.data && Array.isArray(response.data.products)
          ? response.data.products
          : [];

      if (!allData.length) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      const headers = isBanglaMode
        ? {
            name: "নাম",
            bagSize: "প্যাকেজ",
            quantityBag: "পরিমাণ (বস্তা)",
            quantityMon: "পরিমাণ (মণ)",
            quantityKg: "পরিমাণ (কেজি)",
            totalLabel: "মোট পরিমাণ",
            sheetName: "পণ্য স্টক",
          }
        : {
            name: "Name",
            bagSize: "Package (kg)",
            quantityBag: "Quantity (Bag)",
            quantityMon: "Quantity (mon)",
            quantityKg: "Quantity (kg)",
            totalLabel: "Total Quantity",
            sheetName: "Product Stock",
          };

      const rows = allData.map((item) => {
        const qtyBag = Number(item?.remaining_quantity || 0);
        const bagSizeKg = Number(item?.quantity_in_package || 0);
        const qtyKg = qtyBag * bagSizeKg;
        const qtyMon = qtyKg / 40;

        return {
          [headers.name]: item?.product_name || "N/A",
          [headers.bagSize]: bagSizeKg,
          [headers.quantityBag]: qtyBag,
          [headers.quantityMon]: Number(qtyMon.toFixed(2)),
          [headers.quantityKg]: Number(qtyKg.toFixed(2)),
        };
      });

      const totalQuantityBags = allData.reduce(
        (sum, item) => sum + Number(item?.remaining_quantity || 0),
        0
      );
      const totalQuantityMon = allData.reduce(
        (sum, item) =>
          sum +
          (Number(item?.remaining_quantity || 0) *
            Number(item?.quantity_in_package || 0)) /
            40,
        0
      );
      const totalQuantityKg = allData.reduce(
        (sum, item) =>
          sum +
          Number(item?.remaining_quantity || 0) *
            Number(item?.quantity_in_package || 0),
        0
      );

      rows.push({
        [headers.name]: headers.totalLabel,
        [headers.bagSize]: "",
        [headers.quantityBag]: Number(totalQuantityBags.toFixed(2)),
        [headers.quantityMon]: Number(totalQuantityMon.toFixed(2)),
        [headers.quantityKg]: Number(totalQuantityKg.toFixed(2)),
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, headers.sheetName);

      const now = new Date();
      const filename = `product-stock-report-${now.getFullYear()}-${String(
        now.getMonth() + 1
      ).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.xlsx`;

      XLSX.writeFile(workbook, filename);
      setFeedbackMessage(
        isBanglaMode ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে" : "XLSX exported successfully"
      );
    } catch (error) {
      console.error("XLSX export error:", error);
      setFeedbackMessage(
        isBanglaMode ? "XLSX এক্সপোর্ট ব্যর্থ হয়েছে" : "Failed to export XLSX"
      );
    }
  };

  const filteredCustomers = products.filter((productStock) => {
    const { supply_product_name, package_variant } = filters;
    console.log("filtered data", filters);
    return (
      (!supply_product_name ||
        productStock.product_name
          .toLowerCase()
          .includes(supply_product_name.toLowerCase())) &&
      (!package_variant ||
        productStock.quantity_in_package === Number(package_variant))
    );
  });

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
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 overflow-y-auto ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <div className="px-4 pb-4 pt-0 lg:px-8 lg:pb-8">
        <h1 className="text-2xl font-bold mb-6 text-center">
          {isBanglaMode ? "পণ্য স্টক ব্যবস্থাপনা" : "Product Stock Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-center mb-4">
          <input
            type="text"
            name="supply_product_name"
            placeholder={isBanglaMode ? "পণ্যের নাম দিয়ে ছাঁকুন" : "Filter by Product Name"}
            value={filters.supply_product_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[140px]"
          />
          <select
            name="package_variant"
            value={filters.package_variant}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 h-10"
          >
            <option value="">{isBanglaMode ? "সব প্যাকেজ" : "All Sizes"}</option>
            <option value="25">25 kg</option>
            <option value="40">40 kg</option>
            <option value="50">50 kg</option>
          </select>
          <button
            onClick={clearFilters}
            className="bg-gray-400 text-white px-4 py-2 rounded hover:bg-gray-500 transition-colors h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "ফিল্টার মুছুন" : "Clear"}
          </button>
          <button
            onClick={handleDownloadPDF}
            className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "পিডিএফ" : "PDF"}
          </button>
          <button
            onClick={handleDownloadXLSX}
            className="bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600 transition-colors h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "এক্সেল" : "XLSX"}
          </button>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                  <th className="py-2 px-4 text-left">{isBanglaMode ? "পণ্যের নাম" : "Product Name"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "প্যাকেজ (কেজি)" : "Package (kg)"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিমাণ (বস্তা)" : "Quantity (Bag)"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিমাণ (মণ)" : "Quantity (Mon)"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (Kg)"}</th>
                  <th className="py-2 px-4 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((item, index) => {
                  const bags = Number(item?.remaining_quantity || 0);
                  const bagSize = Number(item?.quantity_in_package || 0);
                  const kg = bags * bagSize;
                  const mon = kg / 40;
                  return (
                    <tr key={index} className="border-t hover:bg-gray-50">
                      <td className="py-2 px-4">{isBanglaMode ? convertToBengaliNumbers((currentPage - 1) * 10 + index + 1) : (currentPage - 1) * 10 + index + 1}</td>
                      <td className="py-2 px-4">{item?.product_name || "N/A"}</td>
                      <td className="py-2 px-4 text-center">{bagSize}</td>
                      <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(bags.toLocaleString()) : bags.toLocaleString()}</td>
                      <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(mon.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })) : mon.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td>
                      <td className="py-2 px-4 text-center">{isBanglaMode ? convertToBengaliNumbers(kg.toLocaleString()) : kg.toLocaleString()}</td>
                      <td className="py-2 px-4 text-center">
                        <button
                          onClick={() => { sessionStorage.setItem("product_stock_view_page", currentPage); router.push(`/module/stock/product_stock_view/details/${item.product_id}`); }}
                          className="p-1 text-blue-600 rounded hover:bg-blue-100"
                          title={isBanglaMode ? "বিবরণ দেখুন" : "View Details"}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  );
                })}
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
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default ProductStockView;
