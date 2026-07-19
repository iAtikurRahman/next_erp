"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { useRouter } from "next/navigation";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { createPrintableCompanyHeader } from "../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const CustomerDueReport = () => {
  const router = useRouter();
  const [customers, setCustomers] = useState([]);
  const [allCustomers, setAllCustomers] = useState([]);
  const [transactions, setTransactions] = useState([]); // New state for transaction data
  const [filters, setFilters] = useState({
    organization: "",
    owner: "",
    filterType: "All",
    selectedCustomer: "",
    selectedArea: "",
  });
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  // New states for dropdown data
  const [customersList, setCustomersList] = useState([]);
  const [areasList, setAreasList] = useState([]);

  // States for sidebar collapse and dark mode
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "supplier_due_report");
  const [areaInfo, setAreaInfo] = useState([]);

  // State to track if component is mounted (client-side)
  const [isMounted, setIsMounted] = useState(false);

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
    console.log("Component mounted, isBarMode:", areaInfo);
    // Restore pagination page if returning from details
    const savedPage = parseInt(sessionStorage.getItem("supplier_due_report_page") || "1", 10);
    if (savedPage > 1) {
      setCurrentPage(savedPage);
      sessionStorage.removeItem("supplier_due_report_page");
    }
  }, []);

  useEffect(() => {
    if (!feedbackMessage) return;

    const shouldAutoHideXlsxSuccess =
      feedbackMessage.includes("XLSX exported successfully") ||
      feedbackMessage.includes("XLSX সফলভাবে এক্সপোর্ট হয়েছে");

    if (!shouldAutoHideXlsxSuccess) return;

    const timeoutId = setTimeout(() => {
      setFeedbackMessage("");
    }, 3000);

    return () => clearTimeout(timeoutId);
  }, [feedbackMessage]);

  // Fixed date formatting function to prevent hydration errors
  const formatDateConsistently = (date = new Date()) => {
    if (!isMounted) {
      return "";
    }

    try {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${day}/${month}/${year}`;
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

  // Helper function to calculate payment due
  const calculatePaymentDue = (customer) => {
    return Number(customer?.remaining_balance || 0);
  };

  // Helper function to sort customers by payment due in descending order
  const sortCustomersByPaymentDue = (customersList) => {
    return [...customersList].sort((a, b) => {
      const dueA = calculatePaymentDue(a);
      const dueB = calculatePaymentDue(b);
      return dueB - dueA; // Descending order
    });
  };

  const isBySupplierSelected =
    filters.filterType === "By Supplier" && !!filters.selectedCustomer;

  const calculateTransactionDue = (transactionList = []) => {
    const totalSupply = transactionList.reduce((sum, transaction) => {
      return transaction?.source === "supply_stock"
        ? sum + Number(transaction?.amount || 0)
        : sum;
    }, 0);

    const totalPayment = transactionList.reduce((sum, transaction) => {
      return transaction?.source === "payment"
        ? sum + Number(transaction?.amount || 0)
        : sum;
    }, 0);

    return totalSupply - totalPayment;
  };

  // Helper function to get all data for PDF
  const getAllDisplayData = () => {
    if (isBySupplierSelected) {
      return transactions; // For customer transactions, we use the same data
    }
    // Ensure PDF data is also sorted by payment due in descending order
    return sortCustomersByPaymentDue(allCustomers);
  };

  // UPDATED PDF GENERATION FUNCTION with support for transaction data
  const handleDownloadPDF = async () => {
    if (!isMounted) return;

    try {
      const displayData = getAllDisplayData();

      if (!displayData || displayData.length === 0) {
        setFeedbackMessage("No data available for PDF generation");
        return;
      }

      const html2pdf = (await import("html2pdf.js")).default;
      const currentDate = new Date();
      const formattedDate = formatDateConsistently(currentDate);
      const formattedTime = formatTimeConsistently(currentDate);

      const companyHeaderHTML = await createPrintableCompanyHeader(
        "Supplier Due Report"
      );

      const selectedAreaName =
        areasList.find(
          (area) => String(area.area_id) === String(filters.selectedArea)
        )?.name || "";

      const pdfElement = document.createElement("div");
      pdfElement.style.width = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.boxSizing = "border-box";

      // Determine report title based on filter type
      const reportTitle =
        isBySupplierSelected
          ? isBanglaMode
            ? "সরবরাহকারী লেনদেন রিপোর্ট"
            : "Supplier Transaction Report"
          : isBanglaMode
            ? "সরবরাহকারীগ্র ডিউ রিপোর্ট"
            : "Supplier Due Report";

      // Generate table headers based on filter type
      const tableHeaders =
        isBySupplierSelected
          ? `
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 8%;">${isBanglaMode ? "ক্রমিক" : "SL"
          }</th>
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 20%;">${isBanglaMode ? "লেনদেন আইডি" : "Transaction ID"
          }</th>
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 30%;">${isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"
          }</th>
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 12%;">${isBanglaMode ? "সোর্স" : "Source"
          }</th>
        <th style="padding: 4px 3px; text-align: right; border: 1px solid #ddd; width: 15%;">${isBanglaMode ? "পরিমাণ" : "Amount"
          }</th>
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 15%;">${isBanglaMode ? "পেমেন্ট তারিখ" : "Payment Date"
          }</th>
      `
          : `
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 8%;">${isBanglaMode ? "ক্রমিক" : "SL"
          }</th>
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 22%;">${isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"
          }</th>
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 20%;">${isBanglaMode ? "মালিকের নাম" : "Owner Name"
          }</th>
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 16%;">${isBanglaMode ? "এলাকার নাম" : "Area Name"
          }</th>
        <th style="padding: 4px 3px; text-align: left; border: 1px solid #ddd; width: 14%;">${isBanglaMode ? "মোবাইল নং" : "Mobile No"
          }</th>
        <th style="padding: 4px 3px; text-align: right; border: 1px solid #ddd; width: 20%;">${isBanglaMode ? "পেমেন্ট বাকি" : "Payment Due"
          }</th>
      `;

      // Generate table rows based on filter type
      const tableRows =
        isBySupplierSelected
          ? displayData
            .map(
              (transaction, index) => `
          <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
            <td style="padding: 4px 3px; border: 1px solid #ddd; text-align: center;">${isBanglaMode
                  ? convertToBengaliNumbers((index + 1).toString())
                  : index + 1
                }</td>
            <td style="padding: 4px 3px; border: 1px solid #ddd;">${transaction?.transaction_id || "N/A"
                }</td>
            <td style="padding: 4px 3px; border: 1px solid #ddd;">
              ${(transaction?.org_name || "N/A").substring(0, 35)}${(transaction?.org_name || "").length > 35 ? "..." : ""
                }
            </td>
            <td style="padding: 4px 3px; border: 1px solid #ddd;">${transaction?.source || "N/A"
                }</td>
            <td style="padding: 4px 3px; border: 1px solid #ddd; text-align: right;">
              ${isBanglaMode
                  ? convertToBengaliNumbers(
                    parseFloat(transaction?.amount || 0).toLocaleString()
                  )
                  : parseFloat(transaction?.amount || 0).toLocaleString()
                }
            </td>
            <td style="padding: 4px 3px; border: 1px solid #ddd;">
              ${transaction?.payment_date
                  ? isBanglaMode
                    ? convertToBengaliNumbers(
                      formatDateConsistently(new Date(transaction.payment_date))
                    )
                    : formatDateConsistently(new Date(transaction.payment_date))
                  : "N/A"
                }
            </td>
          </tr>
        `
            )
            .join("")
          : displayData
            .map((customer, index) => {
              // Calculate due amount using the helper function
              const dueAmount = calculatePaymentDue(customer);

              return `
            <tr style="${index % 2 === 0 ? "background-color: #fafafa;" : ""}">
              <td style="padding: 4px 3px; border: 1px solid #ddd; text-align: center;">${isBanglaMode
                  ? convertToBengaliNumbers((index + 1).toString())
                  : index + 1
                }</td>
              <td style="padding: 4px 3px; border: 1px solid #ddd;">
                ${((customer?.supplier_organization_name || customer?.customer_organization_name || "N/A")).substring(
                  0,
                  30
                )}${((customer?.supplier_organization_name || customer?.customer_organization_name || "")).length > 30
                  ? "..."
                  : ""
                }
              </td>
              <td style="padding: 4px 3px; border: 1px solid #ddd;">
                ${(customer?.owner_name || "N/A").substring(
                  0,
                  30
                )}${(customer?.owner_name || "").length > 30
                  ? "..."
                  : ""
                }
              </td>
              <td style="padding: 4px 3px; border: 1px solid #ddd;">${customer?.area_name || "N/A"
                }</td>
              <td style="padding: 4px 3px; border: 1px solid #ddd;">${customer?.phone
                  ? isBanglaMode
                    ? convertToBengaliNumbers(customer.phone)
                    : customer.phone
                  : "N/A"
                }</td>
              <td style="padding: 4px 3px; border: 1px solid #ddd; text-align: right;">
                ${isBanglaMode
                  ? convertToBengaliNumbers(dueAmount.toLocaleString())
                  : dueAmount.toLocaleString()
                }
              </td>
            </tr>
          `;
            })
            .join("");

      // Generate footer totals based on filter type
      const footerTotals =
        isBySupplierSelected
          ? `
        <tr style="background-color: #e9e9e9; font-weight: bold;">
          <td colspan="4" style="padding: 6px 3px; border: 1px solid #ddd; text-align: center;">${isBanglaMode ? "মোট" : "TOTAL"
          }</td>
          <td style="padding: 6px 3px; border: 1px solid #ddd; text-align: right;">
            ${isBanglaMode
            ? convertToBengaliNumbers(
              calculateTransactionDue(displayData).toLocaleString()
            )
            : calculateTransactionDue(displayData).toLocaleString()
          }
          </td>
          <td style="padding: 6px 3px; border: 1px solid #ddd; text-align: center;">-</td>
        </tr>
      `
          : `
        <tr style="background-color: #e9e9e9; font-weight: bold;">
          <td colspan="5" style="padding: 6px 3px; border: 1px solid #ddd; text-align: center;">${isBanglaMode ? "মোট" : "TOTAL"
          }</td>
          <td style="padding: 6px 3px; border: 1px solid #ddd; text-align: right;">
            ${isBanglaMode
            ? convertToBengaliNumbers(
              displayData
                .reduce(
                  (sum, customer) => sum + calculatePaymentDue(customer),
                  0
                )
                .toLocaleString()
            )
            : displayData
              .reduce(
                (sum, customer) => sum + calculatePaymentDue(customer),
                0
              )
              .toLocaleString()
          }
          </td>
        </tr>
      `;

      pdfElement.innerHTML = `
    <!-- Company Header Section -->
    ${companyHeaderHTML}

    <!-- Data Table -->
    <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 20px;">
      <thead>
        <tr style="background-color: #f5f5f5;">
          ${tableHeaders}
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
      <tfoot>
        ${footerTotals}
      </tfoot>
    </table>

    <!-- Footer Section -->
    <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
      <div>
        <p style="margin: 0; font-weight: bold;">
          ${isBanglaMode ? "মোট রেকর্ড:" : "Total Records:"} ${isBanglaMode
          ? convertToBengaliNumbers(displayData.length.toString())
          : displayData.length
        }
        </p>
      </div>
      <div>
        <p style="margin: 0;">
          ${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${isBanglaMode ? convertToBengaliNumbers(formattedDate) : formattedDate
        }
        </p>
      </div>
    </div>

    <!-- Applied Filters Section -->
    ${filters.organization || filters.owner || filters.selectedArea
          ? `
      <div style="margin-top: 15px; padding: 10px; background-color: #f9f9f9; border: 1px solid #ddd; font-size: 9px;">
        <p style="margin: 0 0 5px 0; font-weight: bold;">${isBanglaMode ? "প্রয়োগকৃত ফিল্টার:" : "Applied Filters:"
          }</p>
        ${filters.organization
            ? `<p style="margin: 2px 0;">${isBanglaMode ? "প্রতিষ্ঠান:" : "Organization Name:"
            } ${filters.organization}</p>`
            : ""
          }
        ${filters.owner
            ? `<p style="margin: 2px 0;">${isBanglaMode ? "মালিক:" : "Owner Name:"} ${filters.owner
            }</p>`
            : ""
          }
        ${filters.selectedArea
            ? `<p style="margin: 2px 0;">${isBanglaMode ? "এলাকা:" : "Area Name:"} ${selectedAreaName || filters.selectedArea
            }</p>`
            : ""
          }
      </div>`
          : ""
        }
  `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.5, 0.2, 0.5, 0.2],
        filename: `${isBySupplierSelected
          ? "customer-transaction"
          : "customer-due"
          }-report-${currentDate.getFullYear()}-${String(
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

      const pdfBlob = await html2pdf().set(opt).from(pdfElement).output("blob");

      document.body.removeChild(pdfElement);

      const pdfUrl = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(pdfUrl, "_blank");

      if (printWindow) {
        printWindow.onload = function () {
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

      setFeedbackMessage("PDF generated successfully!");
    } catch (error) {
      console.error("Error generating PDF:", error);
      setFeedbackMessage("Failed to generate PDF. Please try again.");
    }
  };

  const handleDownloadXLSX = () => {
    try {
      const displayData = getAllDisplayData();

      if (!displayData || displayData.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      const formatNumberForXLSX = (value) => {
        const numericValue = Number(value || 0);
        if (!Number.isFinite(numericValue)) return "0";

        return numericValue.toLocaleString("en-US", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
      };

      const rows = isBySupplierSelected
        ? displayData.map((transaction, index) => ({
            SL: index + 1,
            "Transaction ID": transaction?.transaction_id || "N/A",
            "Organization Name": transaction?.org_name || "N/A",
            Source: transaction?.source || "N/A",
            Amount: formatNumberForXLSX(transaction?.amount || 0),
            "Payment Date": transaction?.payment_date
              ? formatDateConsistently(new Date(transaction.payment_date))
              : "N/A",
          }))
        : displayData.map((supplier, index) => ({
            SL: index + 1,
            "Organization Name":
              supplier?.supplier_organization_name ||
              supplier?.customer_organization_name ||
              "N/A",
            "Owner Name": supplier?.owner_name || "N/A",
            "Area Name": supplier?.area_name || "N/A",
            "Mobile No": supplier?.phone || "N/A",
            "Payment Due": formatNumberForXLSX(calculatePaymentDue(supplier)),
          }));

      const totalValue = isBySupplierSelected
        ? calculateTransactionDue(displayData)
        : displayData.reduce(
            (sum, supplier) => sum + calculatePaymentDue(supplier),
            0
          );

      rows.push(
        isBySupplierSelected
          ? {
              SL: "",
              "Transaction ID": "",
              "Organization Name": "",
              Source: "TOTAL",
              Amount: formatNumberForXLSX(totalValue),
              "Payment Date": "",
            }
          : {
              SL: "",
              "Organization Name": "",
              "Owner Name": "",
              "Area Name": "",
              "Mobile No": "TOTAL",
              "Payment Due": formatNumberForXLSX(totalValue),
            }
      );

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Report");

      const currentDate = new Date();
      const filePrefix = isBySupplierSelected
        ? "supplier-transaction-report"
        : "supplier-due-report";
      const filename = `${filePrefix}-${currentDate.getFullYear()}-${String(
        currentDate.getMonth() + 1
      ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
        2,
        "0"
      )}.xlsx`;

      XLSX.writeFile(workbook, filename);
      setFeedbackMessage(
        isBanglaMode
          ? "XLSX সফলভাবে এক্সপোর্ট হয়েছে"
          : "XLSX exported successfully"
      );
    } catch (error) {
      console.error("XLSX export error:", error);
      setFeedbackMessage(
        isBanglaMode
          ? "XLSX এক্সপোর্ট ব্যর্থ হয়েছে"
          : "Failed to export XLSX"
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

  const ITEMS_PER_PAGE = 10;

  // UPDATED useEffect to ensure data loading
  useEffect(() => {
    if (token && isMounted) {
      fetchCustomers(token);
      fetchAllAreaInfo(token);
    }
  }, [token, isMounted]);

  // FIXED: New function to fetch customers list for dropdown
  const fetchCustomersList = async (token) => {
    try {
      const response = await axios.get("/api/auth/supplier", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.suppliers)) {
        setCustomersList(response.data.suppliers);
        console.log("Customers list loaded:", response.data.suppliers);
      } else {
        console.warn("Unexpected customers response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching customers list:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch customers list");
    }
  };

  // FIXED: New function to fetch areas list for dropdown
  const fetchAreasList = async (token) => {
    try {
      const response = await axios.get("/api/auth/customer/area_info", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setAreasList(response.data.data);
        console.log("Areas list loaded:", response.data.data);
      } else {
        console.warn("Unexpected areas response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching areas list:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch areas list");
    }
  };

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

  // UPDATED: Modified fetchCustomers function to handle both customer due and transaction data
  const fetchCustomers = async (token) => {
    setLoading(true);
    try {
      const params = { fetchAll: "true" };

      // Keep transaction mode support for supplier-specific flow.
      if (isBySupplierSelected) {
        params.customer_id = filters.selectedCustomer;
      } else {
        if (filters.organization && filters.organization.trim() !== "") {
          params.org_name = filters.organization.trim();
        }
        if (filters.owner && filters.owner.trim() !== "") {
          params.name = filters.owner.trim();
        }
        if (filters.selectedArea) {
          params.area_id = filters.selectedArea;
        }
      }

      const response = await axios.get("/api/auth/report/supplier_due_report", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data?.success) {
        if (isBySupplierSelected) {
          if (Array.isArray(response.data.report)) {
            setTransactions(response.data.report);
            setAllCustomers([]);
          }
        } else {
          if (Array.isArray(response.data.report)) {
            const filteredSuppliers = response.data.report.filter(supplier => {
              const dueAmount = calculatePaymentDue(supplier);
              return dueAmount > 0;
            });
            const sortedSuppliers = sortCustomersByPaymentDue(filteredSuppliers);
            setAllCustomers(sortedSuppliers);
            setTransactions([]);
          }
        }
      } else {
        console.warn("⚠️ Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error("❌ Error fetching Supplier Due Report:", error);
      setFeedbackMessage("Failed to fetch Supplier Due Report");
    } finally {
      setLoading(false);
    }
  };

  // Derive current page data from allCustomers
  useEffect(() => {
    if (!isBySupplierSelected) {
      const start = (currentPage - 1) * ITEMS_PER_PAGE;
      setCustomers(allCustomers.slice(start, start + ITEMS_PER_PAGE));
      setTotalPages(Math.ceil(allCustomers.length / ITEMS_PER_PAGE));
    }
  }, [allCustomers, currentPage, isBySupplierSelected]);

  const handleRowClick = (item) => {
    sessionStorage.setItem("supplier_due_report_page", currentPage);
    router.push(`/module/report/supplier_report/view/${item.id}`);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prevFilters) => ({
      ...prevFilters,
      [name]: value,
    }));
  };

  // FIXED: Updated function to handle filter type change
  const handleFilterTypeChange = (e) => {
    const newFilterType = e.target.value;
    setFilters((prevFilters) => ({
      ...prevFilters,
      filterType: newFilterType,
      selectedCustomer: "",
      selectedArea: "",
      organization: "",
      owner: "",
    }));

    // Reset current page when filter type changes
    setCurrentPage(1);

    // Clear data when switching filter types
    setCustomers([]);
    setTransactions([]);
    setAllCustomers([]);

    // Fetch dropdown data based on selected filter type
    if (newFilterType === "By Supplier") {
      fetchCustomersList(token);
    } else if (newFilterType === "By Area") {
      fetchAreasList(token);
    }
  };

  // FIXED: Updated debounced filter effect
  useEffect(() => {
    if (!token || !isMounted) return;

    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }

    debounceTimeout.current = setTimeout(() => {
      setCurrentPage(1);
      fetchCustomers(token);
    }, 300);

    return () => clearTimeout(debounceTimeout.current);
  }, [
    filters.organization,
    filters.owner,
    filters.selectedCustomer,
    filters.selectedArea,
    filters.filterType,
    token,
    isMounted,
  ]);

  useEffect(() => {
    if (!token || !isMounted) return;
    fetchAreasList(token);
  }, [token, isMounted]);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    if (isMounted) {
      localStorage.setItem("isBarMode", newBarMode);
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    if (isMounted) {
      localStorage.setItem("isBanglaMode", newLanguageMode);
    }
  };

  // Don't render until component is mounted to avoid hydration issues
  if (!isMounted) {
    return null;
  }

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <style>{`
        .sdr-scroll::-webkit-scrollbar { display: none; }
      `}</style>
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`sdr-scroll absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center overflow-y-auto ${isBarMode ? "md:left-[50px]" : "md:left-[200px]"
          }`}
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "সরবরাহকারী বাকি রিপোর্ট" : "Supplier Due Report"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <form autoComplete="off" className="flex justify-between items-center mb-6 w-11/12 max-w-7xl">
          <div className="flex flex-wrap gap-3 w-full">
            <input
              type="text"
              name="organization"
              placeholder={
                isBanglaMode
                  ? "প্রতিষ্ঠানের নাম দ্বারা ফিল্টার করুন"
                  : "Filter by Organization Name"
              }
              value={filters.organization}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 min-w-[220px] flex-1"
            />

            <input
              type="text"
              name="owner"
              placeholder={
                isBanglaMode
                  ? "মালিকের নাম দ্বারা ফিল্টার করুন"
                  : "Filter by Owner Name"
              }
              value={filters.owner}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 min-w-[220px] flex-1"
            />

            <select
              name="selectedArea"
              value={filters.selectedArea}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 min-w-[220px] flex-1"
            >
              <option value="">
                {isBanglaMode ? "এলাকা অনুযায়ী ফিল্টার" : "Filter by Area Name"}
              </option>
              {areasList.map((area) => (
                <option key={area.area_id} value={area.area_id}>
                  {area.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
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
                className="bg-emerald-600 text-white px-4 py-2 rounded hover:bg-emerald-700 transition-colors"
              >
                XLSX
              </button>
            </div>
          </div>
        </form>

        {/* Total Due Amount Card */}
        <div className="mb-4 w-11/12 max-w-7xl bg-white p-4 shadow-md rounded-lg">
          <div className="flex justify-center items-center space-x-2">
            <h3 className="text-base font-semibold text-gray-700">
              {isBanglaMode ? "মোট বাকি পরিমাণ:" : "Total Due Amount:"}
            </h3>
            <p className="text-lg font-bold text-blue-600">
              {(() => {
                if (isBySupplierSelected) {
                  const totalDueAmount = calculateTransactionDue(transactions);
                  return isBanglaMode
                    ? convertToBengaliNumbers(totalDueAmount.toLocaleString())
                    : totalDueAmount.toLocaleString();
                }
                const totalDueAmount = allCustomers.reduce(
                  (sum, customer) => sum + calculatePaymentDue(customer),
                  0
                );
                return isBanglaMode
                  ? convertToBengaliNumbers(totalDueAmount.toLocaleString())
                  : totalDueAmount.toLocaleString();
              })()}
            </p>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            {/* PDF Content - Hidden from screen */}
            <div
              ref={componentRef}
              className="bg-white p-4 shadow-md print-container hidden-screen"
              style={{ display: "none" }}
            />

            {/* Screen Table */}
            {isBySupplierSelected ? (
              <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="py-2 px-3 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                    <th className="py-2 px-3 text-left">{isBanglaMode ? "তারিখ" : "Date"}</th>
                    <th className="py-2 px-3 text-left">{isBanglaMode ? "উৎস" : "Source"}</th>
                    <th className="py-2 px-3 text-right">{isBanglaMode ? "পরিমাণ" : "Amount"}</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-gray-400">
                        {isBanglaMode ? "কোনো ডেটা পাওয়া যায়নি" : "No data found"}
                      </td>
                    </tr>
                  ) : (
                    transactions.map((t, index) => (
                      <tr key={t._id || index} className="border-t hover:bg-gray-100 transition-colors">
                        <td className="py-2 px-3">{isBanglaMode ? String(index + 1).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]) : index + 1}</td>
                        <td className="py-2 px-3">{t.date ? new Date(t.date).toLocaleDateString() : "N/A"}</td>
                        <td className="py-2 px-3">{t.source || t.type || "N/A"}</td>
                        <td className="py-2 px-3 text-right">{parseFloat(t.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="py-2 px-3 text-left">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                    <th className="py-2 px-3 text-left">{isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}</th>
                    <th className="py-2 px-3 text-left">{isBanglaMode ? "মালিকের নাম" : "Owner Name"}</th>
                    <th className="py-2 px-3 text-left">{isBanglaMode ? "এলাকা" : "Area Name"}</th>
                    <th className="py-2 px-3 text-left">{isBanglaMode ? "মোবাইল" : "Mobile No"}</th>
                    <th className="py-2 px-3 text-right">{isBanglaMode ? "বাকি পরিমাণ" : "Payment Due"}</th>
                    <th className="py-2 px-3 text-center">{isBanglaMode ? "অ্যাকশন" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-gray-400">
                        {isBanglaMode ? "কোনো ডেটা পাওয়া যায়নি" : "No data found"}
                      </td>
                    </tr>
                  ) : (
                    customers.map((customer, index) => (
                      <tr key={customer._id || index} className="border-t hover:bg-gray-100 transition-colors">
                        <td className="py-2 px-3">{isBanglaMode ? String(index + 1).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]) : index + 1}</td>
                        <td className="py-2 px-3">{customer.supplier_organization_name || customer.customer_organization_name || "N/A"}</td>
                        <td className="py-2 px-3">{customer.owner_name || "N/A"}</td>
                        <td className="py-2 px-3">{customer.area_name || "N/A"}</td>
                        <td className="py-2 px-3">{customer.phone || "N/A"}</td>
                        <td className="py-2 px-3 text-right">{calculatePaymentDue(customer).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                        <td className="py-2 px-3 text-center">
                          <button
                            onClick={() => { sessionStorage.setItem("supplier_due_report_page", currentPage); router.push(`/module/report/supplier_report/view/${customer.id}`); }}
                            title="View"
                            className="p-1 text-blue-600 rounded hover:bg-blue-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                              <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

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
      {isModalOpen && selectedCustomer && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-2xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "কাস্টমার বিস্তারিত" : "Customer Details"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম:" : "Organization Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.customer_organization_name}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মালিকের নাম:" : "Owner Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.owner_name}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "কাস্টমার আইডি:" : "Customer ID:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.customer_id
                      ? isBanglaMode
                        ? convertToBengaliNumbers(selectedCustomer.customer_id.toString())
                        : selectedCustomer.customer_id
                      : "N/A"}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ফোন নম্বর:" : "Phone:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.phone
                      ? isBanglaMode
                        ? convertToBengaliNumbers(selectedCustomer.phone)
                        : selectedCustomer.phone
                      : "N/A"}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ঠিকানা:" : "Address:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.address}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "এরিয়া:" : "Area Name:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.area_name}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "এনআইডি নম্বর:" : "NID Number:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.nid_number
                      ? isBanglaMode
                        ? convertToBengaliNumbers(selectedCustomer.nid_number)
                        : selectedCustomer.nid_number
                      : "N/A"}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "কাস্টমার টাইপ:" : "Customer Type:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.customer_type}
                  </span>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "ক্রেডিট সীমা:" : "Credit Limit:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.credit_limit
                      ? isBanglaMode
                        ? convertToBengaliNumbers(selectedCustomer.credit_limit.toString())
                        : selectedCustomer.credit_limit
                      : "N/A"}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode
                      ? "প্রারম্ভিক ব্যালেন্স:"
                      : "Initial Balance:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode
                      ? convertToBengaliNumbers((selectedCustomer.initial_balance ?? 0).toString())
                      : (selectedCustomer.initial_balance ?? 0)}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "বর্তমান বাকি:" : "Remaining Balance:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.remaining_balance
                      ? isBanglaMode
                        ? convertToBengaliNumbers(selectedCustomer.remaining_balance.toString())
                        : selectedCustomer.remaining_balance
                      : "N/A"}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট পাওনা:" : "Total Payable Amount:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.total_payable_amount
                      ? isBanglaMode
                        ? convertToBengaliNumbers(selectedCustomer.total_payable_amount.toString())
                        : selectedCustomer.total_payable_amount
                      : "N/A"}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট পেমেন্ট:" : "Total Payment Amount:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {selectedCustomer.total_payment_amount
                      ? isBanglaMode
                        ? convertToBengaliNumbers(selectedCustomer.total_payment_amount.toString())
                        : selectedCustomer.total_payment_amount
                      : "N/A"}
                  </span>
                </div>
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট বাকি:" : "Total Due Amount:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode
                      ? convertToBengaliNumbers(
                        calculatePaymentDue(selectedCustomer).toLocaleString()
                      )
                      : calculatePaymentDue(selectedCustomer).toLocaleString()}
                  </span>
                </div>
                {selectedCustomer.special_note && (
                  <div className="flex">
                    <label className="w-1/2 font-semibold text-gray-700">
                      {isBanglaMode ? "বিশেষ নোট:" : "Special Note:"}
                    </label>
                    <span className="w-1/2 text-gray-600">
                      {selectedCustomer.special_note}
                    </span>
                  </div>
                )}
              </div>
            </div>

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

export default CustomerDueReport;
