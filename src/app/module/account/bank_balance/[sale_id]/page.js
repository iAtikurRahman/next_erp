"use client";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useParams } from "next/navigation";
import * as XLSX from "xlsx";
import ErpHeader from "../../../../_components/ErpHeader";
import ErpSidebar from "../../../../_components/ErpSidebar";
import { createPrintableCompanyHeader } from "../../../../_utils/companyHeaderUtils";
import { toWords } from "number-to-words";
import { useModulePermissions } from "../../../../_components/PermissionsContext";

const BankBalanceOne = () => {
  const { sale_id } = useParams();
  const [sale, setSale] = useState(null);
  const [customers, setCustomers] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [token, setToken] = useState(null);

  const [isClient, setIsClient] = useState(false);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const tableRef = useRef(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "bank_balance");
  const [userId, setUserId] = useState(null);
  const [initialBalance, setInitialBalance] = useState(0);
  const [bankName, setBankName] = useState("");
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  const [filters, setFilters] = useState({
    reason: "",
    date: "",
  });

  useEffect(() => {
    setIsClient(true);
  }, []);

  const convertToBengaliNumbers = (number) => {
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return number.toString().replace(/\d/g, digit => bengaliDigits[digit]);
  };

  const formatAmount = (amount) => {
    const num = parseFloat(amount || 0);
    const formatted = num.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return isBanglaMode ? convertToBengaliNumbers(formatted) : formatted;
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    try {
      const datePart = String(dateString).split("T")[0].split(" ")[0];
      const [year, month, day] = datePart.split("-");
      if (!year || !month || !day) return datePart;
      const parsed = new Date(Number(year), Number(month) - 1, Number(day));
      if (Number.isNaN(parsed.getTime())) return datePart;
      return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
        day: "numeric", month: "long", year: "numeric",
      }).format(parsed);
    } catch {
      return "-";
    }
  };

  const handleDownloadXLSX = () => {
    try {
      let _bal = initialBalance;
      const exportRows = [
        {
          [isBanglaMode ? "তারিখ" : "Date"]: isBanglaMode ? "ব্যাংকের নাম" : "Bank Name",
          [isBanglaMode ? "ধরণ" : "Type"]: bankName || sale?.account_name || "",
          [isBanglaMode ? "নাম" : "Name"]: "",
          [isBanglaMode ? "লেনদেনের ধরণ" : "Transaction Type"]: "",
          [isBanglaMode ? "ডেবিট" : "Debit"]: "",
          [isBanglaMode ? "ক্রেডিট" : "Credit"]: "",
          [isBanglaMode ? "ব্যালেন্স" : "Balance"]: "",
        },
        {
          [isBanglaMode ? "তারিখ" : "Date"]: "-",
          [isBanglaMode ? "ধরণ" : "Type"]: "-",
          [isBanglaMode ? "নাম" : "Name"]: "-",
          [isBanglaMode ? "লেনদেনের ধরণ" : "Transaction Type"]: isBanglaMode ? "প্রারম্ভিক ব্যালেন্স" : "Opening Balance",
          [isBanglaMode ? "ডেবিট" : "Debit"]: "",
          [isBanglaMode ? "ক্রেডিট" : "Credit"]: "",
          [isBanglaMode ? "ব্যালেন্স" : "Balance"]: initialBalance.toFixed(2),
        },
        ...payments.map((payment) => {
          const amount = Math.abs(parseFloat(payment.payment_amount || 0));
          const isReceive = payment.transaction_type === "receive";
          _bal = isReceive ? _bal + amount : _bal - amount;
          return {
            [isBanglaMode ? "তারিখ" : "Date"]: payment.payment_date?.substring(0, 10) || "",
            [isBanglaMode ? "ধরণ" : "Type"]:
              payment.type === "supplier"
                ? (isBanglaMode ? "সরবরাহকারী" : "Supplier")
                : payment.type === "customer"
                ? (isBanglaMode ? "গ্রাহক" : "Customer")
                : payment.type === "payroll"
                ? (isBanglaMode ? "বেতন" : "Payroll")
              : payment.type === "loan allocation"
              ? (isBanglaMode ? "ঋণ বরাদ্দ" : "Loan Allocation")
              : payment.type === "loan payment"
              ? (isBanglaMode ? "ঋণ পরিশোধ" : "Loan Payment")
              : payment.type === "Loan Interest"
              ? (isBanglaMode ? "ঋণের সুদ" : "Loan Interest")
              : payment.type === "expenditure"
              ? (isBanglaMode ? "ব্যয়" : "Expenditure")
              : payment.type === "withdrawal"
              ? (isBanglaMode ? "প্রত্যাহার" : "Withdrawal")
              : payment.type === "other_income"
              ? (isBanglaMode ? "অন্যান্য আয়" : "Other Income")
              : payment.type === "hatchery_income"
              ? (isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income")
              : payment.type === "hatchery_expenditure"
              ? (isBanglaMode ? "হ্যাচারি ব্যয়" : "Hatchery Expenditure")
              : payment.type === "investment"
              ? (isBanglaMode ? "বিনিয়োগ" : "Investment")
              : payment.type === "investment_matured"
              ? (isBanglaMode ? "বিনিয়োগ পরিণত" : "Investment Matured")
              : (isBanglaMode ? "ব্যাংক" : "Bank"),
          [isBanglaMode ? "নাম" : "Name"]:
            payment.organization_name || payment.supplier_organization_name || payment.customer_organization_name || "N/A",
          [isBanglaMode ? "লেনদেনের ধরণ" : "Transaction Type"]: payment.transaction_type || "",
          [isBanglaMode ? "ডেবিট" : "Debit"]: !isReceive ? amount.toFixed(2) : "",
          [isBanglaMode ? "ক্রেডিট" : "Credit"]: isReceive ? amount.toFixed(2) : "",
          [isBanglaMode ? "ব্যালেন্স" : "Balance"]: _bal.toFixed(2),
        };
        }),
        {
          [isBanglaMode ? "তারিখ" : "Date"]: "",
          [isBanglaMode ? "ধরণ" : "Type"]: "",
          [isBanglaMode ? "নাম" : "Name"]: "",
          [isBanglaMode ? "লেনদেনের ধরণ" : "Transaction Type"]: isBanglaMode ? "মোট" : "Total",
          [isBanglaMode ? "ডেবিট" : "Debit"]: totalDebit.toFixed(2),
          [isBanglaMode ? "ক্রেডিট" : "Credit"]: totalCredit.toFixed(2),
          [isBanglaMode ? "ব্যালেন্স" : "Balance"]: grandTotal,
        },
      ];

      const worksheet = XLSX.utils.json_to_sheet(exportRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, isBanglaMode ? "ব্যাংক স্টেটমেন্ট" : "Bank Statement");

      const now = new Date();
      const filename = `bank-balance-statement-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.xlsx`;
      XLSX.writeFile(workbook, filename);
    } catch (error) {
      console.error("XLSX export error:", error);
    }
  };

  const handleDownloadPDF = async () => {
    if (!isClient || typeof window === "undefined") return;

    try {
      const html2pdf = (await import("html2pdf.js")).default;

      const currentDate = new Date();
      const formattedDate = currentDate.toLocaleDateString();
      const formattedTime = currentDate.toLocaleTimeString();

      const reportTitle = isBanglaMode ? "ব্যাংক ব্যালেন্স স্টেটমেন্ট" : "Bank Balance Statement";

      setFeedbackMessage(isBanglaMode ? "হেডার তৈরি হচ্ছে..." : "Generating header...");
      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const pdfElement = document.createElement("div");
      pdfElement.style.width = "100%";
      pdfElement.style.maxWidth = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";
      pdfElement.style.boxSizing = "border-box";
      pdfElement.style.margin = "0 auto";

      pdfElement.innerHTML = `

        <div style="text-align: center; margin-bottom: 15px;">
          ${companyHeaderHTML}
        </div>

        <div style="margin-bottom: 8px; font-size: 12px;">
          <strong>${isBanglaMode ? "ব্যাংকের নাম:" : "Bank Name:"}</strong> ${bankName || sale?.account_name || "N/A"}
        </div>

        ${(startDate || endDate) ? `
        <div style="margin-bottom: 8px; font-size: 10px; color: #555;">
          ${startDate ? `${isBanglaMode ? "শুরু:" : "From:"} ${startDate}` : ""} ${endDate ? `${isBanglaMode ? "শেষ:" : "To:"} ${endDate}` : ""}
        </div>` : ""}

        <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "তারিখ" : "Date"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "ধরণ" : "Type"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "নাম" : "Name"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "লেনদেনের ধরণ" : "Transaction Type"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "ডেবিট" : "Debit"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "ক্রেডিট" : "Credit"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "ব্যালেন্স" : "Balance"}</th>
            </tr>
          </thead>
          <tbody>
            <tr style="background-color: #fffbeb; font-weight: bold;">
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">-</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">-</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">-</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">${isBanglaMode ? "প্রারম্ভিক ব্যালেন্স" : "Opening Balance"}</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">-</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">-</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; color: #92400e;">${isBanglaMode ? convertToBengaliNumbers(initialBalance.toFixed(2)) : initialBalance.toFixed(2)}</td>
            </tr>
            ${payments.map((payment, idx) => {
              const amount = Math.abs(parseFloat(payment.payment_amount || 0));
              const isReceive = payment.transaction_type === "receive";
              const rowBal = runningBalances[idx];
              return `
            <tr style="${idx % 2 === 0 ? "background-color: #fafafa;" : ""}">
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">${payment.payment_date?.substring(0, 10) || "-"}</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">
                ${payment.type === "supplier"
                  ? (isBanglaMode ? "সরবরাহকারী" : "Supplier")
                  : payment.type === "customer"
                  ? (isBanglaMode ? "গ্রাহক" : "Customer")
                  : payment.type === "payroll"
                  ? (isBanglaMode ? "বেতন" : "Payroll")
                  : payment.type === "loan allocation"
                  ? (isBanglaMode ? "ঋণ বরাদ্দ" : "Loan Allocation")
                  : payment.type === "loan payment"
                  ? (isBanglaMode ? "ঋণ পরিশোধ" : "Loan Payment")
                  : payment.type === "Loan Interest"
                  ? (isBanglaMode ? "ঋণের সুদ" : "Loan Interest")
                  : payment.type === "expenditure"
                  ? (isBanglaMode ? "ব্যয়" : "Expenditure")
                  : payment.type === "withdrawal"
                  ? (isBanglaMode ? "প্রত্যাহার" : "Withdrawal")
                  : payment.type === "other_income"
                  ? (isBanglaMode ? "অন্যান্য আয়" : "Other Income")
                  : payment.type === "hatchery_income"
                  ? (isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income")
                  : payment.type === "hatchery_expenditure"
                  ? (isBanglaMode ? "হ্যাচারি ব্যয়" : "Hatchery Expenditure")
                  : payment.type === "investment"
                  ? (isBanglaMode ? "বিনিয়োগ" : "Investment")
                  : payment.type === "investment_matured"
                  ? (isBanglaMode ? "বিনিয়োগ পরিণত" : "Investment Matured")
                  : (isBanglaMode ? "ব্যাংক" : "Bank")}
              </td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">
                ${payment.organization_name || payment.supplier_organization_name || payment.customer_organization_name || "N/A"}
              </td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">${payment.transaction_type || ""}</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; color: #dc2626;">
                ${!isReceive ? (isBanglaMode ? convertToBengaliNumbers(amount.toFixed(2)) : amount.toFixed(2)) : "-"}
              </td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; color: #16a34a;">
                ${isReceive ? (isBanglaMode ? convertToBengaliNumbers(amount.toFixed(2)) : amount.toFixed(2)) : "-"}
              </td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">
                ${isBanglaMode ? convertToBengaliNumbers(rowBal.toFixed(2)) : rowBal.toFixed(2)}
              </td>
            </tr>`;
            }).join("")}
            ${payments.length === 0 ? `
            <tr>
              <td colspan="7" style="padding: 12px 4px; text-align: center; border: 1px solid #ddd; color: #6b7280;">
                ${isBanglaMode ? "নির্বাচিত মানদণ্ডের জন্য কোনো পেমেন্ট পাওয়া যায়নি।" : "No payments found for the selected criteria."}
              </td>
            </tr>` : ""}
          </tbody>
          <tfoot>
            <tr style="background-color: #d1fae5; font-weight: bold;">
              <td colspan="4" style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? "মোট:" : "Total:"}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center; color: #dc2626;">${isBanglaMode ? convertToBengaliNumbers(totalDebit.toFixed(2)) : totalDebit.toFixed(2)}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center; color: #16a34a;">${isBanglaMode ? convertToBengaliNumbers(totalCredit.toFixed(2)) : totalCredit.toFixed(2)}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">${isBanglaMode ? convertToBengaliNumbers(grandTotal) : grandTotal}</td>
            </tr>
          </tfoot>
        </table>

        <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
          <div></div>
          <div><p style="margin: 0;">${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${formattedDate}</p></div>
        </div>

        <div style="display: flex; justify-content: space-between; margin-top: 40px; font-size: 10px;">
          <div style="width: 30%;">
            <p style="margin: 0;">__________________</p>
            <p style="margin: 4px 0 0 0;">${isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"}</p>
          </div>
          <div style="width: 30%; text-align: center;">
            <p style="margin: 0;">________________</p>
            <p style="margin: 4px 0 0 0;">${isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"}</p>
          </div>
          <div style="width: 30%; text-align: right;">
            <p style="margin: 0;">________________</p>
            <p style="margin: 4px 0 0 0;">${isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}</p>
          </div>
        </div>
      `;

      document.body.appendChild(pdfElement);

      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `bank-balance-statement-${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          letterRendering: true,
          logging: false,
        },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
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

      setFeedbackMessage(isBanglaMode ? "✅ পিডিএফ সফলভাবে তৈরি হয়েছে!" : "✅ PDF generated successfully!");
      setTimeout(() => setFeedbackMessage(""), 2000);
    } catch (error) {
      console.error("❌ Error generating PDF:", error);
      setFeedbackMessage(isBanglaMode ? "❌ পিডিএফ তৈরিতে ব্যর্থ হয়েছে।" : "❌ Failed to generate PDF. Please try again.");
    }
  };

  // Fixed print function
  const handlePrint = async () => {
    // Fetch company data for print
    let companyData = {
      company_name: "Company Name",
      address: "Company Address",
      logo: "https://via.placeholder.com/150"
    };

    try {
      const companyId = localStorage.getItem("company_id") || localStorage.getItem("user_id");
      if (companyId && token) {
        const response = await axios.get(
          "/api/auth/administration/company_profile",
          {
            params: { company_id: companyId },
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.data && response.data.success) {
          const { company_info, phones } = response.data.data;
          companyData = {
            company_name: company_info.company_name || "Company Name",
            address: company_info.address || "Company Address",
            logo: company_info.logo || "https://via.placeholder.com/150",
            phone: phones && phones.length > 0 ? phones.map(p => p.phone_number).join(", ") : ""
          };
        }
      }
    } catch (error) {
      console.error("Error fetching company data for print:", error);
    }

    // Create a temporary container for printing
    const printContainer = document.createElement('div');
    printContainer.style.padding = '20px';
    
    // Create and append the date header
    const dateHeader = document.createElement('div');
    dateHeader.className = 'flex justify-between items-center mb-6';
    dateHeader.innerHTML = `
      <p class="text-sm">${getCurrentDateTime()}</p>
    `;
    printContainer.appendChild(dateHeader);
    
    // Create and append the company header
    const companyHeader = document.createElement('div');
    companyHeader.className = 'text-center mb-6';
    companyHeader.innerHTML = `
      <img src="${companyData.logo}" alt="company logo" class="w-24 mx-auto" />
      <h1 class="text-3xl font-bold">${companyData.company_name}</h1>
      <p class="text-gray-600">${companyData.address}${companyData.phone ? ` || মোবাইল নং ${companyData.phone}` : ''}</p>
      <p class="my-2">.......................................................................................................</p>
    `;
    printContainer.appendChild(companyHeader);

    // Bank name - left aligned
    const bankNameDiv = document.createElement('div');
    bankNameDiv.style.marginBottom = '8px';
    bankNameDiv.innerHTML = `<strong>${isBanglaMode ? 'ব্যাংকের নাম:' : 'Bank Name:'}</strong> ${bankName || sale?.account_name || ''}`;
    printContainer.appendChild(bankNameDiv);
    
    // Create and append the filter info if dates are selected
    if (startDate || endDate) {
      const filterInfo = document.createElement('div');
      filterInfo.className = 'mb-4 p-2 bg-gray-50 rounded';
      filterInfo.innerHTML = `
        <p class="text-sm font-medium">
          Filter Applied:
          ${startDate ? ` From: ${startDate}` : ''}
          ${endDate ? ` To: ${endDate}` : ''}
          ${!startDate && !endDate ? ' No date filter applied' : ''}
        </p>
      `;
      printContainer.appendChild(filterInfo);
    }
    
    // Clone the table
    const tableClone = tableRef.current.cloneNode(true);
    printContainer.appendChild(tableClone);
    
    // Create and append the signature section
    const signatureSection = document.createElement('div');
    signatureSection.className = 'flex justify-between mt-8 text-sm';
    signatureSection.innerHTML = `
      <div class="w-1/3">
        <p>__________________</p>
        <p>Preparer Signature</p>
      </div>
      <div class="w-1/3 text-center">
        <p>________________</p>
        <p>Manager Signature</p>
      </div>
      <div class="w-1/3 text-right">
        <p>________________</p>
        <p>Owner Signature</p>
      </div>
    `;
    printContainer.appendChild(signatureSection);

    // Create a new window for printing
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Bank Balance Statement</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @media print {
              body { margin: 0; padding: 20px; }
              .no-print { display: none !important; }
              @page { margin: 0.5in; }
            }
          </style>
        </head>
        <body>
          ${printContainer.innerHTML}
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() {
                window.close();
              }, 100);
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const convertToWords = (num) => {
    if (num === 0) return "zero";
    return toWords(num);
  };

  useEffect(() => {
    if (typeof window !== "undefined" && isClient) {
      const savedBarMode = localStorage.getItem("isBarMode") === "true";
      const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
      const savedUserId = localStorage.getItem("user_id");
      setIsBarMode(savedBarMode);
      setIsBanglaMode(savedBanglaMode);
      setUserId(savedUserId);
    }
  }, [isClient]);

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

    if (isClient) {
      fetchToken();
    }
  }, [isClient]);

  const fetchSuppliers = async (token, page) => {
    console.log("Fetching suppliers with token:", token, "page:", page);
  };

  useEffect(() => {
    if (token && isClient) {
      fetchSaleDetails();
      fetchInitialBalance();
      fetchSuppliers(token, currentPage);
    }
  }, [token, currentPage, startDate, endDate, isClient]);

  const fetchInitialBalance = async () => {
    if (!sale_id || !token) return;
    try {
      const res = await axios.get(`/api/auth/account/bank_balance?id=${sale_id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const bankData = res.data?.data?.[0];
      if (bankData) {
        setInitialBalance(parseFloat(bankData.initial_balance || 0));
        setBankName(bankData.account_name || "");
      }
    } catch (err) {
      console.error("Error fetching initial balance:", err);
    }
  };

  const fetchSaleDetails = async () => {
    if (!sale_id || !token) return;

    setLoading(true);
    setError(null);
    try {
      const apiUrl = `/api/auth/account/bank_balance/get_payment?id=${sale_id}&startDate=${startDate}&endDate=${endDate}`;

      const res = await axios.get(apiUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const paymentData = res.data?.payments?.[0] || [];

      if (!paymentData) {
        setError("No payment data found.");
        setLoading(false);
        return;
      }

      setSale(paymentData);
      setCustomers({
        customer_id: paymentData.customer_id || "N/A",
        phone: paymentData.phone || "N/A",
        address: paymentData.address || "N/A",
        area_id: paymentData.area_id || "N/A",
      });
      setPayments(res.data?.payments || []);
      setInitialBalance(parseFloat(res.data?.initial_balance || 0));
      setLoading(false);
    } catch (err) {
      setError("Failed to fetch data.");
      console.error("Fetch error:", err);
      setLoading(false);
    }
  };

  // Running balance (bank statement style)
  let _runningBalance = initialBalance;
  const runningBalances = payments.map((payment) => {
    const amount = Math.abs(parseFloat(payment.payment_amount || 0));
    if (payment.transaction_type === "receive") {
      _runningBalance += amount;
    } else {
      _runningBalance -= amount;
    }
    return _runningBalance;
  });
  const finalBalance = runningBalances.length > 0 ? runningBalances[runningBalances.length - 1] : initialBalance;
  const totalDebit = payments.reduce((sum, p) => p.transaction_type !== "receive" ? sum + Math.abs(parseFloat(p.payment_amount || 0)) : sum, 0);
  const totalCredit = payments.reduce((sum, p) => p.transaction_type === "receive" ? sum + Math.abs(parseFloat(p.payment_amount || 0)) : sum, 0);
  const grandTotal = finalBalance;
  const totalAmountInWords = convertToWords(Math.round(Math.abs(finalBalance)));

  // Pagination
  const ITEMS_PER_PAGE = 20;
  const totalPages = Math.max(1, Math.ceil(payments.length / ITEMS_PER_PAGE));
  const pageStartIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedPayments = payments.slice(pageStartIndex, pageStartIndex + ITEMS_PER_PAGE);
  const pageOpeningBalance = pageStartIndex === 0 ? initialBalance : (runningBalances[pageStartIndex - 1] ?? initialBalance);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setCurrentPage(1);
    if (name === "startDate") {
      setStartDate(value);
    } else if (name === "endDate") {
      setEndDate(value);
    } else {
      setFilters({
        ...filters,
        [name]: value,
      });
    }
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    if (typeof window !== "undefined" && isClient) {
      localStorage.setItem("isBarMode", newBarMode);
    }
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    if (typeof window !== "undefined" && isClient) {
      localStorage.setItem("isBanglaMode", newLanguageMode);
    }
  };

  const getCurrentDateTime = () => {
    if (!isClient) return "";
    const now = new Date();
    return `${now.toLocaleDateString()}, ${now.toLocaleTimeString()}`;
  };

  if (!isClient) {
    return (
      <div className="absolute top-[72px] left-[200px] right-0 bg-gray-100 text-gray-800 flex items-center justify-center">
        <p className="text-center text-gray-500">Loading...</p>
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
        <h1 className="text-2xl font-bold mb-6 mt-4">
          {isBanglaMode
            ? "ব্যাংক ব্যালেন্স স্টেটমেন্ট"
            : "Bank Balance Statement"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        {error && (
          <div className="mb-4 p-2 bg-red-100 text-red-800 rounded">
            {error}
          </div>
        )}

        <div className="flex justify-between items-center mb-6 w-11/12 max-w-7xl">
          <div className="flex flex-wrap gap-2 w-full">
            <input
              type="date"
              name="startDate"
              placeholder={isBanglaMode ? "শুরুর তারিখ" : "Start Date"}
              value={startDate}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow"
            />
            <input
              type="date"
              name="endDate"
              placeholder={isBanglaMode ? "শেষের তারিখ" : "End Date"}
              value={endDate}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow"
            />
          </div>
          <div className="flex space-x-2 ml-4">
            <button
              onClick={handleDownloadPDF}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 whitespace-nowrap"
            >
              PDF
            </button>
            <button
              onClick={handleDownloadXLSX}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 whitespace-nowrap"
            >
              XLSX
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto" ref={tableRef}>
            <div className="mb-3">
              <span className="font-semibold">{isBanglaMode ? "ব্যাংকের নাম:" : "Bank Name:"}</span>{" "}
              <span>{bankName || sale?.account_name || "N/A"}</span>
            </div>
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden mb-8">
              <thead className="bg-gray-200 text-center">
                <tr>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "তারিখ" : "Date"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ধরণ" : "Type"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "নাম" : "Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "লেনদেনের ধরণ" : "Transaction Type"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ডেবিট" : "Debit"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ক্রেডিট" : "Credit"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ব্যালেন্স" : "Balance"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Opening Balance - always first row */}
                <tr className="bg-yellow-50 font-semibold border-t">
                  <td className="py-2 px-4 text-center">-</td>
                  <td className="py-2 px-4 text-center">-</td>
                  <td className="py-2 px-4 text-center">-</td>
                  <td className="py-2 px-4 text-center">
                    {isBanglaMode
                      ? (currentPage === 1 ? "প্রারম্ভিক ব্যালেন্স" : `পৃষ্ঠা ${convertToBengaliNumbers(currentPage)} - প্রারম্ভিক`)
                      : (currentPage === 1 ? "Opening Balance" : `Page ${currentPage} - Opening`)}
                  </td>
                  <td className="py-2 px-4 text-center">-</td>
                  <td className="py-2 px-4 text-center">-</td>
                  <td className="py-2 px-4 text-center text-yellow-800">
                    {formatAmount(pageOpeningBalance)}
                  </td>
                </tr>

                {paginatedPayments.map((payment, localIdx) => {
                  const idx = pageStartIndex + localIdx;
                  const amount = Math.abs(parseFloat(payment.payment_amount || 0));
                  const isReceive = payment.transaction_type === "receive";
                  const rowBalance = runningBalances[idx];
                  return (
                    <tr key={idx} className={`border-t ${idx % 2 === 0 ? "hover:bg-gray-100" : "bg-gray-50"}`}>
                      <td className="py-2 px-4 text-center">
                        {formatDate(payment.payment_date)}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {payment.type === "supplier"
                          ? (isBanglaMode ? "সরবরাহকারী" : "Supplier")
                          : payment.type === "customer"
                          ? (isBanglaMode ? "গ্রাহক" : "Customer")
                          : payment.type === "payroll"
                          ? (isBanglaMode ? "বেতন" : "Payroll")
                          : payment.type === "loan allocation"
                          ? (isBanglaMode ? "ঋণ বরাদ্দ" : "Loan Allocation")
                          : payment.type === "loan payment"
                          ? (isBanglaMode ? "ঋণ পরিশোধ" : "Loan Payment")
                          : payment.type === "Loan Interest"
                          ? (isBanglaMode ? "ঋণের সুদ" : "Loan Interest")
                          : payment.type === "expenditure"
                          ? (isBanglaMode ? "ব্যয়" : "Expenditure")
                          : payment.type === "withdrawal"
                          ? (isBanglaMode ? "প্রত্যাহার" : "Withdrawal")
                          : payment.type === "other_income"
                          ? (isBanglaMode ? "অন্যান্য আয়" : "Other Income")
                          : payment.type === "hatchery_income"
                          ? (isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income")
                          : payment.type === "hatchery_expenditure"
                          ? (isBanglaMode ? "হ্যাচারি ব্যয়" : "Hatchery Expenditure")
                          : payment.type === "investment"
                          ? (isBanglaMode ? "বিনিয়োগ" : "Investment")
                          : payment.type === "investment_matured"
                          ? (isBanglaMode ? "বিনিয়োগ পরিণত" : "Investment Matured")
                          : (isBanglaMode ? "ব্যাংক" : "Bank")}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {payment.organization_name || payment.supplier_organization_name || payment.customer_organization_name || "N/A"}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {payment.transaction_type}
                      </td>
                      <td className="py-2 px-4 text-center text-red-600">
                        {!isReceive ? formatAmount(amount) : "-"}
                      </td>
                      <td className="py-2 px-4 text-center text-green-600">
                        {isReceive ? formatAmount(amount) : "-"}
                      </td>
                      <td className="py-2 px-4 text-center">
                        {formatAmount(rowBalance)}
                      </td>
                    </tr>
                  );
                })}

                {payments.length === 0 && (
                  <tr>
                    <td colSpan="7" className="py-4 px-4 text-center text-gray-500">
                      {isBanglaMode
                        ? "নির্বাচিত মানদণ্ডের জন্য কোনো পেমেন্ট পাওয়া যায়নি।"
                        : "No payments found for the selected criteria."}
                    </td>
                  </tr>
                )}

                {/* Page closing balance row */}
                {paginatedPayments.length > 0 && currentPage < totalPages && (
                  <tr className="bg-blue-50 font-semibold border-t">
                    <td colSpan="4" className="py-2 px-4 text-right text-blue-700">
                      {isBanglaMode ? "এই পৃষ্ঠার সমাপনী ব্যালেন্স:" : "Closing Balance (this page):"}
                    </td>
                    <td className="py-2 px-4 text-center">-</td>
                    <td className="py-2 px-4 text-center">-</td>
                    <td className="py-2 px-4 text-center text-blue-700">
                      {formatAmount(runningBalances[pageStartIndex + paginatedPayments.length - 1] ?? pageOpeningBalance)}
                    </td>
                  </tr>
                )}

                <tr className="bg-green-100 font-semibold border-t">
                  <td colSpan="4" className="py-2 px-4 text-right">
                    <strong>{isBanglaMode ? "মোট:" : "Total:"}</strong>
                  </td>
                  <td className="py-2 px-4 text-center text-red-700">
                    <strong>{formatAmount(totalDebit)}</strong>
                  </td>
                  <td className="py-2 px-4 text-center text-green-700">
                    <strong>{formatAmount(totalCredit)}</strong>
                  </td>
                  <td className="py-2 px-4 text-center">
                    <strong>{formatAmount(grandTotal)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Pagination controls */}
            {totalPages > 1 && (
              <div className="mt-4 mb-8 flex justify-between items-center">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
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
                          onClick={() => setCurrentPage(item)}
                          className={`px-3 py-1 rounded font-medium ${
                            currentPage === item
                              ? "bg-blue-600 text-white"
                              : "bg-gray-200 hover:bg-gray-300 text-gray-700"
                          }`}
                        >
                          {isBanglaMode ? convertToBengaliNumbers(item) : item}
                        </button>
                      )
                    )}
                </div>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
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
      {showPdfPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-xl font-bold">
                {isBanglaMode ? "পিডিএফ প্রিভিউ" : "PDF Preview"}
              </h2>
              <button
                onClick={() => setShowPdfPreview(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl font-bold leading-none"
              >
                &times;
              </button>
            </div>
            <div className="overflow-auto p-6 flex-1">
              <div className="text-center mb-2">
                <h2 className="text-xl font-bold">
                  {isBanglaMode ? "ব্যাংক ব্যালেন্স স্টেটমেন্ট" : "Bank Balance Statement"}
                </h2>
                {(startDate || endDate) && (
                  <p className="text-sm text-gray-500">
                    {startDate && `From: ${startDate}`} {endDate && `To: ${endDate}`}
                  </p>
                )}
              </div>
              <div className="mb-3">
                <span className="font-semibold">{isBanglaMode ? "ব্যাংকের নাম:" : "Bank Name:"}</span>{" "}
                <span>{bankName || sale?.account_name || ""}</span>
              </div>
              <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
                <thead className="bg-gray-200 text-center">
                  <tr>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "তারিখ" : "Date"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "ধরণ" : "Type"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "নাম" : "Name"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "লেনদেনের ধরণ" : "Transaction Type"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "ডেবিট" : "Debit"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "ক্রেডিট" : "Credit"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "ব্যালেন্স" : "Balance"}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-yellow-50 font-semibold border-t">
                    <td className="py-2 px-4 text-center">-</td>
                    <td className="py-2 px-4 text-center">-</td>
                    <td className="py-2 px-4 text-center">-</td>
                    <td className="py-2 px-4 text-center">{isBanglaMode ? "প্রারম্ভিক ব্যালেন্স" : "Opening Balance"}</td>
                    <td className="py-2 px-4 text-center">-</td>
                    <td className="py-2 px-4 text-center">-</td>
                    <td className="py-2 px-4 text-center text-yellow-800">{formatAmount(initialBalance)}</td>
                  </tr>
                  {payments.map((payment, idx) => {
                    const amount = Math.abs(parseFloat(payment.payment_amount || 0));
                    const isReceive = payment.transaction_type === "receive";
                    const rowBal = runningBalances[idx];
                    return (
                      <tr key={idx} className={idx % 2 === 0 ? "" : "bg-gray-50"}>
                        <td className="py-2 px-4 text-center">{formatDate(payment.payment_date)}</td>
                        <td className="py-2 px-4 text-center">
                          {payment.type === "supplier"
                            ? (isBanglaMode ? "সরবরাহকারী" : "Supplier")
                            : payment.type === "customer"
                            ? (isBanglaMode ? "গ্রাহক" : "Customer")
                            : payment.type === "payroll"
                            ? (isBanglaMode ? "বেতন" : "Payroll")
                            : payment.type === "loan allocation"
                            ? (isBanglaMode ? "ঋণ বরাদ্দ" : "Loan Allocation")
                            : payment.type === "loan payment"
                            ? (isBanglaMode ? "ঋণ পরিশোধ" : "Loan Payment")
                            : payment.type === "Loan Interest"
                            ? (isBanglaMode ? "ঋণের সুদ" : "Loan Interest")
                            : payment.type === "expenditure"
                            ? (isBanglaMode ? "ব্যয়" : "Expenditure")
                            : payment.type === "withdrawal"
                            ? (isBanglaMode ? "প্রত্যাহার" : "Withdrawal")
                            : payment.type === "other_income"
                            ? (isBanglaMode ? "অন্যান্য আয়" : "Other Income")
                            : payment.type === "hatchery_income"
                            ? (isBanglaMode ? "হ্যাচারি আয়" : "Hatchery Income")
                            : payment.type === "hatchery_expenditure"
                            ? (isBanglaMode ? "হ্যাচারি ব্যয়" : "Hatchery Expenditure")
                            : payment.type === "investment"
                            ? (isBanglaMode ? "বিনিয়োগ" : "Investment")
                            : payment.type === "investment_matured"
                            ? (isBanglaMode ? "বিনিয়োগ পরিণত" : "Investment Matured")
                            : (isBanglaMode ? "ব্যাংক" : "Bank")}
                        </td>
                        <td className="py-2 px-4 text-center">
                          {payment.organization_name || payment.supplier_organization_name || payment.customer_organization_name || "N/A"}
                        </td>
                        <td className="py-2 px-4 text-center">{payment.transaction_type}</td>
                        <td className="py-2 px-4 text-center text-red-600">
                          {!isReceive ? formatAmount(amount) : "-"}
                        </td>
                        <td className="py-2 px-4 text-center text-green-600">
                          {isReceive ? formatAmount(amount) : "-"}
                        </td>
                        <td className="py-2 px-4 text-center">
                          {formatAmount(rowBal)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-green-100 font-semibold border-t">
                    <td colSpan="4" className="py-2 px-4 text-right">
                      <strong>{isBanglaMode ? "মোট:" : "Total:"}</strong>
                    </td>
                    <td className="py-2 px-4 text-center text-red-700">
                      <strong>{formatAmount(totalDebit)}</strong>
                    </td>
                    <td className="py-2 px-4 text-center text-green-700">
                      <strong>{formatAmount(totalCredit)}</strong>
                    </td>
                    <td className="py-2 px-4 text-center">
                      <strong>{formatAmount(grandTotal)}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-3 p-4 border-t">
              <button
                onClick={() => setShowPdfPreview(false)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-100"
              >
                {isBanglaMode ? "বন্ধ করুন" : "Close"}
              </button>
              <button
                onClick={() => { setShowPdfPreview(false); handleDownloadPDF(); }}
                className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              >
                {isBanglaMode ? "পিডিএফ ডাউনলোড" : "Download PDF"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const dynamic = "force-dynamic";

export default BankBalanceOne;