"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const TABLE_LABELS = {
  sale: "Sale",
  expenditure: "Expenditure",
  payment: "Payment",
  bank_transfer: "Bank Transfer",
  withdrawal: "Withdrawal",
  hatchery_income: "Hatchery Income",
  hatchery_expenditure: "Hatchery Expenditure",
  other_income: "Other Income",
};

const ApprovalRecord = () => {
  const [tableRows, setTableRows] = useState([]);
  const [filteredRows, setFilteredRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("administration_approval_record_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("administration_approval_record_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [savingLoading, setSavingLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canEdit, loaded } = useModulePermissions("administration", "approval_record");
  const [userId, setUserId] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [approvalStatus, setApprovalStatus] = useState("pending");
  const [showChangedOnly, setShowChangedOnly] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("administration_approval_record_page", currentPage);
    }
  }, [currentPage]);

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
  }, []);

  useEffect(() => {
    if (statusFilter === "all") {
      setFilteredRows(tableRows);
    } else {
      setFilteredRows(tableRows.filter((r) => r.approval_status === statusFilter));
    }
  }, [tableRows, statusFilter]);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data?.token) setToken(response.data.token);
      } catch {
        setFeedbackMessage("Failed to retrieve authentication token");
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (token && currentPage) fetchRecords(token, currentPage);
  }, [token, currentPage]);

  const fetchRecords = async (token, page) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/administration/approval_record", {
        params: { page },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.data)) {
        setTableRows(response.data.data);
        setTotalPages(Math.ceil((response.data.total || 0) / 10) || 1);
      }
    } catch {
      setFeedbackMessage("Failed to fetch approval records");
    } finally {
      setLoading(false);
    }
  };

  const handleAudit = (record) => {
    setSelectedRecord(record);
    setApprovalStatus(record.approval_status || "pending");
    setShowChangedOnly(true);
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!token || !selectedRecord) return;
    setSavingLoading(true);
    try {
      const response = await axios.post(
        "/api/auth/administration/approval_record",
        { ...selectedRecord, approval_status: approvalStatus, updated_by: userId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.status === 200 && response.data.success) {
        await fetchRecords(token, currentPage);
        setFeedbackMessage("Approval status updated successfully!");
        setIsModalOpen(false);
      }
    } catch (error) {
      setFeedbackMessage(`Failed: ${error.response?.data?.message || "Unknown error"}`);
    } finally {
      setSavingLoading(false);
    }
  };

  const handleBarModeChange = (v) => { setIsBarMode(v); localStorage.setItem("isBarMode", v); };
  const handleLanguageChange = (v) => { setIsBanglaMode(v); localStorage.setItem("isBanglaMode", v); };

  const FIELD_LABELS = {
    // Common
    created_at: { en: "Date", bn: "তারিখ" },
    updated_at: { en: "Updated At", bn: "আপডেট তারিখ" },
    remarks: { en: "Remarks", bn: "মন্তব্য" },
    description: { en: "Description", bn: "বর্ণনা" },
    amount: { en: "Amount", bn: "পরিমাণ" },
    created_by_name: { en: "Created By", bn: "তৈরি করেছেন" },
    // Sale
    sale_date: { en: "Sale Date", bn: "বিক্রয় তারিখ" },
    sale_type: { en: "Sale Type", bn: "বিক্রয় ধরণ" },
    chalan_no: { en: "Chalan No", bn: "চালান নং" },
    chalan: { en: "Chalan No", bn: "চালান নং" },
    invoice_number: { en: "Invoice No", bn: "ইনভয়েস নং" },
    yearly_serial_no: { en: "Yearly Serial No", bn: "বার্ষিক সিরিয়াল নং" },
    party_no: { en: "Party No", bn: "পার্টি নং" },
    serial_no: { en: "Serial No", bn: "সিরিয়াল নং" },
    customer_name: { en: "Customer", bn: "গ্রাহক" },
    customer: { en: "Customer", bn: "গ্রাহক" },
    truck_name: { en: "Truck", bn: "ট্রাক" },
    truck_number: { en: "Truck No", bn: "ট্রাক নং" },
    transport_cost: { en: "Transport Cost", bn: "পরিবহন খরচ" },
    other_cost: { en: "Other Cost", bn: "অন্যান্য খরচ" },
    sales_by: { en: "Sales By", bn: "বিক্রয়কারী" },
    sale_from: { en: "Sale From", bn: "বিক্রয় উৎস" },
    total_quantity: { en: "Total Quantity", bn: "মোট পণ্য" },
    total_sale_amount: { en: "Total Sale Amount", bn: "মোট বিক্রয় পরিমাণ" },
    overall_discount: { en: "Discount", bn: "ডিসকাউন্ট" },
    discount: { en: "Discount", bn: "ডিসকাউন্ট" },
    total_amount: { en: "Total Amount", bn: "মোট পরিমাণ" },
    additional_cost: { en: "Additional Cost", bn: "অতিরিক্ত খরচ" },
    // Payment
    payment_date: { en: "Payment Date", bn: "পেমেন্ট তারিখ" },
    payment_amount: { en: "Payment Amount", bn: "পেমেন্ট পরিমাণ" },
    payment_type: { en: "Payment Type", bn: "পেমেন্ট টাইপ" },
    transaction_type: { en: "Transaction Type", bn: "ট্রানজেকশন টাইপ" },
    transaction_id: { en: "Transaction ID", bn: "ট্রানজেকশন আইডি" },
    organization_name: { en: "Name", bn: "নাম" },
    bank_name: { en: "Bank", bn: "ব্যাংক" },
    // Bank Transfer
    from_bank_name: { en: "From Bank", bn: "ফ্রম ব্যাংক" },
    to_bank_name: { en: "To Bank", bn: "টু ব্যাংক" },
    transfer_date: { en: "Transfer Date", bn: "ট্রান্সফার তারিখ" },
    // Withdrawal
    withdrawal_date: { en: "Withdrawal Date", bn: "উত্তোলন তারিখ" },
    account_name: { en: "Account Name", bn: "অ্যাকাউন্টের নাম" },
    // Expenditure
    expenditure_date: { en: "Expenditure Date", bn: "ব্যয় তারিখ" },
    cost_type: { en: "Cost Type", bn: "ব্যয় ধরন" },
    type: { en: "Type", bn: "ধরন" },
    other_type: { en: "Other Type", bn: "অন্যান্য ধরন" },
    total_item_cost: { en: "Item Cost", bn: "আইটেম খরচ" },
    seller_name: { en: "Seller Name", bn: "বিক্রেতার নাম" },
    // Other Income / Hatchery
    income_date: { en: "Income Date", bn: "আয়ের তারিখ" },
    income_amount: { en: "Income Amount", bn: "আয়ের পরিমাণ" },
    source: { en: "Source", bn: "উৎস" },
    income_type: { en: "Income Type", bn: "আয়ের ধরন" },
    consumer_name: { en: "Consumer Name", bn: "ভোক্তার নাম" },
    income_source: { en: "Income Source", bn: "আয়ের উৎস" },
    payment_method: { en: "Payment Method", bn: "পেমেন্ট পদ্ধতি" },
    // Sale product items
    product_name: { en: "Product Name", bn: "পণ্যের নাম" },
    product_package: { en: "Product", bn: "পণ্য" },
    quantity: { en: "Quantity", bn: "পরিমাণ" },
    unit_price: { en: "Unit Price", bn: "ইউনিট মূল্য" },
    product_unit_price: { en: "Unit Price", bn: "ইউনিট মূল্য" },
    product_total_price: { en: "Total Price", bn: "মোট মূল্য" },
    total_price: { en: "Total Price", bn: "মোট মূল্য" },
    item_name: { en: "Item Name", bn: "আইটেমের নাম" },
    bag_size: { en: "Bag Size (KG)", bn: "বস্তার ওজন (কেজি)" },
    expense_type: { en: "Item Type", bn: "আইটেম ধরন" },
    // Hatchery expenditure
    expense_date: { en: "Expenditure Date", bn: "ব্যয় তারিখ" },
    expense_type: { en: "Expense Type", bn: "ব্যয়ের ধরন" },
    supplier_name: { en: "Supplier Name", bn: "সরবরাহকারীর নাম" },
    supplier_address: { en: "Supplier Address", bn: "সরবরাহকারীর ঠিকানা" },
    supplier_organization: { en: "Supplier Name", bn: "সরবরাহকারীর নাম" },
    supplier_organization_name: { en: "Supplier Name", bn: "সরবরাহকারীর নাম" },
    // Hatchery income
    owner_name: { en: "Owner Name", bn: "মালিকের নাম" },
    customer_organization_name: { en: "Organization", bn: "প্রতিষ্ঠান" },
    total_receivable_amount: { en: "Total Receivable", bn: "মোট প্রাপ্য" },
  };

  const TABLE_FIELD_OVERRIDES = {
    hatchery_income: {
      customer_organization_name: { en: "Buyer Name", bn: "ক্রেতার নাম" },
    },
  };

  const getFieldLabel = (key) => {
    const tableOverride = TABLE_FIELD_OVERRIDES[selectedRecord?.table_name];
    if (tableOverride && tableOverride[key]) {
      return isBanglaMode ? tableOverride[key].bn : tableOverride[key].en;
    }
    const label = FIELD_LABELS[key];
    if (!label) return key;
    return isBanglaMode ? label.bn : label.en;
  };

  const safeParseJSON = (data) => {
    if (!data) return {};
    if (typeof data === "object") return data;
    try { return JSON.parse(data); } catch { return {}; }
  };

  const EXCLUDED_KEYS = new Set(["is_deleted", "flag", "created_by"]);
  const shouldExcludeKey = (key) => key.toLowerCase().includes("id") || EXCLUDED_KEYS.has(key);
  const filterIdFields = (obj) => {
    if (!obj || typeof obj !== "object") return obj;
    return Object.fromEntries(Object.entries(obj).filter(([k]) => !shouldExcludeKey(k)));
  };

  const pendingCount = tableRows.filter((r) => r.approval_status === "pending").length;
  const approvedCount = tableRows.filter((r) => r.approval_status === "approved").length;
  const rejectedCount = tableRows.filter((r) => r.approval_status === "rejected").length;

  const getTableLabel = (name) => TABLE_LABELS[name] || name;

  const getViewLink = (record) => {
    if (!record) return null;
    const data = safeParseJSON(record.previous_data);
    switch (record.table_name) {
      case "bank_transfer": {
        const params = new URLSearchParams({
          date: data.created_at || "",
          source_bank: data.from_bank_name || "",
          destination_bank: data.to_bank_name || "",
          amount: data.amount || "",
          remarks: data.remarks || "",
        });
        return `/module/account/bank_transfer/view?${params.toString()}`;
      }
      case "withdrawal": {
        const params = new URLSearchParams({
          date: data.withdrawal_date || data.created_at || "",
          name: data.account_name || "",
          amount: data.amount || "",
          reason: data.description || data.remarks || "",
          comment: data.comment || data.comments || "",
          payment_type: data.payment_type || "",
        });
        return `/module/account/withdraw/view?${params.toString()}`;
      }
      case "hatchery_income": {
        const items = (() => {
          const raw = data.hatchery_income_items;
          if (!raw) return [];
          if (Array.isArray(raw)) return raw;
          try { return JSON.parse(raw); } catch { return []; }
        })();
        const firstItem = items[0] || {};
        const params = new URLSearchParams({
          type: "income",
          date: data.income_date || data.created_at || "",
          buyer_seller: data.customer_organization_name || data.consumer_name || data.owner_name || "",
          product_name: firstItem.product_name || firstItem.item_name || "",
          quantity: firstItem.quantity || "",
          unit_price: firstItem.unit_price || firstItem.product_unit_price || "",
          total_price: data.total_receivable_amount || data.total_amount || firstItem.total_price || "",
        });
        return `/module/report/hatchery_report/view?${params.toString()}`;
      }
      case "hatchery_expenditure": {
        const params = new URLSearchParams({
          type: "expenditure",
          date: data.expense_date || data.created_at || "",
          buyer_seller: data.supplier_organization_name || data.supplier_name || "",
          product_name: "",
          quantity: "",
          unit_price: "",
          total_price: data.amount || data.total_amount || "",
        });
        return `/module/report/hatchery_report/view?${params.toString()}`;
      }
      case "sale": {
        const saleId = data.sale_id || data.id;
        if (!saleId) return null;
        return `/module/sale/view/${saleId}`;
      }
      case "payment": {
        const paymentId = data.id;
        if (!paymentId) return null;
        return `/module/report/payment_report/view/${paymentId}`;
      }
      case "expenditure": {
        const expId = data.expenditure_id || data.id;
        if (!expId) return null;
        return `/module/report/expendeture_report/view/${expId}`;
      }
      case "other_income": {
        const params = new URLSearchParams({
          date: data.income_date || data.created_at || "",
          consumer_name: data.consumer_name || "",
          income_source: data.income_source || "",
          payment_method: data.payment_method || "",
          remarks: data.remarks || "",
          amount: data.amount || "",
        });
        return `/module/report/other_income_report/view?${params.toString()}`;
      }
      default:
        return null;
    }
  };

  const renderComparison = () => {
    if (!selectedRecord) return null;
    const previousData = filterIdFields(safeParseJSON(selectedRecord.previous_data));
    const presentData = filterIdFields(safeParseJSON(selectedRecord.present_data));
    const isDeleteRequest = selectedRecord.req_type === "delete";

    const ARRAY_KEYS = ["sale_products_all", "expenditure_items", "hatchery_income_items"];
    const allKeys = [
      ...new Set([...Object.keys(previousData), ...Object.keys(presentData)]),
    ]
      .filter((k) => !shouldExcludeKey(k) && !ARRAY_KEYS.includes(k))
      .sort();

const DATE_KEYS = new Set([
    "expense_date", "expenditure_date", "sale_date", "return_date",
    "payment_date", "income_date", "transfer_date", "withdrawal_date",
    "created_at", "updated_at",
  ]);

  const formatDateDisplay = (raw) => {
    const str = String(raw).split("T")[0];
    const parts = str.split("-");
    if (parts.length !== 3) return raw;
    const months = ["January","February","March","April","May","June",
      "July","August","September","October","November","December"];
    const day = parseInt(parts[2], 10);
    const month = months[parseInt(parts[1], 10) - 1];
    const year = parts[0];
    if (!month || isNaN(day)) return raw;
    return `${day} ${month} ${year}`;
  };

  const formatValue = (value, key = null) => {
    if (value === undefined || value === null) return "—";
    if (typeof value === "object") return JSON.stringify(value);
    if (key && DATE_KEYS.has(key)) return formatDateDisplay(value);
      return String(value);
    };

    const isValueDifferent = (key) =>
      JSON.stringify(previousData[key]) !== JSON.stringify(presentData[key]);

    const displayKeys = showChangedOnly && !isDeleteRequest
      ? allKeys.filter(isValueDifferent)
      : allKeys;

    const changedCount = allKeys.filter(isValueDifferent).length;

    return (
      <div>
        {isDeleteRequest ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <p className="text-red-700 font-semibold mb-3 flex items-center gap-2 text-sm">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              {isBanglaMode ? "মুছে ফেলার অনুরোধ — নিচের রেকর্ডটি মুছে যাবে:" : "Delete Request — the following record will be removed:"}
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {allKeys.map((key) => (
                <div key={key} className="flex gap-2 text-sm">
                  <span className="text-gray-500 font-medium min-w-0 truncate">{getFieldLabel(key)}:</span>
                  <span className="text-gray-800 font-mono">{formatValue(previousData[key], key)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-500">
                {changedCount} {isBanglaMode ? "টি পরিবর্তন" : "field(s) changed"}
              </span>
              <button
                onClick={() => setShowChangedOnly(!showChangedOnly)}
                className={`text-xs px-3 py-1 rounded-full border transition ${
                  showChangedOnly
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                }`}
              >
                {showChangedOnly
                  ? (isBanglaMode ? "শুধু পরিবর্তন দেখাচ্ছে" : "Showing Changed Only")
                  : (isBanglaMode ? "সব ফিল্ড দেখান" : "Show All Fields")}
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-gray-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-xs uppercase text-gray-500 border-b">
                    <th className="px-4 py-3 w-1/4 text-left">{isBanglaMode ? "ফিল্ড" : "Field"}</th>
                    <th className="px-4 py-3 w-[37%] text-center">{isBanglaMode ? "আগের মান" : "Previous Value"}</th>
                    <th className="px-4 py-3 w-[37%] text-center">{isBanglaMode ? "নতুন মান" : "New Value"}</th>
                    <th className="px-4 py-3 w-8 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {displayKeys.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-gray-400 text-sm">
                        {isBanglaMode ? "কোনো পরিবর্তন পাওয়া যায়নি" : "No changed fields found"}
                      </td>
                    </tr>
                  ) : (
                    displayKeys.map((key) => {
                      const diff = isValueDifferent(key);
                      return (
                        <tr key={key} className={diff ? "bg-amber-50" : "bg-white"}>
                          <td className="px-4 py-2.5 border-t font-medium text-gray-700 text-xs text-left">{getFieldLabel(key)}</td>
                          <td className="px-4 py-2.5 border-t text-gray-400 font-mono text-xs break-all text-center">
                            {formatValue(previousData[key], key)}
                          </td>
                          <td className={`px-4 py-2.5 border-t font-mono text-xs break-all ${diff ? "text-blue-700 font-semibold" : "text-gray-600"}`}>
                            {formatValue(presentData[key], key)}
                          </td>
                          <td className="px-4 py-2.5 border-t text-right">
                            {diff && <span className="inline-block w-2 h-2 rounded-full bg-amber-400"></span>}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {ARRAY_KEYS.map((arrayKey) => {
          const rawPrev = safeParseJSON(selectedRecord.previous_data)?.[arrayKey];
          const rawPres = safeParseJSON(selectedRecord.present_data)?.[arrayKey];
          if (!rawPrev && !rawPres) return null;
          const parseArr = (v) => {
            if (!v) return [];
            if (Array.isArray(v)) return v;
            try { return JSON.parse(v); } catch { return []; }
          };
          const parsedPrev = parseArr(rawPrev);
          const parsedPres = parseArr(rawPres);
          const maxLen = Math.max(parsedPrev.length, parsedPres.length);
          if (maxLen === 0) return null;
          const allItemKeys = [
            ...new Set([
              ...parsedPrev.flatMap((i) => Object.keys(i)),
              ...parsedPres.flatMap((i) => Object.keys(i)),
            ]),
          ].filter((k) => !shouldExcludeKey(k));

          return (
            <div key={arrayKey} className="mt-4 rounded-xl overflow-hidden border border-gray-200">
              <div className="bg-gray-100 px-4 py-2 text-xs font-semibold text-gray-600 uppercase">
                {arrayKey === "sale_products_all"
                  ? (isBanglaMode ? "পণ্য তালিকা" : "Sale Products")
                  : arrayKey === "hatchery_income_items"
                  ? (isBanglaMode ? "হ্যাচারি আয়ের পণ্য তালিকা" : "Hatchery Income Items")
                  : (isBanglaMode ? "খরচের তালিকা" : "Expenditure Items")}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 text-gray-500 uppercase border-b">
                      <th className="px-3 py-2 text-left">#</th>
                      {allItemKeys.map((k) => (
                        <th key={k} className="px-3 py-2 text-right">{getFieldLabel(k)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: maxLen }).map((_, i) => {
                      const prev = filterIdFields(parsedPrev[i] || {});
                      const pres = filterIdFields(parsedPres[i] || {});
                      const rowChanged = allItemKeys.some(
                        (k) => JSON.stringify(prev[k]) !== JSON.stringify(pres[k])
                      );
                      return (
                        <tr key={i} className={rowChanged ? "bg-amber-50" : ""}>
                          <td className="px-3 py-2 border-t text-gray-400 text-left">{i + 1}</td>
                          {allItemKeys.map((k) => {
                            const cellChanged =
                              JSON.stringify(prev[k]) !== JSON.stringify(pres[k]);
                            const prevVal = prev[k] !== undefined ? formatValue(prev[k], k) : "—";
                            const presVal = pres[k] !== undefined ? formatValue(pres[k], k) : "—";
                            return (
                              <td key={k} className="px-3 py-2 border-t text-right">
                                {cellChanged ? (
                                  <div>
                                    <div className="text-gray-400 line-through">{prevVal}</div>
                                    <div className="text-blue-700 font-semibold">{presVal}</div>
                                  </div>
                                ) : (
                                  <span className="text-gray-600">{presVal}</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loaded && !canSee)
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500 text-2xl font-semibold">Access Denied</p>
      </div>
    );

  const statusTabs = [
    { key: "pending", label: "Pending", labelBn: "অপেক্ষমান", count: pendingCount },
    { key: "approved", label: "Approved", labelBn: "অনুমোদিত", count: approvedCount },
    { key: "rejected", label: "Rejected", labelBn: "প্রত্যাখ্যাত", count: rejectedCount },
    { key: "all", label: "All", labelBn: "সব", count: tableRows.length },
  ];

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center overflow-auto ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <div className="w-11/12 max-w-7xl py-4">
          <h1 className="text-2xl font-bold mb-4 mt-2">
            {isBanglaMode ? "অনুমোদন বিভাগ" : "Change Approval"}
          </h1>


          {feedbackMessage && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg text-sm">
              {feedbackMessage}
            </div>
          )}



          {/* Table */}
          {loading ? (
            <p className="text-center text-gray-500">Loading...</p>
          ) : (
            <div>
              <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="py-2 px-4 text-left">{isBanglaMode ? "মডিউল" : "Module"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "ধরন" : "Request Type"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "স্ট্যাটাস" : "Status"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "অনুরোধকারী" : "Requested By"}</th>
                    <th className="py-2 px-4 text-center">{isBanglaMode ? "সময়" : "Date"}</th>
                    {canEdit && <th className="py-2 px-4 text-right">{isBanglaMode ? "অ্যাকশন" : "Action"}</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length > 0 ? (
                    filteredRows.map((row, index) => (
                      <tr key={index} className="border-t hover:bg-gray-100">
                        <td className="py-2 px-4 text-left">
                          {getTableLabel(row.table_name)}
                        </td>
                        <td className="py-2 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                              row.req_type === "edit"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {row.req_type === "edit" ? (
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            ) : (
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            )}
                            {isBanglaMode
                              ? row.req_type === "edit" ? "সম্পাদনা" : "মুছুন"
                              : row.req_type === "edit" ? "Edit" : "Delete"}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                              row.approval_status === "approved"
                                ? "bg-green-100 text-green-800"
                                : row.approval_status === "rejected"
                                ? "bg-red-100 text-red-800"
                                : "bg-yellow-100 text-yellow-800"
                            }`}
                          >
                            {isBanglaMode
                              ? row.approval_status === "approved" ? "অনুমোদিত" : row.approval_status === "rejected" ? "প্রত্যাখ্যাত" : "অপেক্ষমান"
                              : row.approval_status === "approved" ? "Approved" : row.approval_status === "rejected" ? "Rejected" : "Pending"}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-center">{row.created_by_name || "—"}</td>
                        <td className="py-2 px-4 text-center">{row.created_at || "—"}</td>
                        {canEdit && (
                          <td className="py-2 px-4 text-right">
                            <button
                              onClick={() => handleAudit(row)}
                              className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded transition"
                            >
                              {isBanglaMode ? "নিরীক্ষা" : "Review"}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={canEdit ? 7 : 6} className="py-4 text-center text-gray-500">
                        {isBanglaMode ? "কোনো রেকর্ড পাওয়া যায়নি" : "No records found"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="mt-4 flex justify-between items-center">
                <div>
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className={`px-4 py-2 rounded mr-2 transition ${
                      currentPage === 1
                        ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                        : "bg-gray-300 text-black hover:bg-gray-400"
                    }`}
                  >
                    {isBanglaMode ? "পেছনে" : "Previous"}
                  </button>
                  <span className="px-4">
                    {isBanglaMode ? `পৃষ্ঠা ${currentPage} এর মধ্যে ${totalPages || 1}` : `Page ${currentPage} of ${totalPages || 1}`}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages || totalPages === 0}
                    className={`px-4 py-2 rounded transition ${
                      currentPage === totalPages || totalPages === 0
                        ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                        : "bg-gray-300 text-black hover:bg-gray-400"
                    }`}
                  >
                    {isBanglaMode ? "সামনে" : "Next"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Review Modal */}
      {isModalOpen && selectedRecord && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b flex items-center justify-between sticky top-0 bg-white z-10 rounded-t-xl">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {isBanglaMode ? "পরিবর্তন পর্যালোচনা:" : "Review Change:"} {getTableLabel(selectedRecord.table_name)}
                </h2>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                      selectedRecord.req_type === "edit" ? "bg-blue-100 text-blue-800" : "bg-red-100 text-red-800"
                    }`}
                  >
                    {selectedRecord.req_type === "edit"
                      ? (isBanglaMode ? "সম্পাদনার অনুরোধ" : "Edit Request")
                      : (isBanglaMode ? "মুছে ফেলার অনুরোধ" : "Delete Request")}
                  </span>
                  <span className="text-xs text-gray-400">
                    {isBanglaMode ? "অনুরোধকারী:" : "By:"} {selectedRecord.created_by_name} • {selectedRecord.created_at}
                  </span>
                  {getViewLink(selectedRecord) && (
                    <a
                      href={getViewLink(selectedRecord)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-full hover:bg-blue-100 transition"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      {isBanglaMode ? "রেকর্ড দেখুন" : "View Record"}
                    </a>
                  )}
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 transition ml-4"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                {selectedRecord.req_type === "delete"
                  ? (isBanglaMode ? "মুছে যাওয়ার রেকর্ড" : "Record to be Deleted")
                  : (isBanglaMode ? "অনুরোধকৃত পরিবর্তনসমূহ" : "Requested Changes")}
              </p>

              {renderComparison()}

              {/* Decision Section */}
              <div className="mt-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
                <h3 className="text-sm font-semibold text-gray-700 mb-3">
                  {isBanglaMode ? "সিদ্ধান্ত নিন" : "Decision"}
                </h3>
                <div className="flex items-center gap-3 flex-wrap">
                  {[
                    { value: "approved", label: "✓ Approve", labelBn: "✓ অনুমোদন করুন", active: "bg-green-600 border-green-600 text-white", inactive: "bg-white border-gray-200 text-gray-600 hover:bg-gray-50" },
                    { value: "rejected", label: "✗ Reject", labelBn: "✗ প্রত্যাখ্যান করুন", active: "bg-red-600 border-red-600 text-white", inactive: "bg-white border-gray-200 text-gray-600 hover:bg-gray-50" },
                    { value: "pending", label: "⏳ Keep Pending", labelBn: "⏳ অপেক্ষায় রাখুন", active: "bg-yellow-500 border-yellow-500 text-white", inactive: "bg-white border-gray-200 text-gray-600 hover:bg-gray-50" },
                  ].map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg border cursor-pointer transition text-sm font-medium ${
                        approvalStatus === opt.value ? opt.active : opt.inactive
                      }`}
                    >
                      <input
                        type="radio"
                        name="approvalStatus"
                        value={opt.value}
                        checked={approvalStatus === opt.value}
                        onChange={() => setApprovalStatus(opt.value)}
                        className="hidden"
                      />
                      {isBanglaMode ? opt.labelBn : opt.label}
                    </label>
                  ))}
                </div>
                <div className="flex justify-end gap-3 mt-4">
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm transition"
                  >
                    {isBanglaMode ? "বাতিল করুন" : "Cancel"}
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={savingLoading}
                    className={`px-6 py-2 rounded-lg text-white text-sm font-medium transition disabled:opacity-60 ${
                      approvalStatus === "approved"
                        ? "bg-green-600 hover:bg-green-700"
                        : approvalStatus === "rejected"
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-yellow-500 hover:bg-yellow-600"
                    }`}
                  >
                    {savingLoading
                      ? (isBanglaMode ? "সেভ হচ্ছে..." : "Saving...")
                      : (isBanglaMode ? "সিদ্ধান্ত সেভ করুন" : "Save Decision")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = "force-dynamic";

export default ApprovalRecord;
