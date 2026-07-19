"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";
import { formatDatePlus6 } from "../../../helper/date_formate";
import MultiLangNumberInput from "../../../_components/MultiLangNumberInput";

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

/**
 * Translate transaction type to Bangla
 * @param {string} type - Transaction type
 * @returns {string} - Translated transaction type
 */
const translateTransactionType = (type, isBanglaMode) => {
  if (!isBanglaMode) return type;
  
  const translations = {
    payment: "পেমেন্ট",
    receive: "প্রাপ্তি",
  };
  
  return translations[type] || type;
};

/**
 * Translate payment type to Bangla
 * @param {string} type - Payment type
 * @returns {string} - Translated payment type
 */
const translatePaymentType = (type, isBanglaMode) => {
  if (!isBanglaMode) return type;
  
  const translations = {
    bank: "ব্যাংক",
    cash: "নগদ",
  };
  
  return translations[type] || type;
};

const Payment = () => {
  const [payments, setPayments] = useState([]);
  const [receiveCardTotal, setReceiveCardTotal] = useState(0);
  const [paymentCardTotal, setPaymentCardTotal] = useState(0);
  const [filters, setFilters] = useState({
    transaction_type: "",
    organization_name: "",
    start_date: "",
    end_date: "",
  });

  // States for sidebar collapse and dark mode
  const [inputValue, setInputValue] = useState("");
  const [inputValueC, setInputValueC] = useState("");
  const [inputValueS, setInputValueS] = useState("");
  const [filteredBanks, setFilteredBanks] = useState([]);
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [filteredSuppliers, setFilteredSuppliers] = useState([]);
  const [selectedBankName, setSelectedBankName] = useState("");
  const [selectedCustomerName, setSelectedCustomerName] = useState("");
  const [selectedSupplierName, setSelectedSupplierName] = useState("");
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [isDropdownVisibleC, setIsDropdownVisibleC] = useState(false);
  const [isDropdownVisibleS, setIsDropdownVisibleS] = useState(false);
  const [isDropdownVisibleP, setIsDropdownVisibleP] = useState(false);
  const [payrollList, setPayrollList] = useState([]);
  const [selectedPayrollName, setSelectedPayrollName] = useState("");
  const [loanList, setLoanList] = useState([]);
  const [selectedLoanName, setSelectedLoanName] = useState("");
  const [loanRepaymentList, setLoanRepaymentList] = useState([]);
  const [selectedLoanRepaymentName, setSelectedLoanRepaymentName] = useState("");
  const [isDropdownVisibleLA, setIsDropdownVisibleLA] = useState(false);
  const [isDropdownVisibleLR, setIsDropdownVisibleLR] = useState(false);
  const [loanAmount, setLoanAmount] = useState("");
  const [loanRepaymentAmount, setLoanRepaymentAmount] = useState("");
  const [editPaymentId, setEditPaymentId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("account_payment_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("account_payment_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("account", "payment");
  const [userId, setUserId] = useState(null);
  const [accessRole, setAccessRole] = useState("");
  const [pendingActionIds, setPendingActionIds] = useState([]);
  const [customerDue, setCustomerDue] = useState("");
  const [supplierDue, setSupplierDue] = useState("");
  const [payrollAmount, setPayrollAmount] = useState("");
  const [officeBankId, setOfficeBankId] = useState(null);

  // Persistent form fields
  const [persistentFields, setPersistentFields] = useState({
    transaction_type: "",
    payment_type: "",
    bank_id: "",
    account_name: "",
    type: "",
    customer_supplier_id: "",
    organization_name: "",
  });

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const seveUserId = localStorage.getItem("user_id");
    const savedAccessRole = localStorage.getItem("access_role") || "";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(seveUserId);
    setAccessRole(savedAccessRole);

    const savedPendingActions = localStorage.getItem("payment_pending_actions");
    if (savedPendingActions) {
      try {
        const parsed = JSON.parse(savedPendingActions);
        if (Array.isArray(parsed)) {
          setPendingActionIds(parsed);
        }
      } catch (error) {
        localStorage.removeItem("payment_pending_actions");
      }
    }
    
    // Load persistent fields from localStorage if available
    const savedPersistentFields = localStorage.getItem("payment_persistent_fields");
    if (savedPersistentFields) {
      setPersistentFields(JSON.parse(savedPersistentFields));
    }
  }, []);

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem("isBarMode", newBarMode);
  };

  const handleLanguageChange = (newLanguageMode) => {
    setIsBanglaMode(newLanguageMode);
    localStorage.setItem("isBanglaMode", newLanguageMode);
  };

  const [newPayment, setNewPayment] = useState({
    transaction_type: "",
    payment_type: "",
    bank_id: "",
    account_name: "",
    type: "",
    customer_supplier_id: "",
    organization_name: "",
    payroll_id: "",
    payment_date: "",
    payment_amount: "",
    description: "",
    updated_by: "",
    created_by: "",
  });

  const resetModalFields = () => {
  // Reset persistent fields
  setPersistentFields({
    transaction_type: "",
    payment_type: "",
    bank_id: "",
    account_name: "",
    type: "",
    customer_supplier_id: "",
    organization_name: "",
  });

  // Reset newPayment state
  setNewPayment({
    transaction_type: "",
    payment_type: "",
    bank_id: "",
    account_name: "",
    type: "",
    customer_supplier_id: "",
    organization_name: "",
    payroll_id: "",
    payment_date: "",
    payment_amount: "",
    description: "",
    updated_by: "",
    created_by: "",
  });

  // Reset UI fields
  setInputValue("");
  setInputValueC("");
  setInputValueS("");
  setSelectedBankName("");
  setSelectedCustomerName("");
  setSelectedSupplierName("");
  setSelectedPayrollName("");
  setCustomerDue("");
  setSupplierDue("");
  setPayrollAmount("");
  setSelectedLoanName("");
  setSelectedLoanRepaymentName("");
  setLoanAmount("");
  setLoanRepaymentAmount("");
};

  // Fetch the token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        if (response.data && response.data.token) {
          setToken(response.data.token);
          // Fetch office bank account ID
          try {
            const bankRes = await axios.get("/api/auth/account/bank_balance", {
              params: { account_type: "Office" },
              headers: { Authorization: `Bearer ${response.data.token}` },
            });
            const officeBank = bankRes.data?.data?.[0];
            if (officeBank) setOfficeBankId(officeBank.id);
          } catch (_) {}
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

  // Refetch payments when token, page, or filters change.
  useEffect(() => {
    if (token) {
      fetchPayments(token, currentPage);
    }
  }, [filters, token, currentPage]);

  // In your component, update the fetchPayments function:
  const fetchPayments = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/account/payment", {
        params: {
          page: currentPage,
          transaction_type: filters.transaction_type,
          organization_name: filters.organization_name,
          start_date: filters.start_date,
          end_date: filters.end_date,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && response.data.success && Array.isArray(response.data.payments)) {
        const mergedRows = response.data.payments.map((payment) => ({
          ...payment,
          flag:
            Number(payment?.flag) === 1 ||
            pendingActionIds.includes(Number(payment?.id))
              ? 1
              : payment?.flag,
        }));
        setPayments(mergedRows);
        setTotalPages(response.data.pagination?.totalPages ?? Math.ceil(response.data.payments[0]?.total / 10));
        setReceiveCardTotal(Number(response.data.receive_total || 0));
        setPaymentCardTotal(Number(response.data.payment_total || 0));

        // Remove local pending locks only after server confirms no pending lock.
        const stillPendingIds = new Set(
          mergedRows
            .filter((row) => Number(row?.flag) === 1)
            .map((row) => Number(row.id))
        );
        const refreshedPendingIds = pendingActionIds.filter((id) =>
          stillPendingIds.has(Number(id))
        );
        if (refreshedPendingIds.length !== pendingActionIds.length) {
          setPendingActionIds(refreshedPendingIds);
          localStorage.setItem(
            "payment_pending_actions",
            JSON.stringify(refreshedPendingIds)
          );
        }
      } else {
        console.warn("Unexpected response format:", response.data);
        setFeedbackMessage(response.data?.message || "Failed to fetch payments");
      }
    } catch (error) {
      console.error(
        "Error fetching payments:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch payments");
    } finally {
      setLoading(false);
    }
  };

  const handleAddPayment = () => {
    // Set persistent fields from the stored values
    setNewPayment(prev => ({
      ...prev,
      transaction_type: persistentFields.transaction_type,
      payment_type: persistentFields.payment_type,
      bank_id: persistentFields.bank_id,
      account_name: persistentFields.account_name,
      type: persistentFields.type,
      customer_supplier_id: persistentFields.customer_supplier_id,
      organization_name: persistentFields.organization_name,
      payment_date: getCurrentDateTime(),
      payment_amount: "",
      description: "",
      updated_by: "",
      created_by: "",
    }));
    
    // Set UI fields from persistent values
    setInputValue(persistentFields.account_name || "");
    setSelectedBankName(persistentFields.account_name || "");
    setInputValueS(persistentFields.organization_name || "");
    setSelectedSupplierName(persistentFields.organization_name || "");
    setInputValueC("");
    setSelectedCustomerName("");
    
    setFeedbackMessage("");
    // Clear due amounts
    setCustomerDue("");
    setSupplierDue("");

    setIsAdding(true);
    setIsModalOpen(true);
  };

  const getCurrentDateTime = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  };

  const resetPaymentForm = () => {
    setNewPayment((prev) => ({
      ...prev,
      customer_supplier_id: "",
      organization_name: "",
      payment_date: prev.payment_date,
      payment_amount: "",
      description: "",
      updated_by: "",
      created_by: "",
    }));

    // Reset UI state
    setInputValueC("");
    setInputValueS("");
    setSelectedCustomerName("");
    setSelectedSupplierName("");
    setCustomerDue("");
    setSupplierDue("");
    setPayrollAmount("");
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    
    // Update persistent fields when these specific fields change
    if (['transaction_type', 'payment_type', 'type'].includes(name)) {
      setPersistentFields(prev => ({
        ...prev,
        [name]: value
      }));
    }

    // Auto-set bank_id to office bank when payment_type is cash
    if (name === "payment_type" && value === "cash" && officeBankId) {
      setNewPayment((prevState) => ({
        ...prevState,
        payment_type: value,
        bank_id: officeBankId,
      }));
      return;
    }
    
    setNewPayment((prevState) => ({
      ...prevState,
      [name]: files ? files[0] : value,
    }));
  };

  const handleSavePayment = async () => {
    if (!newPayment.transaction_type || (!newPayment.customer_supplier_id && newPayment.type !== "payroll") || (newPayment.type === "payroll" && !newPayment.payroll_id)) {
      setFeedbackMessage(
        newPayment.type === "payroll"
          ? "Transaction type and Payroll selection are required."
          : "Transaction type and Customer/Supplier are required."
      );
      return;
    }

    setLoading(true);

    const isPrivilegedUser =
      accessRole === "Admin" || accessRole === "Super Admin";
    let optimisticEditLockApplied = false;
    if (!isAdding && !isPrivilegedUser && Number(editPaymentId)) {
      const updatedPending = Array.from(
        new Set([...pendingActionIds, Number(editPaymentId)])
      );
      setPendingActionIds(updatedPending);
      localStorage.setItem(
        "payment_pending_actions",
        JSON.stringify(updatedPending)
      );
      setPayments((prev) =>
        prev.map((row) =>
          Number(row.id) === Number(editPaymentId) ? { ...row, flag: 1 } : row
        )
      );
      optimisticEditLockApplied = true;
    }

    try {
      const url = isAdding
        ? "/api/auth/account/payment"
        : `/api/auth/account/payment?id=${editPaymentId}`;
      const method = isAdding ? "post" : "put";

      // Assign user ID
      if (method == "post") {
        newPayment.created_by = userId;
      } else {
        newPayment.updated_by = userId;
      }

      // Ensure payment_date has a default value
      if (!newPayment.payment_date) {
        newPayment.payment_date = new Date().toISOString().split("T")[0];
      }
      // Ensure bank_id has a default value
      if (!newPayment.bank_id) {
        newPayment.bank_id = newPayment.payment_type === "cash" && officeBankId ? officeBankId : 0;
      }

      // Prepare form data
      const formData = new FormData();
      formData.append("transaction_type", newPayment.transaction_type);
      formData.append("payment_type", newPayment.payment_type);
      formData.append("bank_id", newPayment.bank_id);
      formData.append("account_name", newPayment.account_name);
      formData.append("type", newPayment.type);
      formData.append("customer_supplier_id", newPayment.type === "payroll" ? "" : newPayment.customer_supplier_id);
      formData.append("organization_name", newPayment.organization_name);
      formData.append("payroll_id", newPayment.type === "payroll" ? newPayment.payroll_id : "");
      formData.append("payment_date", newPayment.payment_date);
      formData.append("payment_amount", newPayment.payment_amount);
      formData.append("description", newPayment.description);
      // Append created_by or updated_by based on request type
      if (method === "post") {
        formData.append("created_by", newPayment.created_by);
      } else {
        formData.append("updated_by", newPayment.updated_by);
      }

      // API request
      const { status, data } = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
        data: formData,
      });

      if (status === 200 && data.success) {
        if (!isAdding && !isPrivilegedUser && Number(editPaymentId)) {
          if (data?.approval_pending !== true) {
            const rollbackPending = pendingActionIds.filter(
              (rowId) => Number(rowId) !== Number(editPaymentId)
            );
            setPendingActionIds(rollbackPending);
            localStorage.setItem(
              "payment_pending_actions",
              JSON.stringify(rollbackPending)
            );
          } else if (!optimisticEditLockApplied) {
            const updatedPending = Array.from(
              new Set([...pendingActionIds, Number(editPaymentId)])
            );
            setPendingActionIds(updatedPending);
            localStorage.setItem(
              "payment_pending_actions",
              JSON.stringify(updatedPending)
            );
          }
        }

        await fetchPayments(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          data.message ||
            (isAdding
              ? "Payment added successfully!"
              : "Payment updated successfully!")
        );
        
        // Save persistent fields to localStorage and state
        const fieldsToPersist = {
          transaction_type: newPayment.transaction_type,
          payment_type: newPayment.payment_type,
          bank_id: newPayment.bank_id,
          account_name: newPayment.account_name,
          type: newPayment.type,
          customer_supplier_id: "",
          organization_name: "",
        };
        
        setPersistentFields(fieldsToPersist);
        localStorage.setItem("payment_persistent_fields", JSON.stringify(fieldsToPersist));
        
        setIsModalOpen(true);
        setEditPaymentId(null);
        setIsAdding(true);
        resetPaymentForm();
      } else {
        console.error("API request failed:", data);
        const failureMessage = data.message || "Failed to save payment";
        setFeedbackMessage(failureMessage);
        if (failureMessage.toLowerCase().includes("insufficient balance")) {
          window.alert(failureMessage);
        }
      }
    } catch (error) {
      if (!isAdding && !isPrivilegedUser && Number(editPaymentId)) {
        const rollbackPending = pendingActionIds.filter(
          (rowId) => Number(rowId) !== Number(editPaymentId)
        );
        setPendingActionIds(rollbackPending);
        localStorage.setItem(
          "payment_pending_actions",
          JSON.stringify(rollbackPending)
        );
      }
      console.error("Error saving payment:", error);
      const failureMessage =
        error.response?.data?.message || "Unknown error";
      if (String(failureMessage).toLowerCase().includes("insufficient balance")) {
        window.alert(failureMessage);
      }
      setFeedbackMessage(
        `Failed to save payment: ${failureMessage}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCustomer = async (id) => {
    if (!window.confirm("Are you sure you want to delete this payment?"))
      return;

    setLoading(true);
    // Prepare form data
    const formData = new FormData();
    formData.append("updated_by", userId);

    const isPrivilegedUser =
      accessRole === "Admin" || accessRole === "Super Admin";
    let updatedPending = pendingActionIds;
    if (!isPrivilegedUser && Number(id)) {
      updatedPending = Array.from(new Set([...pendingActionIds, Number(id)]));
      setPendingActionIds(updatedPending);
      localStorage.setItem(
        "payment_pending_actions",
        JSON.stringify(updatedPending)
      );
      setPayments((prev) =>
        prev.map((row) => (Number(row.id) === Number(id) ? { ...row, flag: 1 } : row))
      );
    }

    try {
      const response = await axios.delete(
        `/api/auth/account/payment?id=${id}&updated_by=${userId}`,
        {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        data: formData,
      }
      );

      if (!isPrivilegedUser && Number(id) && response?.data?.approval_pending !== true) {
        const rollbackPending = pendingActionIds.filter(
          (rowId) => Number(rowId) !== Number(id)
        );
        setPendingActionIds(rollbackPending);
        localStorage.setItem(
          "payment_pending_actions",
          JSON.stringify(rollbackPending)
        );
      }

      // Refetch payments to ensure latest data
      await fetchPayments(token, currentPage);
      setFeedbackMessage(response?.data?.message || "Payment deleted successfully.");
    } catch (error) {
      if (!isPrivilegedUser && Number(id)) {
        const rollbackPending = pendingActionIds.filter(
          (rowId) => Number(rowId) !== Number(id)
        );
        setPendingActionIds(rollbackPending);
        localStorage.setItem(
          "payment_pending_actions",
          JSON.stringify(rollbackPending)
        );
      }
      setFeedbackMessage(
        `Failed to delete payment: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  // Modified to properly set values for editing
  const handleEditPayment = async (payment) => {
  try {
    setLoading(true);
    setFeedbackMessage("");

    // Format the payment date properly for datetime-local input
    const formattedDate = formatDatePlus6(payment.payment_date);

    // Set the payment data first
    setNewPayment({
      transaction_type: payment.transaction_type || "",
      payment_type: payment.payment_type || "",
      bank_id: payment.bank_id || 0,
      account_name: payment.account_name || null,
      type: payment.type || "",
      customer_supplier_id: payment.customer_supplier_id || "",
      organization_name: payment.organization_name || null,
      payroll_id: payment.payroll_id || "",
      payment_date: formattedDate, // Use the properly formatted date
      payment_amount: payment.payment_amount || "",
      description: payment.description || "",
    });

      setEditPaymentId(payment.id);

      // For bank details
      if (payment.payment_type === "bank" && payment.bank_id) {
        // If the account_name is already available in the payment object, use it directly
        if (payment.account_name) {
          setSelectedBankName(payment.account_name);
          setInputValue(payment.account_name);
        } else {
          try {
            const bankResponse = await axios.get(
              `/api/auth/account/bank?id=${payment.bank_id}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            );

            if (bankResponse.data && bankResponse.data.bank) {
              setSelectedBankName(bankResponse.data.bank.account_name);
              setInputValue(bankResponse.data.bank.account_name);
            }
          } catch (err) {
            console.error("Error fetching bank details:", err);
          }
        }
      }

      // For customer/supplier details
      if (payment.type === "customer") {
        // Use the organization_name directly from payment (this was working before)
        if (payment.organization_name) {
          setSelectedCustomerName(payment.organization_name);
          setInputValueC(payment.organization_name);
        } else if (payment.customer_supplier_id) {
          // Only fetch details if organization_name is not available
          try {
            const customerResponse = await axios.get(
              `/api/auth/customer?id=${payment.customer_supplier_id}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            );

            if (customerResponse.data && customerResponse.data.customer) {
              const organizationName = customerResponse.data.customer.organization_name || 
                                     customerResponse.data.customer.customer_organization_name;
              setSelectedCustomerName(organizationName);
              setInputValueC(organizationName);
            }
          } catch (err) {
            console.error("Error fetching customer details:", err);
          }
        }
      } else if (payment.type === "supplier") {
        // Use the organization_name directly from payment (this was working before)
        if (payment.organization_name) {
          setSelectedSupplierName(payment.organization_name);
          setInputValueS(payment.organization_name);
        } else if (payment.customer_supplier_id) {
          // Only fetch details if organization_name is not available
          try {
            const supplierResponse = await axios.get(
              `/api/auth/supplier?id=${payment.customer_supplier_id}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            );

            if (supplierResponse.data && supplierResponse.data.supplier) {
              const organizationName = supplierResponse.data.supplier.supplier_organization_name || 
                                     supplierResponse.data.supplier.organization_name;
              setSelectedSupplierName(organizationName);
              setInputValueS(organizationName);
            }
          } catch (err) {
            console.error("Error fetching supplier details:", err);
          }
        }
      } else if (payment.type === "payroll") {
        if (payment.organization_name) {
          setSelectedPayrollName(payment.organization_name);
        }
      }

      // Open the modal after all the data is loaded
      setIsAdding(false);
      setIsModalOpen(true);
    } catch (error) {
      console.error("Error setting up edit form:", error);
      setFeedbackMessage("Error preparing edit form. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    setCurrentPage(1);
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredPayments = payments;

  const handlePageChange = (page) => {
    sessionStorage.setItem("account_payment_page", page);
    setCurrentPage(page);
    fetchPayments(token, page);
  };

  //for bank select
  const handleSearchBank = async (name) => {
    try {
      const response = await axios.get(`/api/auth/account/bank`, {
        params: { account_name: name },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.banks)) {
        return response.data.banks;
      } else {
        return [];
      }
    } catch (error) {
      console.error("Error fetching banks:", error.response || error.message);
      return [];
    }
  };

  // Handle selection and log supplier.id
  const handleSelectChange = (id) => {
    const selectedBank = filteredBanks.find((bank) => bank.id === id);
    if (selectedBank) {
      setInputValue(selectedBank.account_name); // Update input field
      setSelectedBankName(selectedBank.account_name); // Store selected bank name

      setNewPayment((prevState) => ({
        ...prevState,
        bank_id: selectedBank.id, // Store the actual bank ID
        account_name: selectedBank.account_name, // Store the bank name for reference if needed
      }));
      
      // Update persistent fields
      setPersistentFields(prev => ({
        ...prev,
        bank_id: selectedBank.id,
        account_name: selectedBank.account_name
      }));
    }
    setIsDropdownVisible(false); // Close dropdown on selection
  };

  // Handle input change
  const handleInputChange = async (e) => {
    const value = e.target.value;
    setInputValue(value);

    if (value.length > 0) {
      const results = await handleSearchBank(value);
      setFilteredBanks(results);
    } else {
      const allResults = await handleSearchBank("");
      setFilteredBanks(allResults);
    }
  };

  // Initialize with the first bank as default
  useEffect(() => {
    const fetchInitialBanks = async () => {
      if (newPayment.payment_type === "bank") {
        const results = await handleSearchBank("");
        setFilteredBanks(results);
        // Don't auto-select the first bank
      } else {
        // Clear bank selection when payment type is not 'bank'
        setFilteredBanks([]);
        setSelectedBankName("");
        setInputValue("");
      }
    };

    if (token && isModalOpen) {
      fetchInitialBanks();
    }
  }, [token, isModalOpen, newPayment.payment_type]); // Also depend on payment_type

  //for customer
  // For Customer selection
  const handleSelectChangeC = (id) => {
    const selectedCustomer = filteredCustomers.find(
      (customer) => customer.id === id
    );
    if (selectedCustomer) {
      const organizationName =
        selectedCustomer.organization_name ||
        selectedCustomer.customer_organization_name;

      setInputValueC(organizationName || "");
      setSelectedCustomerName(organizationName || "");

      setNewPayment((prevState) => ({
        ...prevState,
        customer_supplier_id: selectedCustomer.id,
        organization_name: organizationName,
      }));

      // Show remaining_balance from customer table directly
      const bal = selectedCustomer.db_remaining_balance;
      setCustomerDue(
        bal !== undefined && bal !== null
          ? Number(bal).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : ""
      );
    }
    setIsDropdownVisibleC(false);
  };

  const handleSearchCustomer = async (name) => {
    try {
      const response = await axios.get(`/api/auth/customer`, {
        params: { orgOrName: name },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.customers)) {
        return response.data.customers;
      } else {
        return [];
      }
    } catch (error) {
      console.error(
        "Error fetching customers:",
        error.response || error.message
      );
      return [];
    }
  };

  // Handle input change
  const handleInputChangeC = async (e) => {
    const value = e.target.value;
    setInputValueC(value);

    if (value.length > 0) {
      const results = await handleSearchCustomer(value);
      setFilteredCustomers(results);
    } else {
      const allResults = await handleSearchCustomer("");
      setFilteredCustomers(allResults);
    }
  };

  useEffect(() => {
    const fetchInitialCustomers = async () => {
      if (newPayment.type === "customer") {
        const results = await handleSearchCustomer("");
        setFilteredCustomers(results);
        // Don't auto-select the first bank
      } else {
        // Clear bank selection when payment type is not 'bank'
        setFilteredCustomers([]);
        setSelectedCustomerName("");
        setInputValueC("");
      }
    };

    if (token && isModalOpen) {
      fetchInitialCustomers();
    }
  }, [token, isModalOpen, newPayment.type]); // Also depend on type

  //for supplier
  const handleSearchSupplier = async (name) => {
    try {
      const response = await axios.get(`/api/auth/supplier`, {
        params: { orgOrName: name },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data && Array.isArray(response.data.suppliers)) {
        return response.data.suppliers;
      } else {
        return [];
      }
    } catch (error) {
      console.error(
        "Error fetching suppliers:",
        error.response || error.message
      );
      return [];
    }
  };

  // For Supplier selection
  const handleSelectChangeS = (id) => {
    const selectedSupplier = filteredSuppliers.find(
      (supplier) => supplier.id === id
    );
    if (selectedSupplier) {
      // Handle the different field names by checking which one exists for backend compatibility
      const organizationName =
        selectedSupplier.organization_name ||
        selectedSupplier.supplier_organization_name;

      setInputValueS(organizationName || "");
      setSelectedSupplierName(organizationName || "");

      setNewPayment((prevState) => ({
        ...prevState,
        customer_supplier_id: selectedSupplier.id,
        organization_name: organizationName, // Keep original field for backend
      }));
      
      // Update persistent fields
      setPersistentFields(prev => ({
        ...prev,
        customer_supplier_id: selectedSupplier.id,
        organization_name: organizationName,
        type: "supplier"
      }));

      // Show remaining_balance from supplier table directly
      const sbal = selectedSupplier.db_remaining_balance;
      setSupplierDue(
        sbal !== undefined && sbal !== null
          ? Number(sbal).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : ""
      );
    }
    setIsDropdownVisibleS(false);
  };

  // Handle input change
  const handleInputChangeS = async (e) => {
    const value = e.target.value;
    setInputValueS(value);

    if (value.length > 0) {
      const results = await handleSearchSupplier(value);
      setFilteredSuppliers(results);
    } else {
      const allResults = await handleSearchSupplier("");
      setFilteredSuppliers(allResults);
    }
  };

  useEffect(() => {
    const fetchInitialSuppliers = async () => {
      if (newPayment.type === "supplier") {
        const results = await handleSearchSupplier("");
        setFilteredSuppliers(results);
        // Don't auto-select the first bank
      } else {
        // Clear bank selection when payment type is not 'bank'
        setFilteredSuppliers([]);
        setSelectedSupplierName("");
        setInputValueS("");
      }
    };

    if (token && isModalOpen) {
      fetchInitialSuppliers();
    }
  }, [token, isModalOpen, newPayment.type]); // Also depend on typ

  // Month name helper for payroll (payroll_month stores English month names like "January")
  const getMonthNameBangla = (monthName) => {
    const map = {
      January: "জানুয়ারি", February: "ফেব্রুয়ারি", March: "মার্চ", April: "এপ্রিল",
      May: "মে", June: "জুন", July: "জুলাই", August: "আগস্ট",
      September: "সেপ্টেম্বর", October: "অক্টোবর", November: "নভেম্বর", December: "ডিসেম্বর",
    };
    return map[monthName] || monthName;
  };

  // For Payroll selection
  const handleSelectChangeP = (id) => {
    const selectedPayroll = payrollList.find((p) => p.id === id);
    if (selectedPayroll) {
      // Compose display name with office name
      const displayName = isBanglaMode
        ? `${selectedPayroll.office_name_bn || selectedPayroll.office_name} (${getMonthNameBangla(selectedPayroll.payroll_month)}, ${convertToBengaliNumbers(selectedPayroll.payroll_year)})`
        : `${selectedPayroll.office_name} (${selectedPayroll.payroll_month}, ${selectedPayroll.payroll_year})`;

      setSelectedPayrollName(displayName);

      setNewPayment((prevState) => ({
        ...prevState,
        customer_supplier_id: "",
        payroll_id: selectedPayroll.id,
        organization_name: displayName,
      }));

      // Show payroll disbursement amount
      const amt = Number(selectedPayroll.total_salary_disbursement_amount) || 0;
      setPayrollAmount(
        amt.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      );
    }
    setIsDropdownVisibleP(false);
  };

  // For Loan Allocation selection
  const handleSelectChangeLA = (id) => {
    const selectedLoan = loanList.find((l) => l.id === id);
    if (selectedLoan) {
      const displayName = selectedLoan.loan_number
        ? `${selectedLoan.bank_name ? selectedLoan.bank_name : "Loan"} (${selectedLoan.loan_number})`
        : `Loan #${selectedLoan.id}`;
      setSelectedLoanName(displayName);
      const loanAmt = Number(selectedLoan.loan_amount) || 0;
      setLoanAmount(
        loanAmt.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      );
      setNewPayment((prevState) => ({
        ...prevState,
        customer_supplier_id: selectedLoan.id,
        organization_name: displayName,
        payroll_id: "",
      }));
    }
    setIsDropdownVisibleLA(false);
  };

  // For Loan Payment selection
  const handleSelectChangeLR = (id) => {
    const selectedRepayment = loanRepaymentList.find((r) => r.id === id);
    if (selectedRepayment) {
      const repayDate = selectedRepayment.payment_date
        ? new Date(selectedRepayment.payment_date).toLocaleDateString(isBanglaMode ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
        : "";
      const displayName = selectedRepayment.loan_number
        ? `${repayDate ? repayDate + " - " : ""}${selectedRepayment.bank_name ? selectedRepayment.bank_name : "Loan"} (${selectedRepayment.loan_number})`
        : `Repayment #${selectedRepayment.id}`;
      setSelectedLoanRepaymentName(displayName);
      const repayAmt = Number(selectedRepayment.amount_paid) || 0;
      setLoanRepaymentAmount(
        repayAmt.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      );
      setNewPayment((prevState) => ({
        ...prevState,
        customer_supplier_id: selectedRepayment.id,
        organization_name: displayName,
        payroll_id: "",
      }));
    }
    setIsDropdownVisibleLR(false);
  };

  useEffect(() => {
    const fetchPayrolls = async () => {
      if (newPayment.type === "payroll") {
        try {
          const response = await axios.get(`/api/auth/account/payroll`, {
            params: { is_paid: 0 },
            headers: { Authorization: `Bearer ${token}` },
          });
          if (response.data?.success && Array.isArray(response.data.data)) {
            setPayrollList(response.data.data);
          } else {
            setPayrollList([]);
          }
        } catch (error) {
          console.error("Error fetching payrolls:", error);
          setPayrollList([]);
        }
      } else {
        setPayrollList([]);
        setSelectedPayrollName("");
        setPayrollAmount("");
      }
    };

    if (token && isModalOpen) {
      fetchPayrolls();
    }
  }, [token, isModalOpen, newPayment.type]);

  useEffect(() => {
    const fetchLoanData = async () => {
      if (newPayment.type === "loan allocation") {
        try {
          const response = await axios.get(`/api/auth/account/loan/get_all_loan`, {
            params: { is_received: 0, limit: 1000, page: 1 },
            headers: { Authorization: `Bearer ${token}` },
          });
          if (response.data?.success && Array.isArray(response.data.data)) {
            setLoanList(response.data.data);
          } else {
            setLoanList([]);
          }
        } catch (error) {
          console.error("Error fetching loans:", error);
          setLoanList([]);
        }
      } else if (newPayment.type === "loan payment") {
        try {
          const response = await axios.get(`/api/auth/account/loan/repayment/all_repayment`, {
            params: { is_paid: 0, limit: 1000, page: 1 },
            headers: { Authorization: `Bearer ${token}` },
          });
          if (response.data?.success && Array.isArray(response.data.data)) {
            setLoanRepaymentList(response.data.data);
          } else {
            setLoanRepaymentList([]);
          }
        } catch (error) {
          console.error("Error fetching loan repayments:", error);
          setLoanRepaymentList([]);
        }
      } else {
        setLoanList([]);
        setSelectedLoanName("");
        setLoanAmount("");
        setLoanRepaymentList([]);
        setSelectedLoanRepaymentName("");
        setLoanRepaymentAmount("");
      }
    };

    if (token && isModalOpen) {
      fetchLoanData();
    }
  }, [token, isModalOpen, newPayment.type]);

  // Fetch customer due amount
  const fetchCustomerDue = async (customer_id) => {
    try {
      const { data } = await axios.get(
        `/api/auth/customer/due?id=${customer_id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data?.success) {
        // ⬇️  Accept either an array or a number for flexibility
        const rawDue = Array.isArray(data.due)
          ? data.due[0]?.due
          : data.due ?? 0;

        setCustomerDue(
          Number(rawDue).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
        );
      }
    } catch (error) {
      console.error("Error fetching customer due:", error);
      setCustomerDue("");
    }
  };

  // Fetch supplier due amount
  const fetchSupplierDue = async (supplierId) => {
    try {
      const { data } = await axios.get(
        `/api/auth/supplier/due?id=${supplierId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data?.success) {
        // ⬇️  Accept either an array or a number for flexibility
        const rawDue = Array.isArray(data.due)
          ? data.due[0]?.due
          : data.due ?? 0;

        setSupplierDue(
          Number(rawDue).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
        );
      }
    } catch (err) {
      console.error("Error fetching supplier due:", err);
      setSupplierDue("");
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
          {isBanglaMode ? "পেমেন্ট ম্যানেজমেন্ট" : "Payment Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
            {/* Filter by Transaction */}
            <select
              name="transaction_type"
              value={filters.transaction_type}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            >
              <option value="">
                {isBanglaMode
                  ? "লেনদেন দ্বারা ফিল্টার করুন"
                  : "Filter by Transaction"}
              </option>
              <option value="payment">
                {isBanglaMode ? "পেমেন্ট" : "Payment"}
              </option>
              <option value="receive">
                {isBanglaMode ? "রিসিভ" : "Receive"}
              </option>
            </select>

            {/* Filter by Name */}
            <input
              type="text"
              name="organization_name"
              placeholder={
                isBanglaMode ? "নাম দ্বারা ফিল্টার করুন" : "Filter by Name"
              }
              value={filters.organization_name}
              onChange={handleFilterChange}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
            />

            {/* Filter by Start Date */}
            <input
              type="date"
              name="start_date"
              value={filters.start_date}
              onChange={handleFilterChange}
              placeholder={isBanglaMode ? "শুরুর তারিখ" : "Filter by Start Date"}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[140px]"
            />

            {/* Filter by End Date */}
            <input
              type="date"
              name="end_date"
              value={filters.end_date}
              onChange={handleFilterChange}
              placeholder={isBanglaMode ? "শেষ তারিখ" : "Filter by End Date"}
              className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[140px]"
            />

          {/* Add Payment Button */}
          {canAdd && <button
            onClick={handleAddPayment}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            <h3>{isBanglaMode ? "পেমেন্ট যোগ করুন" : "Add Payment"}</h3>
          </button>}
        </div>

        {/* Total Receive & Payment Card */}
        <div className="mb-4 w-11/12 max-w-7xl bg-white p-4 shadow-md rounded-lg">
          <div className="flex justify-center items-center flex-wrap gap-8">
            <div className="flex items-center space-x-2">
              <h3 className="text-base font-semibold text-gray-700">
                {isBanglaMode ? "মোট প্রাপ্তি:" : "Total Receive:"}
              </h3>
              <p className="text-lg font-bold text-green-600">
                {isBanglaMode
                  ? convertToBengaliNumbers(receiveCardTotal.toLocaleString())
                  : receiveCardTotal.toLocaleString()}
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base font-semibold text-gray-700">
                {isBanglaMode ? "মোট পেমেন্ট:" : "Total Payment:"}
              </h3>
              <p className="text-lg font-bold text-red-600">
                {isBanglaMode
                  ? convertToBengaliNumbers(paymentCardTotal.toLocaleString())
                  : paymentCardTotal.toLocaleString()}
              </p>
            </div>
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
                    {isBanglaMode ? "ট্রানজেকশন আইডি" : "Transaction ID"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ট্রানজেকশন টাইপ" : "Transaction Type"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পেমেন্ট টাইপ" : "Pay Type"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ" : "Amount"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "নাম" : "Name"}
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
                {filteredPayments.map((payment, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {payment?.payment_date
                        ? new Date(formatDatePlus6(payment.payment_date)).toLocaleDateString(isBanglaMode ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
                        : "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(payment?.transaction_id || (isBanglaMode ? "এন/এ" : "N/A"))
                        : (payment?.transaction_id || "N/A")
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(translateTransactionType(payment?.transaction_type || (isBanglaMode ? "এন/এ" : "N/A"), isBanglaMode))
                        : translateTransactionType(payment?.transaction_type || "N/A", isBanglaMode)
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(translatePaymentType(payment?.payment_type || (isBanglaMode ? "এন/এ" : "N/A"), isBanglaMode))
                        : translatePaymentType(payment?.payment_type || "N/A", isBanglaMode)
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(Number(payment?.payment_amount || 0).toLocaleString())
                        : Number(payment?.payment_amount || 0).toLocaleString()
                      }
                    </td>
                    <td className="py-2 px-4 text-center">{payment?.organization_name || (isBanglaMode ? "এন/এ" : "N/A")}</td>
                    <td className="py-2 px-4 text-center">{payment?.created_by_name || (isBanglaMode ? "এন/এ" : "N/A")}</td>
                    <td className="py-2 px-4 text-right">
                      {Number(payment?.flag) === 1 ? (
                        <div className="flex justify-center space-x-1">
                          <button
                            title="Edit"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>
                          <button
                            title="Remove"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>
                          <button
                            title="View"
                            className="p-1 text-gray-400 rounded hover:bg-gray-100"
                            disabled
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                              <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-center space-x-1">
                          {canEdit && <button
                            onClick={() => handleEditPayment(payment)}
                            title="Edit"
                            className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                          </button>}
                          {canDelete && <button
                            onClick={() => handleDeleteCustomer(payment.id)}
                            title="Remove"
                            className="p-1 text-red-600 rounded hover:bg-red-100"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </button>}
                          <button
                            onClick={() => window.open(`/module/report/payment_report/view/${payment.id}`, "_blank")}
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
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto relative">
            {/* Close button */}
            <button
              onClick={() => {
                setNewPayment(prev => ({ ...prev, payment_date: "" }));
                setIsModalOpen(false);
              }}
              className="absolute top-2 right-2 text-red-600 text-2xl font-bold hover:text-red-800"
              aria-label="Close modal"
            >
              &times;
            </button>

            <h2 className="text-2xl font-bold mb-6 text-center">
              {isBanglaMode
                ? isAdding
                  ? "পেমেন্ট বিস্তারিত যোগ করুন"
                  : "পেমেন্ট বিস্তারিত সম্পাদনা করুন"
                : isAdding
                ? "Add Payment Details"
                : "Edit Payment Details"}
            </h2>

            {feedbackMessage && (
              <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
                {feedbackMessage}
              </div>
            )}

            <form autoComplete="off" className="flex gap-6 max-h-[75vh] overflow-y-auto">
              {/* First div with first half of fields */}
              <div className="flex flex-col gap-4 w-1/2">
                {/* Transaction Type */}
                <div className="flex items-center space-x-3">
                  <label
                    htmlFor="transaction_type"
                    className="font-medium text-gray-700 w-1/3 text-right"
                  >
                    {isBanglaMode ? "ট্রানজেকশন টাইপ" : "Transaction Type"}
                  </label>
                  <select
                    name="transaction_type"
                    id="transaction_type"
                    value={newPayment.transaction_type || ""}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-2 focus:ring focus:ring-blue-300 w-2/3"
                  >
                    <option value="" disabled>
                      {isBanglaMode
                        ? "ট্রানজেকশন টাইপ নির্বাচন করুন"
                        : "Select Transaction Type"}
                    </option>
                    <option value="payment">
                      {isBanglaMode ? "পেমেন্ট" : "Payment"}
                    </option>
                    <option value="receive">
                      {isBanglaMode ? "প্রাপ্তি" : "Receive"}
                    </option>
                  </select>
                </div>

                {/* Payment Type */}
                <div className="flex items-center space-x-3">
                  <label
                    htmlFor="payment_type"
                    className="font-medium text-gray-700 w-1/3 text-right"
                  >
                    {isBanglaMode ? "পেমেন্ট টাইপ" : "Payment Type"}
                  </label>
                  <select
                    name="payment_type"
                    id="payment_type"
                    value={newPayment.payment_type || ""}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-2 focus:ring focus:ring-blue-300 w-2/3"
                  >
                    <option value="" disabled>
                      {isBanglaMode
                        ? "পেমেন্ট টাইপ নির্বাচন করুন"
                        : "Select Payment Type"}
                    </option>
                    <option value="bank">
                      {isBanglaMode ? "ব্যাংক" : "Bank"}
                    </option>
                    <option value="cash">
                      {isBanglaMode ? "নগদ" : "Cash"}
                    </option>
                  </select>
                </div>

                {/* Bank Id */}
                <div className="flex items-center space-x-3">
                  <label className="font-medium text-gray-700 w-1/3 text-right">
                    {newPayment.payment_type === "cash"
                      ? ""
                      : isBanglaMode
                      ? "ব্যাংক নাম"
                      : "Bank Name"}
                  </label>
                  <div className="relative w-2/3">
                    <button
                      type="button"
                      onClick={() =>
                        newPayment.payment_type === "bank" &&
                        setIsDropdownVisible(!isDropdownVisible)
                      }
                      className={`w-full border border-gray-300 rounded p-2 text-left flex justify-between items-center focus:ring focus:ring-blue-300 ${
                        newPayment.payment_type === "cash"
                          ? "bg-gray-100 cursor-not-allowed"
                          : ""
                      }`}
                      disabled={newPayment.payment_type === "cash"}
                    >
                      {newPayment.payment_type === "cash"
                        ? isBanglaMode
                          ? "নগদ নির্বাচিত"
                          : "Cash Selected"
                        : inputValue ||
                          (isBanglaMode
                            ? "ব্যাংক নির্বাচন করুন"
                            : "Select Bank")}
                      <span className="text-gray-500">▼</span>
                    </button>
                    {isDropdownVisible &&
                      newPayment.payment_type === "bank" && (
                        <div className="absolute left-0 right-0 border border-gray-300 rounded bg-white w-full mt-1 max-h-60 overflow-y-auto z-10 shadow-lg">
                          <input
                            type="text"
                            value={inputValue}
                            onChange={handleInputChange}
                            className="border-b border-gray-300 p-2 w-full focus:ring focus:ring-blue-300"
                            placeholder={
                              isBanglaMode ? "ব্যাংক খুঁজুন" : "Search Bank"
                            }
                          />
                          <ul className="max-h-40 overflow-y-auto">
                            {filteredBanks.map((bank) => (
                              <li
                                key={bank.id}
                                onClick={() => handleSelectChange(bank.id)}
                                className={`p-2 cursor-pointer hover:bg-blue-100 ${
                                  selectedBankName === bank.account_name
                                    ? "bg-blue-200"
                                    : ""
                                }`}
                              >
                                {bank.account_name}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </div>
                </div>

                {/* Type */}
                <div className="flex items-center space-x-3">
                  <label
                    htmlFor="type"
                    className="font-medium text-gray-700 w-1/3 text-right"
                  >
                    {isBanglaMode ? "টাইপ" : "Type"}
                  </label>
                  <select
                    name="type"
                    id="type"
                    value={newPayment.type || ""}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-2 focus:ring focus:ring-blue-300 w-2/3"
                  >
                    <option value="" disabled>
                      {isBanglaMode ? "টাইপ নির্বাচন করুন" : "Select Type"}
                    </option>
                    <option value="customer">
                      {isBanglaMode ? "গ্রাহক" : "Customer"}
                    </option>
                    <option value="supplier">
                      {isBanglaMode ? "সরবরাহকারী" : "Supplier"}
                    </option>
                    <option value="payroll">
                      {isBanglaMode ? "বেতন" : "Payroll"}
                    </option>
                    <option value="loan allocation">
                      {isBanglaMode ? "ঋণ বরাদ্দ" : "Loan Allocation"}
                    </option>
                    <option value="loan payment">
                      {isBanglaMode ? "ঋণ পরিশোধ" : "Loan Payment"}
                    </option>
                  </select>
                </div>
              </div>

              {/* Second div with second half of fields */}
              <div className="flex flex-col gap-4 w-1/2">
                {/* Customer/Supplier Dropdown */}
                <div className="flex items-center space-x-3">
                  <label className="font-medium text-gray-700 w-1/3 text-right">
                    {newPayment.type === "customer"
                      ? isBanglaMode
                        ? "গ্রাহকের নাম"
                        : "Customer Name"
                      : newPayment.type === "supplier"
                      ? isBanglaMode
                        ? "সরবরাহকারীর নাম"
                        : "Supplier Name"
                      : newPayment.type === "payroll"
                      ? isBanglaMode
                        ? "বেতন নির্বাচন"
                        : "Select Payroll"
                      : newPayment.type === "loan allocation"
                      ? isBanglaMode
                        ? "ঋণ বরাদ্দ"
                        : "Loan Allocation"
                      : newPayment.type === "loan payment"
                      ? isBanglaMode
                        ? "ঋণ হিসাব"
                        : "Loan Accounts"
                      : isBanglaMode
                      ? "নাম নির্বাচন করুন"
                      : "Select Name"}
                  </label>
                  <div className="relative w-2/3">
                    <button
                      type="button"
                      onClick={() => {
                        if (newPayment.type === "customer") {
                          setIsDropdownVisibleC(!isDropdownVisibleC);
                          setIsDropdownVisibleS(false);
                          setIsDropdownVisibleP(false);
                          setIsDropdownVisibleLA(false);
                          setIsDropdownVisibleLR(false);
                        } else if (newPayment.type === "supplier") {
                          setIsDropdownVisibleS(!isDropdownVisibleS);
                          setIsDropdownVisibleC(false);
                          setIsDropdownVisibleP(false);
                          setIsDropdownVisibleLA(false);
                          setIsDropdownVisibleLR(false);
                        } else if (newPayment.type === "payroll") {
                          setIsDropdownVisibleP(!isDropdownVisibleP);
                          setIsDropdownVisibleC(false);
                          setIsDropdownVisibleS(false);
                          setIsDropdownVisibleLA(false);
                          setIsDropdownVisibleLR(false);
                        } else if (newPayment.type === "loan allocation") {
                          setIsDropdownVisibleLA(!isDropdownVisibleLA);
                          setIsDropdownVisibleC(false);
                          setIsDropdownVisibleS(false);
                          setIsDropdownVisibleP(false);
                          setIsDropdownVisibleLR(false);
                        } else if (newPayment.type === "loan payment") {
                          setIsDropdownVisibleLR(!isDropdownVisibleLR);
                          setIsDropdownVisibleC(false);
                          setIsDropdownVisibleS(false);
                          setIsDropdownVisibleP(false);
                          setIsDropdownVisibleLA(false);
                        }
                      }}
                      className="w-full border border-gray-300 rounded p-2 text-left flex justify-between items-center focus:ring focus:ring-blue-300"
                      disabled={!newPayment.type}
                    >
                      {newPayment.type === "customer"
                        ? inputValueC ||
                          (isBanglaMode
                            ? "গ্রাহক নির্বাচন করুন"
                            : "Select Customer")
                        : newPayment.type === "supplier"
                        ? inputValueS ||
                          (isBanglaMode
                            ? "সরবরাহকারী নির্বাচন করুন"
                            : "Select Supplier")
                        : newPayment.type === "payroll"
                        ? selectedPayrollName ||
                          (isBanglaMode
                            ? "বেতন নির্বাচন করুন"
                            : "Select Payroll")
                        : newPayment.type === "loan allocation"
                        ? selectedLoanName ||
                          (isBanglaMode
                            ? "ঋণ বরাদ্দ নির্বাচন করুন"
                            : "Select Loan Allocation")
                        : newPayment.type === "loan payment"
                        ? selectedLoanRepaymentName ||
                          (isBanglaMode
                            ? "ঋণ হিসাব নির্বাচন করুন"
                            : "Select Loan Account")
                        : isBanglaMode
                        ? "নাম নির্বাচন করুন"
                        : "Select Name"}
                      <span className="text-gray-500">▼</span>
                    </button>

                    {/* Due amount display */}
                    {newPayment.type === "customer" && customerDue !== "" && (
                      <div className="text-sm text-orange-600 font-semibold mt-1 pl-2">
                        {isBanglaMode ? "বর্তমান ব্যালেন্স:" : "Remaining Balance:"}{" "}
                        {isBanglaMode ? convertToBengaliNumbers(customerDue) : customerDue}
                      </div>
                    )}
                    {newPayment.type === "supplier" && supplierDue !== "" && (
                      <div className="text-sm text-orange-600 font-semibold mt-1 pl-2">
                        {isBanglaMode ? "বর্তমান ব্যালেন্স:" : "Remaining Balance:"}{" "}
                        {isBanglaMode ? convertToBengaliNumbers(supplierDue) : supplierDue}
                      </div>
                    )}
                    {newPayment.type === "payroll" && payrollAmount !== "" && (
                      <div className="text-sm text-blue-600 font-semibold mt-1 pl-2">
                        {isBanglaMode ? "বেতন পরিমাণ:" : "Payroll Amount:"}{" "}
                        {isBanglaMode ? convertToBengaliNumbers(payrollAmount) : payrollAmount}
                      </div>
                    )}
                    {newPayment.type === "loan allocation" && loanAmount !== "" && (
                      <div className="text-sm text-blue-600 font-semibold mt-1 pl-2">
                        {isBanglaMode ? "ঋণের পরিমাণ:" : "Loan Amount:"}{" "}
                        {isBanglaMode ? convertToBengaliNumbers(loanAmount) : loanAmount}
                      </div>
                    )}
                    {newPayment.type === "loan payment" && loanRepaymentAmount !== "" && (
                      <div className="text-sm text-blue-600 font-semibold mt-1 pl-2">
                        {isBanglaMode ? "পায়মেন্ট পরিমাণ:" : "Payment Amount:"}{" "}
                        {isBanglaMode ? convertToBengaliNumbers(loanRepaymentAmount) : loanRepaymentAmount}
                      </div>
                    )}

                    {/* Customer Dropdown */}
                    {isDropdownVisibleC && newPayment.type === "customer" && (
                      <div className="absolute left-0 right-0 border border-gray-300 rounded bg-white w-full mt-1 max-h-60 overflow-y-auto z-10 shadow-lg">
                        <input
                          type="text"
                          value={inputValueC}
                          onChange={handleInputChangeC}
                          className="border-b border-gray-300 p-2 w-full focus:ring focus:ring-blue-300"
                          placeholder={
                            isBanglaMode
                              ? "একজন গ্রাহক খুঁজুন"
                              : "Search a Customer"
                          }
                        />
                        <ul className="max-h-40 overflow-y-auto">
                          {filteredCustomers.map((customer) => (
                            <li
                              key={customer.id}
                              onClick={() => handleSelectChangeC(customer.id)}
                              className={`p-2 cursor-pointer hover:bg-blue-100 ${
                                selectedCustomerName ===
                                (customer.organization_name || customer.customer_organization_name || "")
                                  ? "bg-blue-200"
                                  : ""
                              }`}
                            >
                              {customer.organization_name || customer.customer_organization_name || "N/A"}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Supplier Dropdown */}
                    {isDropdownVisibleS && newPayment.type === "supplier" && (
                      <div className="absolute left-0 right-0 border border-gray-300 rounded bg-white w-full mt-1 max-h-60 overflow-y-auto z-10 shadow-lg">
                        <input
                          type="text"
                          value={inputValueS}
                          onChange={handleInputChangeS}
                          className="border-b border-gray-300 p-2 w-full focus:ring focus:ring-blue-300"
                          placeholder={
                            isBanglaMode
                              ? "একজন সরবরাহকারী খুঁজুন"
                              : "Search a Supplier"
                          }
                        />
                        <ul className="max-h-40 overflow-y-auto">
                          {filteredSuppliers.map((supplier) => (
                            <li
                              key={supplier.id}
                              onClick={() => handleSelectChangeS(supplier.id)}
                              className={`p-2 cursor-pointer hover:bg-blue-100 ${
                                selectedSupplierName ===
                                (supplier.organization_name || supplier.supplier_organization_name || "")
                                  ? "bg-blue-200"
                                  : ""
                              }`}
                            >
                              {supplier.organization_name || supplier.supplier_organization_name || "N/A"}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Payroll Dropdown */}
                    {isDropdownVisibleP && newPayment.type === "payroll" && (
                      <div className="absolute left-0 right-0 border border-gray-300 rounded bg-white w-full mt-1 max-h-60 overflow-y-auto z-10 shadow-lg">
                        <ul className="max-h-40 overflow-y-auto">
                          {payrollList.length > 0 ? (
                            payrollList.map((payroll) => {
                              // Compose display name with office name
                              const displayName = isBanglaMode
                                ? `${payroll.office_name_bn || payroll.office_name} (${getMonthNameBangla(payroll.payroll_month)}, ${convertToBengaliNumbers(payroll.payroll_year)})`
                                : `${payroll.office_name} (${payroll.payroll_month}, ${payroll.payroll_year})`;
                              return (
                                <li
                                  key={payroll.id}
                                  onClick={() => handleSelectChangeP(payroll.id)}
                                  className={`p-2 cursor-pointer hover:bg-blue-100 ${
                                    selectedPayrollName === displayName ? "bg-blue-200" : ""
                                  }`}
                                >
                                  {displayName}
                                </li>
                              );
                            })
                          ) : (
                            <li className="p-2 text-gray-500">
                              {isBanglaMode ? "কোনো অপরিশোধিত বেতন নেই" : "No unpaid payroll found"}
                            </li>
                          )}
                        </ul>
                      </div>
                    )}

                    {/* Loan Allocation Dropdown */}
                    {isDropdownVisibleLA && newPayment.type === "loan allocation" && (
                      <div className="absolute left-0 right-0 border border-gray-300 rounded bg-white w-full mt-1 max-h-60 overflow-y-auto z-10 shadow-lg">
                        <ul className="max-h-40 overflow-y-auto">
                          {loanList.length > 0 ? (
                            loanList.map((loan) => {
                              const displayName = loan.loan_number
                                ? `${loan.bank_name ? loan.bank_name : "Loan"} (${loan.loan_number})`
                                : `Loan #${loan.id}`;
                              return (
                                <li
                                  key={loan.id}
                                  onClick={() => handleSelectChangeLA(loan.id)}
                                  className={`p-2 cursor-pointer hover:bg-blue-100 ${
                                    selectedLoanName === displayName ? "bg-blue-200" : ""
                                  }`}
                                >
                                  {displayName}
                                </li>
                              );
                            })
                          ) : (
                            <li className="p-2 text-gray-500">
                              {isBanglaMode ? "কোনো ঋণ বরাদ্দ পাওয়া যায়নি" : "No loan allocation found"}
                            </li>
                          )}
                        </ul>
                      </div>
                    )}

                    {/* Loan Payment Dropdown */}
                    {isDropdownVisibleLR && newPayment.type === "loan payment" && (
                      <div className="absolute left-0 right-0 border border-gray-300 rounded bg-white w-full mt-1 max-h-60 overflow-y-auto z-10 shadow-lg">
                        <ul className="max-h-40 overflow-y-auto">
                          {loanRepaymentList.length > 0 ? (
                            loanRepaymentList.map((repayment) => {
                              const repayDate = repayment.payment_date
                                ? new Date(repayment.payment_date).toLocaleDateString(isBanglaMode ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
                                : "";
                              const displayName = repayment.loan_number
                                ? `${repayDate ? repayDate + " - " : ""}${repayment.bank_name ? repayment.bank_name : "Loan"} (${repayment.loan_number})`
                                : `Repayment #${repayment.id}`;
                              return (
                                <li
                                  key={repayment.id}
                                  onClick={() => handleSelectChangeLR(repayment.id)}
                                  className={`p-2 cursor-pointer hover:bg-blue-100 ${
                                    selectedLoanRepaymentName === displayName ? "bg-blue-200" : ""
                                  }`}
                                >
                                  {displayName}
                                </li>
                              );
                            })
                          ) : (
                            <li className="p-2 text-gray-500">
                              {isBanglaMode ? "কোনো অপরিশোধিত ঋণ পাওয়া যায়নি" : "No unpaid loan repayment found"}
                            </li>
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {/* Payment Date */}
                <div className="flex items-center space-x-3">
                  <label
                    htmlFor="payment_date"
                    className="font-medium text-gray-700 w-1/3 text-right"
                  >
                    {isBanglaMode ? "পেমেন্ট তারিখ/সময়" : "Payment Date/Time"}
                  </label>
                  <input
                    type="datetime-local"
                    name="payment_date"
                    id="payment_date"
                    value={
                      newPayment.payment_date ||
                      new Date().toISOString().split("T")[0]
                    }
                    onChange={(e) => {
                      handleChange(e);
                      e.target.blur(); // closes the picker
                    }}
                    className="border border-gray-300 rounded p-2 focus:ring focus:ring-blue-300 w-2/3"
                    placeholder="Enter Payment date and time"
                  />
                </div>

                {/* Payment Amount */}
                <div className="flex items-center space-x-3">
                  <label
                    htmlFor="payment_amount"
                    className="font-medium text-gray-700 w-1/3 text-right"
                  >
                    {isBanglaMode ? "পেমেন্ট পরিমাণ" : "Payment Amount"}
                  </label>
                  <MultiLangNumberInput
                    name="payment_amount"
                    placeholder={
                      isBanglaMode ? "পেমেন্ট পরিমাণ" : "Payment Amount"
                    }
                    value={newPayment.payment_amount || ""}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-2 focus:ring focus:ring-blue-300 w-2/3"
                    allowDecimals={true}
                    allowNegative={false}
                    enabledLanguages={['bn', 'en']}
                    preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                  />
                </div>

                {/* Description */}
                <div className="flex items-start space-x-3">
                  <label
                    htmlFor="description"
                    className="font-medium text-gray-700 w-1/3 text-right pt-2"
                  >
                    {isBanglaMode ? "বিবরণ" : "Description"}
                  </label>
                  <textarea
                    name="description"
                    id="description"
                    placeholder={isBanglaMode ? "বিবরণ" : "Description"}
                    value={newPayment.description || ""}
                    onChange={handleChange}
                    className="border border-gray-300 rounded p-2 focus:ring focus:ring-blue-300 w-2/3"
                    rows="3"
                  />
                </div>
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => {
                        resetModalFields();
                        setIsModalOpen(false);
                      }}                
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button
                onClick={handleSavePayment}
                className="bg-green-500 text-white px-4 py-2 rounded"
                disabled={loading}
              >
                {loading
                  ? isBanglaMode
                    ? "সংরক্ষণ করা হচ্ছে..."
                    : "Saving..."
                  : isAdding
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
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default Payment;