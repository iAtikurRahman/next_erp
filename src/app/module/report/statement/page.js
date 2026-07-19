"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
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

const StatementReport = () => {
  const [statements, setStatements] = useState([]);
  const [allStatements, setAllStatements] = useState([]); // For PDF generation
  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    detailsFilter: "without",
    filterType: "date", // 'date', 'month', or 'year'
  });

  // States for sidebar collapse and dark mode
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStatement, setSelectedStatement] = useState(null);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("report_statement_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("report_statement_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("report", "statement");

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
  }, []);

  // Fixed date formatting function to prevent hydration errors
  const formatDateConsistently = (date = new Date()) => {
    if (!isMounted) {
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

  // Fetch all data for PDF generation
  const fetchAllDataForPDF = async () => {
    if (!token) {
      setFeedbackMessage("Authentication token not available");
      return [];
    }

    setLoading(true);
    setFeedbackMessage("Loading all data for PDF generation...");

    try {
      const params = {
        fetchAll: "true",
      };

      if (filters.startDate) {
        params.startDate = filters.startDate;
      }
      if (filters.endDate) {
        params.endDate = filters.endDate;
      }

      const response = await axios.get("/api/auth/report/statement", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (
        response.data &&
        response.data.success &&
        Array.isArray(response.data.data)
      ) {
        setAllStatements(response.data.data);
        setFeedbackMessage(
          `✅ Loaded ${response.data.data.length} records for PDF`
        );
        console.log(
          "✅ All statements loaded for PDF:",
          response.data.data.length
        );
        return response.data.data;
      } else {
        throw new Error("Invalid response format from server");
      }
    } catch (error) {
      console.error("❌ Error fetching all statements for PDF:", error);
      setFeedbackMessage(`Failed to load data for PDF: ${error.message}`);
      setAllStatements([]);
      return [];
    } finally {
      setLoading(false);
    }
  };

  // PDF generation function
  const handleDownloadPDF = async () => {
    if (!isMounted) return;

    try {
      let statementsData = [];

      // Use allStatements which is always in sync with current filters via debounce
      if (allStatements && allStatements.length > 0) {
        statementsData = [...allStatements];
      } else {
        statementsData = await fetchAllDataForPDF();
      }

      // Verify we have data
      if (!statementsData || statementsData.length === 0) {
        setFeedbackMessage("❌ No data available for PDF generation");
        return;
      }

      // Sort statements by date descending (newest first)
      statementsData.sort((a, b) => new Date(b.date) - new Date(a.date));
      
      console.log("📄 Generating PDF with", statementsData.length, "records");
      setFeedbackMessage(
        `📄 Generating PDF with ${statementsData.length} records...`
      );

      const reportTitle = isBanglaMode
        ? "বিবৃতি প্রতিবেদন"
        : "Statement Report";

      // Fetch fresh company header data for PDF
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const html2pdf = (await import("html2pdf.js")).default;

      const currentDate = new Date();
      const formattedDate = formatDateConsistently(currentDate);
      const formattedTime = formatTimeConsistently(currentDate);

      // Create PDF content element
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "200mm";
      pdfElement.style.padding = "20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";

      // Determine if we need to show details based on filter
      const showDetails = filters.detailsFilter === "with";

      pdfElement.innerHTML = `
        <!-- Header Section -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; font-size: 10px;">
          <div>
            <p style="margin: 0;">${
              isBanglaMode
                ? convertToBengaliNumbers(formattedDate)
                : formattedDate
            }, ${
        isBanglaMode ? convertToBengaliNumbers(formattedTime) : formattedTime
      }</p>
          </div>
          <div>
            <p style="margin: 0;">${
              isBanglaMode ? "রিপোর্ট নম্বর" : "Report No"
            }: SR-${
        isBanglaMode
          ? convertToBengaliNumbers(
              `${currentDate.getFullYear()}-${String(
                currentDate.getMonth() + 1
              ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
                2,
                "0"
              )}`
            )
          : `${currentDate.getFullYear()}-${String(
              currentDate.getMonth() + 1
            ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
              2,
              "0"
            )}`
      }</p>
          </div>
        </div>

        <!-- Dynamic Company Header Section -->
        ${companyHeaderHTML}

        <!-- Data Table -->
        <table style="width: 100%; border-collapse: collapse; font-size: ${
          showDetails ? "9px" : "10px"
        }; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 4px 2px; text-align: center; border: 1px solid #ddd; font-weight: bold; width: 8%;">
                ${isBanglaMode ? "তারিখ" : "Date"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 9%;">
                ${isBanglaMode ? "বিক্রয়" : "Sell"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 9%;">
                ${isBanglaMode ? "বিক্রয় ফেরত" : "Sell Return"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 9%;">
                ${isBanglaMode ? "সরবরাহ" : "Supply"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 10%;">
                ${isBanglaMode ? "পাওনা টাকা" : "Amount Receive"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 10%;">
                ${isBanglaMode ? "প্রদান টাকা" : "Amount Payment"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 10%;">
                ${isBanglaMode ? "খরচ" : "Expenditure"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 10%;">
                ${isBanglaMode ? "অন্যান্য আয়" : "Other Income"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 10%;">
                ${isBanglaMode ? "উত্তোলন" : "Withdrawal"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 10%;">
                ${isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income"}
              </th>
              <th style="padding: 4px 2px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 10%;">
                ${isBanglaMode ? "হ্যাচারি খরচ" : "Hatchery Expenditure"}
              </th>
            </tr>
          </thead>
          <tbody>
            ${statementsData
              .map((statement, index) => {
                return `
                <tr style="${
                  index % 2 === 0 ? "background-color: #fafafa;" : ""
                }">
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: center;">
                    ${
                      statement?.date
                        ? isBanglaMode
                          ? convertToBengaliNumbers(
                              formatDateConsistently(new Date(statement.date))
                            )
                          : formatDateConsistently(new Date(statement.date))
                        : "N/A"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.sell?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.sell?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.sell_return?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.sell_return?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.supply?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.supply?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.amount_receive?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.amount_receive?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.amount_payment?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.amount_payment?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.other_expenditure?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.other_expenditure?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.other_income?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.other_income?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.withdrawal?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.withdrawal?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.hatchery_income?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.hatchery_income?.toLocaleString() ||
                          "0"
                    }
                  </td>
                  <td style="padding: 4px 2px; border: 1px solid #ddd; text-align: right;">
                    ${
                      isBanglaMode
                        ? convertToBengaliNumbers(
                            statement?.details?.[0]?.hatchery_expenditure?.toLocaleString() ||
                              "0"
                          )
                        : statement?.details?.[0]?.hatchery_expenditure?.toLocaleString() ||
                          "0"
                    }
                  </td>
                </tr>
                ${
                  showDetails &&
                  statement.details &&
                  statement.details.length > 1
                    ? statement.details
                        .slice(1)
                        .map(
                          (detail) => `
                    <tr style="background-color: #f8f9fa;">
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: center;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                formatDateConsistently(new Date(detail.date))
                              )
                            : formatDateConsistently(new Date(detail.date))
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.sell?.toLocaleString() || "0"
                              )
                            : detail.sell?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.sell_return?.toLocaleString() || "0"
                              )
                            : detail.sell_return?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.supply?.toLocaleString() || "0"
                              )
                            : detail.supply?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.amount_receive?.toLocaleString() || "0"
                              )
                            : detail.amount_receive?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.amount_payment?.toLocaleString() || "0"
                              )
                            : detail.amount_payment?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.other_expenditure?.toLocaleString() || "0"
                              )
                            : detail.other_expenditure?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.other_income?.toLocaleString() || "0"
                              )
                            : detail.other_income?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.withdrawal?.toLocaleString() || "0"
                              )
                            : detail.withdrawal?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.hatchery_income?.toLocaleString() || "0"
                              )
                            : detail.hatchery_income?.toLocaleString() || "0"
                        }
                      </td>
                      <td style="padding: 4px; border: 1px solid #ddd; text-align: right;">
                        ${
                          isBanglaMode
                            ? convertToBengaliNumbers(
                                detail.hatchery_expenditure?.toLocaleString() || "0"
                              )
                            : detail.hatchery_expenditure?.toLocaleString() || "0"
                        }
                      </td>
                    </tr>
                  `
                        )
                        .join("")
                    : ""
                }
              `;
              })
              .join("")}
          </tbody>
          <tfoot>
            <tr style="background-color: #e9e9e9; font-weight: bold;">
              <td colspan="1" style="padding: 6px 2px; border: 1px solid #ddd; text-align: center; font-size: 10px;">
                ${isBanglaMode ? "মোট" : "TOTAL"}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.sell || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.sell || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.sell_return || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.sell_return || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.supply || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.supply || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.amount_receive || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.amount_receive || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.amount_payment || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.amount_payment || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.other_expenditure || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.other_expenditure || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.other_income || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.other_income || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.withdrawal || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.withdrawal || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.hatchery_income || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.hatchery_income || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
              <td style="padding: 6px 2px; border: 1px solid #ddd; text-align: right; font-size: 8px;">
                ${isBanglaMode ? convertToBengaliNumbers(statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.hatchery_expenditure || 0),
                    0
                  )
                  .toLocaleString()) : statementsData
                  .reduce(
                    (sum, statement) =>
                      sum + (statement?.details?.[0]?.hatchery_expenditure || 0),
                    0
                  )
                  .toLocaleString()}
              </td>
            </tr>
          </tfoot>
        </table>
      `;

      // Append to body temporarily for rendering
      document.body.appendChild(pdfElement);

      // PDF generation options
      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `statement-report-${currentDate.getFullYear()}-${String(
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
        `✅ PDF generated successfully with ${statementsData.length} records!`
      );
    } catch (error) {
      console.error("❌ Error generating PDF:", error);
      setFeedbackMessage("❌ Failed to generate PDF. Please try again.");
    }
  };

  const handleDownloadXLSX = async () => {
    try {
      // Use allStatements which is always in sync with current filters via debounce
      const sourceData = allStatements && allStatements.length > 0 ? allStatements : filteredStatements;

      const exportStatements = [...sourceData]
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      if (!exportStatements || exportStatements.length === 0) {
        setFeedbackMessage(
          isBanglaMode
            ? "XLSX এক্সপোর্টের জন্য কোনো ডেটা নেই"
            : "No data available for XLSX export"
        );
        return;
      }

      const rows =
        filters.detailsFilter === "with"
          ? exportStatements.flatMap((statement, index) => {
              const details = Array.isArray(statement.details)
                ? statement.details
                : [];
              if (details.length === 0) {
                return [
                  {
                    Date: formatDate(statement.date),
                    Sell: 0,
                    "Sell Return": 0,
                    Supply: 0,
                    "Amount Receive": 0,
                    "Amount Payment": 0,
                    "Expenditure": 0,
                    "Other Income": 0,
                    "Withdrawal": 0,
                    "Hatchery Income": 0,
                    "Hatchery Expenditure": 0,
                  },
                ];
              }

              return details.map((detail, detailIndex) => ({
                Date: formatDate(detail?.date || statement?.date),
                Sell: Number(detail?.sell || 0),
                "Sell Return": Number(detail?.sell_return || 0),
                Supply: Number(detail?.supply || 0),
                "Amount Receive": Number(detail?.amount_receive || 0),
                "Amount Payment": Number(detail?.amount_payment || 0),
                "Expenditure": Number(detail?.other_expenditure || 0),
                "Other Income": Number(detail?.other_income || 0),
                "Withdrawal": Number(detail?.withdrawal || 0),
                "Hatchery Income": Number(detail?.hatchery_income || 0),
                "Hatchery Expenditure": Number(detail?.hatchery_expenditure || 0),
              }));
            })
          : exportStatements.map((statement, index) => {
              const detail = statement?.details?.[0] || {};
              return {
                Date: formatDate(statement.date),
                Sell: Number(detail?.sell || 0),
                "Sell Return": Number(detail?.sell_return || 0),
                Supply: Number(detail?.supply || 0),
                "Amount Receive": Number(detail?.amount_receive || 0),
                "Amount Payment": Number(detail?.amount_payment || 0),
                "Expenditure": Number(detail?.other_expenditure || 0),
                "Other Income": Number(detail?.other_income || 0),
                "Withdrawal": Number(detail?.withdrawal || 0),
                "Hatchery Income": Number(detail?.hatchery_income || 0),
                "Hatchery Expenditure": Number(detail?.hatchery_expenditure || 0),
              };
            });

      rows.push({
        Date: "TOTAL",
        Sell: exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.sell || 0),
          0
        ),
        "Sell Return": exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.sell_return || 0),
          0
        ),
        Supply: exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.supply || 0),
          0
        ),
        "Amount Receive": exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.amount_receive || 0),
          0
        ),
        "Amount Payment": exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.amount_payment || 0),
          0
        ),
        "Expenditure": exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.other_expenditure || 0),
          0
        ),
        "Other Income": exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.other_income || 0),
          0
        ),
        "Withdrawal": exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.withdrawal || 0),
          0
        ),
        "Hatchery Income": exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.hatchery_income || 0),
          0
        ),
        "Hatchery Expenditure": exportStatements.reduce(
          (sum, statement) =>
            sum + Number(statement?.details?.[0]?.hatchery_expenditure || 0),
          0
        ),
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Statement Report");

      const currentDate = new Date();
      const filename = `statement-report-${currentDate.getFullYear()}-${String(
        currentDate.getMonth() + 1
      ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(
        2,
        "0"
      )}.xlsx`;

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
      fetchStatements(token, currentPage, false);
      fetchStatements(token, null, true);
    }
  }, [token, currentPage, isMounted]);

  const fetchStatements = async (token, page, fetchAll = false) => {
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
      if (filters.startDate) {
        params.startDate = filters.startDate;
      }
      if (filters.endDate) {
        params.endDate = filters.endDate;
      }

      const response = await axios.get("/api/auth/report/statement", {
        params: params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      console.log("Raw API Response:", response.data);
      console.log("Response success:", response.data?.success);
      console.log("Response data array check:", Array.isArray(response.data?.data));
      console.log("Response data length:", response.data?.data?.length);

      if (
        response.data &&
        response.data.success &&
        Array.isArray(response.data.data)
      ) {
        console.log("✅ Statement data fetched:", response.data.data);

        if (fetchAll) {
          setAllStatements(response.data.data);
          console.log("✅ All statements loaded:", response.data.data.length);
        } else {
          setStatements(response.data.data);
          const total = response.data.total || response.data.data.length;
          setTotalPages(Math.ceil(total / 10) || 1);
          console.log(
            "✅ Paginated statements loaded:",
            response.data.data.length
          );
        }
      } else {
        console.warn("⚠️ Unexpected statement format:", response.data);
        if (fetchAll) setAllStatements([]);
        else {
          setStatements([]);
          setTotalPages(0);
        }
      }
    } catch (error) {
      console.error(
        "❌ Error fetching statements:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch statements");
      if (fetchAll) setAllStatements([]);
      else {
        setStatements([]);
        setTotalPages(0);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRowClick = (statement) => {
    setSelectedStatement(statement);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prevFilters) => ({
      ...prevFilters,
      [name]: value,
    }));
  };

  // Debounced filter effect
  useEffect(() => {
    if (!token || !isMounted) return;
    // Clear previous debounce
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    debounceTimeout.current = setTimeout(() => {
      setCurrentPage(1);
      fetchStatements(token, 1, false);
      fetchStatements(token, null, true);
    }, 300); // 300ms debounce
    return () => clearTimeout(debounceTimeout.current);
  }, [filters.startDate, filters.endDate, token, isMounted]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchStatements(token, 1, false);
    fetchStatements(token, null, true);
  };

  const filteredStatements = statements
    .filter((statement) => {
      const { startDate, endDate } = filters;
      const statementDate = new Date(statement.date).toISOString().split("T")[0];

      return (
        (!startDate || statementDate >= startDate) &&
        (!endDate || statementDate <= endDate)
      );
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  console.log("=== STATEMENT DEBUG ===");
  console.log("Total statements:", statements.length);
  console.log("Filtered statements:", filteredStatements.length);
  console.log("Loading state:", loading);
  console.log("First statement:", statements[0]);
  console.log("=====================");

  const handlePageChange = (page) => {
    sessionStorage.setItem("report_statement_page", page);
    setCurrentPage(page);
    fetchStatements(token, page, false);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  };

  // Function to render statement table
  const renderStatementTable = () => {
    const showDetails = filters.detailsFilter === "with";

    return (
      <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
        <thead className="bg-gray-200">
          <tr>
            <th className="py-2 px-2 text-left">
              {isBanglaMode ? "তারিখ" : "Date"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "বিক্রয়" : "Sell"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "বিক্রয় ফেরত" : "Sell Return"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "সরবরাহ" : "Supply"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "পাওনা টাকা" : "Amount Receive"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "প্রদান টাকা" : "Amount Payment"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "খরচ" : "Expenditure"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "অন্যান্য আয়" : "Other Income"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "উত্তোলন" : "Withdrawal"}
            </th>
            <th className="py-2 px-2 text-center">
              {isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income"}
            </th>
            <th className="py-2 px-2 text-right">
              {isBanglaMode ? "হ্যাচারি খরচ" : "Hatchery Expenditure"}
            </th>
          </tr>
        </thead>
        <tbody>
          {filteredStatements.length === 0 ? (
            <tr>
              <td colSpan="11" className="py-8 px-4 text-center text-gray-500">
                {isBanglaMode ? "কোন তথ্য পাওয়া যায়নি" : "No data found"}
              </td>
            </tr>
          ) : (
            filteredStatements.map((statement, index) => (
            <React.Fragment key={statement.date || index}>
              <tr className="border-t hover:bg-gray-100 transition-colors duration-200">
                <td className="py-2 px-2 whitespace-nowrap text-left">{isBanglaMode ? convertToBengaliNumbers(formatDate(statement.date)) : formatDate(statement.date)}</td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.sell?.toLocaleString() || "0") : (statement?.details?.[0]?.sell?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.sell_return?.toLocaleString() || "0") : (statement?.details?.[0]?.sell_return?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.supply?.toLocaleString() || "0") : (statement?.details?.[0]?.supply?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.amount_receive?.toLocaleString() || "0") : (statement?.details?.[0]?.amount_receive?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.amount_payment?.toLocaleString() || "0") : (statement?.details?.[0]?.amount_payment?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.other_expenditure?.toLocaleString() || "0") : (statement?.details?.[0]?.other_expenditure?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.other_income?.toLocaleString() || "0") : (statement?.details?.[0]?.other_income?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.withdrawal?.toLocaleString() || "0") : (statement?.details?.[0]?.withdrawal?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-center">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.hatchery_income?.toLocaleString() || "0") : (statement?.details?.[0]?.hatchery_income?.toLocaleString() || "0")}
                </td>
                <td className="py-2 px-2 text-right">
                  {isBanglaMode ? convertToBengaliNumbers(statement?.details?.[0]?.hatchery_expenditure?.toLocaleString() || "0") : (statement?.details?.[0]?.hatchery_expenditure?.toLocaleString() || "0")}
                </td>
              </tr>
              {/* Show additional details if "with details" is selected */}
              {showDetails &&
                statement.details &&
                statement.details.length > 1 &&
                statement.details.slice(1).map((detail, detailIndex) => (
                  <tr
                    key={`${statement.date}-detail-${detailIndex}`}
                    className="bg-gray-50 border-t"
                  >
                    <td className="py-2 px-2 text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(formatDate(detail.date)) : formatDate(detail.date)}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.sell?.toLocaleString() || "0") : (detail?.sell?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.sell_return?.toLocaleString() || "0") : (detail?.sell_return?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.supply?.toLocaleString() || "0") : (detail?.supply?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.amount_receive?.toLocaleString() || "0") : (detail?.amount_receive?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.amount_payment?.toLocaleString() || "0") : (detail?.amount_payment?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.other_expenditure?.toLocaleString() || "0") : (detail?.other_expenditure?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.other_income?.toLocaleString() || "0") : (detail?.other_income?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.withdrawal?.toLocaleString() || "0") : (detail?.withdrawal?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.hatchery_income?.toLocaleString() || "0") : (detail?.hatchery_income?.toLocaleString() || "0")}
                    </td>
                    <td className="py-2 px-2 text-right text-sm text-gray-600">
                      {isBanglaMode ? convertToBengaliNumbers(detail?.hatchery_expenditure?.toLocaleString() || "0") : (detail?.hatchery_expenditure?.toLocaleString() || "0")}
                    </td>
                  </tr>
                ))}
            </React.Fragment>
          )))}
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
          {isBanglaMode ? "বিবৃতি রিপোর্ট" : "Statement Report"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex justify-between items-center mb-6 w-11/12 max-w-7xl">
          <form autoComplete="off" onSubmit={handleFilterSubmit} className="flex flex-wrap gap-2 w-full">
            {/* Date filters */}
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

            <button
              type="button"
              onClick={() => {
                const params = new URLSearchParams();
                if (filters.startDate) params.set("startDate", filters.startDate);
                if (filters.endDate) params.set("endDate", filters.endDate);
                params.set("detailsFilter", filters.detailsFilter);
                window.open(`/module/report/statement/view?${params.toString()}`, "_blank");
              }}
              className="bg-indigo-600 text-white px-4 py-2 rounded h-10 whitespace-nowrap hover:bg-indigo-700 transition-colors"
            >
              {isBanglaMode ? "ভিউ" : "View"}
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="bg-green-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap hover:bg-green-600 transition-colors"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadXLSX}
              className="bg-emerald-600 text-white px-4 py-2 rounded h-10 whitespace-nowrap hover:bg-emerald-700 transition-colors"
            >
              XLSX
            </button>
          </form>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            {/* Screen Display Table */}
            <div className="overflow-x-auto">{renderStatementTable()}</div>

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
      {isModalOpen && selectedStatement && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700 text-2xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode ? "বিবৃতি বিবরণ" : "Statement Details"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "তারিখ:" : "Date:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(formatDate(selectedStatement.date)) : formatDate(selectedStatement.date)}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট আয়:" : "Total Income:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(parseFloat(
                      selectedStatement.total_income || 0
                    ).toLocaleString()) : parseFloat(
                      selectedStatement.total_income || 0
                    ).toLocaleString()}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "মোট খরচ:" : "Total Cost:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(parseFloat(
                      selectedStatement.total_cost || 0
                    ).toLocaleString()) : parseFloat(
                      selectedStatement.total_cost || 0
                    ).toLocaleString()}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "বিক্রয়:" : "Sell:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.sell?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.sell?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "বিক্রয় ফেরত:" : "Sell Return:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.sell_return?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.sell_return?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "সরবরাহ:" : "Supply:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.supply?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.supply?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "পাওনা টাকা:" : "Amount Receive:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.amount_receive?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.amount_receive?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "প্রদান টাকা:" : "Amount Payment:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.amount_payment?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.amount_payment?.toLocaleString() || "0")}
                  </span>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "খরচ:" : "Expenditure:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.other_expenditure?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.other_expenditure?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "অন্যান্য আয়:" : "Other Income:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.other_income?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.other_income?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "উত্তোলন:" : "Withdrawal:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.withdrawal?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.withdrawal?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "হ্যাচারি আয়:" : "Hatchery Income:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.hatchery_income?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.hatchery_income?.toLocaleString() || "0")}
                  </span>
                </div>

                <div className="flex">
                  <label className="w-1/2 font-semibold text-gray-700">
                    {isBanglaMode ? "হ্যাচারি খরচ:" : "Hatchery Expenditure:"}
                  </label>
                  <span className="w-1/2 text-gray-600">
                    {isBanglaMode ? convertToBengaliNumbers(selectedStatement?.details?.[0]?.hatchery_expenditure?.toLocaleString() || "0") : (selectedStatement?.details?.[0]?.hatchery_expenditure?.toLocaleString() || "0")}
                  </span>
                </div>
              </div>
            </div>

            {/* Details Table */}
            {selectedStatement.details &&
              selectedStatement.details.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-2">
                    {isBanglaMode ? "বিস্তারিত তথ্য" : "Detailed Information"}
                  </h3>
                  <table className="min-w-full bg-white border text-xs">
                    <thead>
                      <tr>
                        <th className="py-1 px-2 border text-xs text-left">
                          {isBanglaMode ? "বিক্রয়" : "Sell"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "বিক্রয় ফেরত" : "Sell Return"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "সরবরাহ" : "Supply"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "পাওনা টাকা" : "Amount Receive"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "প্রদান টাকা" : "Amount Payment"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "খরচ" : "Expenditure"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "অন্যান্য আয়" : "Other Income"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "উত্তোলন" : "Withdrawal"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "হ্যাচারি খরচ" : "Hatchery Expenditure"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-center">
                          {isBanglaMode ? "মোট আয়" : "Total Income"}
                        </th>
                        <th className="py-1 px-2 border text-xs text-right">
                          {isBanglaMode ? "মোট খরচ" : "Total Cost"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedStatement.details.map((detail, idx) => (
                        <tr key={idx}>
                          <td className="py-1 px-2 border text-xs text-left">
                            {isBanglaMode ? convertToBengaliNumbers(detail.sell?.toLocaleString() || "0") : (detail.sell?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.sell_return?.toLocaleString() || "0") : (detail.sell_return?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.supply?.toLocaleString() || "0") : (detail.supply?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.amount_receive?.toLocaleString() || "0") : (detail.amount_receive?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.amount_payment?.toLocaleString() || "0") : (detail.amount_payment?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.other_expenditure?.toLocaleString() || "0") : (detail.other_expenditure?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.other_income?.toLocaleString() || "0") : (detail.other_income?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.withdrawal?.toLocaleString() || "0") : (detail.withdrawal?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.hatchery_income?.toLocaleString() || "0") : (detail.hatchery_income?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs text-center">
                            {isBanglaMode ? convertToBengaliNumbers(detail.hatchery_expenditure?.toLocaleString() || "0") : (detail.hatchery_expenditure?.toLocaleString() || "0")}
                          </td>
                          <td className="py-1 px-2 border text-xs font-semibold text-center">
                            {(() => { const ti = ((detail.amount_receive || 0) + (detail.other_income || 0) + (detail.hatchery_income || 0)); return isBanglaMode ? convertToBengaliNumbers(ti.toLocaleString()) : ti.toLocaleString(); })()}
                          </td>
                          <td className="py-1 px-2 border text-xs font-semibold text-right">
                            {(() => { const tc = ((detail.amount_payment || 0) + (detail.other_expenditure || 0) + (detail.hatchery_expenditure || 0) + (detail.withdrawal || 0)); return isBanglaMode ? convertToBengaliNumbers(tc.toLocaleString()) : tc.toLocaleString(); })()}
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

export default StatementReport;
