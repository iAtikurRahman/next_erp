"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import ErpHeader from "../../_components/ErpHeader";
import ErpSidebar from "../../_components/ErpSidebar";
import CompanyHeader from "../../_components/CompanyHeader";
import Select from "react-select";
import MultiLangNumberInput from "../../_components/MultiLangNumberInput";
import { useModulePermissions } from "../../_components/PermissionsContext";
const AddSupplier = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [filters, setFilters] = useState({
    supplier_organization_name: "",
    ownerName: "",
    phone: "",
    area_id: "",
  });
  const [newSupplier, setNewSupplier] = useState({
    supplier_organization_name: "",
    owner_name: "",
    supplier_image: "",
    phone: "",
    alternative_phone: "",
    initial_balance: "",
    address: "",
    area_id: "",
    nid_number: "",
    nid_picture: "",
    special_note: "",
    updated_by: "",
    created_by: "",
    supplier_type: "",
  });

  // States for sidebar collapse and dark mode
  const [editSupplierId, setEditSupplierId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("supplier_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("supplier_page");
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
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("supplier", "");
  const [userid, setUserId] = useState("");
  const [areaInfo, setAreaInfo] = useState([]);

  const supplierTypeOptions = [
    { value: 'Raw Material', label: isBanglaMode ? 'কাঁচামাল' : 'Raw Material' },
    { value: 'Packaging', label: isBanglaMode ? 'প্যাকেজিং' : 'Packaging' },
    { value: 'Machinery', label: isBanglaMode ? 'যন্ত্রপাতি' : 'Machinery' },
    { value: 'Service', label: isBanglaMode ? 'সেবা' : 'Service' },
    { value: 'Chemical', label: isBanglaMode ? 'রাসায়নিক' : 'Chemical' },
    { value: 'Others', label: isBanglaMode ? 'অন্যান্য' : 'Others' },
  ];
  
  // State to track if component is mounted (client-side)
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // Run only in the client
    setIsMounted(true);
    
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
  }, []);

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
      fetchSuppliers(token, currentPage);
      fetchAllAreaInfo(token);
    }
  }, [token, currentPage, filters]);
  const fetchAllAreaInfo = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/customer/area_info", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.data)) {
        setAreaInfo(response.data.data); // Corrected setCustomers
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
  const fetchSuppliers = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/supplier", {
        params: {
          page: currentPage,
          org_name: filters.supplier_organization_name,
          name: filters.ownerName,
          phone: filters.phone,
          area_id: filters.area_id,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data && Array.isArray(response.data.suppliers)) {
        setSuppliers(response.data.suppliers); // Corrected setCustomers
        setTotalPages(Math.ceil((response.data.total || 0) / 10));
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching suppliers:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch suppliers");
    } finally {
      setLoading(false);
    }
  };

  const handleAddSupplier = () => {
    setNewSupplier({
      supplier_organization_name: "",
      owner_name: "",
      supplier_image: "",
      phone: "",
      alternative_phone: "",
      initial_balance: "",
      address: "",
      area_id: "",
      nid_number: "",
      nid_picture: "",
      special_note: "",
      updated_by: "",
      created_by: "",
      supplier_type: "",
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  // const handleChange = (e) => {
  //   const { name, value, files } = e.target;
  //   setNewSupplier((prevState) => ({
  //     ...prevState,
  //     [name]: files ? files[0] : value, // Use the file object if `files` exists
  //   }));
  // };
  const handleChange = (e, fieldName) => {
    if (e && e.target) {
      // For normal input fields (text, file, etc.)
      const { name, value, files } = e.target;
      setNewSupplier((prevState) => ({
        ...prevState,
        [name]: files ? files[0] : value,
      }));
    } else if (e && (e.value !== undefined || e.label !== undefined)) {
      // For react-select dropdowns
      setNewSupplier((prevState) => ({
        ...prevState,
        [fieldName]: e.value,
      }));
    }
  };

  const handleSaveSupplier = async () => {
    if (!newSupplier.owner_name || !newSupplier.supplier_organization_name) {
      setFeedbackMessage("Supplier Name and Supplier ID are required.");
      return;
    }
    if (!newSupplier.supplier_type) {
      setFeedbackMessage(isBanglaMode ? "সরবরাহকারী ধরন আবশ্যক।" : "Supplier Type is required.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append(
        "supplier_organization_name",
        newSupplier.supplier_organization_name
      );
      formData.append("owner_name", newSupplier.owner_name);
      formData.append("phone", newSupplier.phone);
      formData.append("alternative_phone", newSupplier.alternative_phone);
      formData.append("initial_balance", newSupplier.initial_balance);
      formData.append("address", newSupplier.address);
      formData.append("area_id", newSupplier.area_id);
      formData.append("nid_number", newSupplier.nid_number);
      formData.append("special_note", newSupplier.special_note);
      formData.append("supplier_type", newSupplier.supplier_type);

      // Check if an image is included
      if (newSupplier.supplier_image) {
        formData.append("supplier_image", newSupplier.supplier_image);
      }

      if (newSupplier.nid_picture) {
        formData.append("nid_picture", newSupplier.nid_picture);
      }

      const url = isAdding
        ? "/api/auth/supplier"
        : `/api/auth/supplier?id=${editSupplierId}`;
      const method = isAdding ? "post" : "put";

      if (method == "post") {
        formData.append("created_by", userid);
      } else {
        formData.append("updated_by", userid);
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
        await fetchSuppliers(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(
          isAdding
            ? "Supplier added successfully!"
            : "Supplier updated successfully!"
        );
        setIsModalOpen(false);
        setEditSupplierId(null);
        setIsAdding(false);
      } else {
        window.alert(`Data not inserted successfully.`);
      }
    } catch (error) {
      console.error("Error saving customer:", error);
      setFeedbackMessage(
        `Failed to save customer: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSupplier = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;

    setLoading(true);
    try {
      await axios.delete(`/api/auth/supplier?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // Refetch products to ensure latest data
      await fetchSuppliers(token, currentPage);
      setFeedbackMessage("Customer deleted successfully.");
    } catch (error) {
      setFeedbackMessage(
        `Failed to delete customer: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEditSupplier = (customer) => {
    setNewSupplier({
      supplier_organization_name: customer.supplier_organization_name || "",
      owner_name: customer.owner_name || "",
      supplier_image: customer.supplier_image || "",
      phone: customer.phone || "",
      alternative_phone: customer.alternative_phone || "",
      initial_balance: customer.initial_balance || "", // Explicitly set initial_balance
      address: customer.address || "",
      area_id: customer.area_id || "",
      nid_number: customer.nid_number || "",
      nid_picture: customer.nid_picture || "",
      special_note: customer.special_note || "",
      updated_by: customer.updated_by || "",
      created_by: customer.created_by || "",
      supplier_type: customer.supplier_type || "",
    });
    setEditSupplierId(customer.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prevFilters) => ({
      ...prevFilters,
      [name]: value,
    }));
    setCurrentPage(1);
  };

  const filteredSupplier = suppliers.filter((supplier) => {
    const { ownerName, supplier_organization_name, phone, area_id } = filters;
    return (
      (!ownerName ||
        supplier.owner_name?.toLowerCase().includes(ownerName.toLowerCase())) &&
      (!supplier_organization_name ||
        supplier.supplier_organization_name
          ?.toLowerCase()
          .includes(supplier_organization_name.toLowerCase())) &&
      (!phone || supplier.phone?.toString().includes(phone)) &&
      (!area_id || supplier.area_id?.toString().includes(area_id))
    );
  });

  const handlePageChange = (page) => {
    sessionStorage.setItem("supplier_page", page);
    setCurrentPage(page);
    fetchSuppliers(token, page);
  };

  // PDF Print Function - Updated to fetch all data like production stock
  const handlePrintPDF = async () => {
    if (!isMounted || typeof window === 'undefined') return;

    try {
      setFeedbackMessage("Preparing PDF data...");
      
      // Check if any filters are applied
      const hasFilters = filters.ownerName || filters.supplier_organization_name || filters.phone || filters.area_id;
      
      let allSuppliers = [];
      
      if (hasFilters) {
        // If filters are applied, use filtered data from current view
        setFeedbackMessage("Using filtered data for PDF...");
        allSuppliers = filteredSupplier;
      } else {
        // If no filters, fetch all data for PDF generation (like production stock module)
        try {
          setFeedbackMessage("Fetching all supplier data for PDF...");
          
          // First, get the total count by fetching page 1
          const initialResponse = await axios.get("/api/auth/supplier", {
            params: { page: 1 },
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (initialResponse.data && Array.isArray(initialResponse.data.suppliers)) {
            const totalCount = initialResponse.data.suppliers[0]?.total || initialResponse.data.suppliers.length;
            const totalPages = Math.ceil(totalCount / 10);
            
            setFeedbackMessage(`Found ${totalCount} total suppliers, fetching all ${totalPages} pages...`);
            
            // Start with first page data
            allSuppliers = [...initialResponse.data.suppliers];
            
            // Fetch remaining pages if there are more than 1 page
            if (totalPages > 1) {
              const fetchPromises = [];
              
              for (let page = 2; page <= totalPages; page++) {
                fetchPromises.push(
                  axios.get("/api/auth/supplier", {
                    params: { page: page },
                    headers: {
                      Authorization: `Bearer ${token}`,
                    },
                  })
                );
              }
              
              // Execute all page requests in parallel
              const pageResponses = await Promise.all(fetchPromises);
              
              // Combine all page results
              pageResponses.forEach((response) => {
                if (response.data && Array.isArray(response.data.suppliers)) {
                  allSuppliers = [...allSuppliers, ...response.data.suppliers];
                }
              });
            }
            
            setFeedbackMessage(`Loaded ${allSuppliers.length} suppliers for PDF generation...`);
          } else {
            console.warn("Unexpected response format for PDF data");
            allSuppliers = filteredSupplier; // Fallback to current filtered suppliers
          }
        } catch (error) {
          console.error("Error fetching all suppliers for PDF:", error);
          setFeedbackMessage("Using current page data for PDF...");
          allSuppliers = filteredSupplier; // Fallback to current filtered suppliers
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
      const selectedAreaName =
        areaInfo.find(
          (area) =>
            String(area.area_id || area.id) === String(filters.area_id)
        )
          ?.name || "";

      // Create PDF content element
      const pdfElement = document.createElement("div");
      pdfElement.style.width = "200mm";
      pdfElement.style.padding = "5px 20px 20px 20px";
      pdfElement.style.fontFamily = "Arial, sans-serif";
      pdfElement.style.backgroundColor = "white";

      pdfElement.innerHTML = `

      <!-- Company Header Container -->
      <div id="company-header-container" style="margin-bottom: 15px;"></div>

      <!-- Data Table -->
      <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 20px;">
        <thead>
          <tr style="background-color: #f5f5f5;">
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 8%;">
              ${isBanglaMode ? "ক্রমিক" : "SL"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 25%;">
              ${isBanglaMode ? "মালিকের নাম" : "Owner Name"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 15%;">
              ${isBanglaMode ? "ফোন" : "Phone"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 20%;">
              ${isBanglaMode ? "এলাকা" : "Area"}
            </th>
            <th style="padding: 6px 4px; text-align: right; border: 1px solid #ddd; font-weight: bold; width: 17%;">
              ${isBanglaMode ? "বাকি ব্যালেন্স" : "Remaining Balance"}
            </th>
            <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold; width: 15%;">
              ${isBanglaMode ? "ঠিকানা" : "Address"}
            </th>
          </tr>
        </thead>
        <tbody>
          ${allSuppliers
            .map(
              (supplier, index) => `
              <tr style="${
                index % 2 === 0 ? "background-color: #fafafa;" : ""
              }">
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: center;">
                  ${isBanglaMode ? convertToBengaliNumbers(index + 1) : index + 1}
                </td>
                <td style="padding: 6px 4px; border: 1px solid #ddd;">
                  ${supplier?.owner_name || (isBanglaMode ? "অনুপলব্ধ" : "N/A")}
                </td>
                <td style="padding: 6px 4px; border: 1px solid #ddd;">
                  ${isBanglaMode 
                    ? convertToBengaliNumbers(supplier?.phone || "অনুপলব্ধ")
                    : (supplier?.phone || "N/A")
                  }
                </td>
                <td style="padding: 6px 4px; border: 1px solid #ddd;">
                  ${supplier?.area_name || (isBanglaMode ? "অনুপলব্ধ" : "N/A")}
                </td>
                <td style="padding: 6px 4px; border: 1px solid #ddd; text-align: right;">
                  ${isBanglaMode 
                    ? convertToBengaliNumbers(parseFloat(supplier?.remaining_balance || 0).toLocaleString())
                    : parseFloat(supplier?.remaining_balance || 0).toLocaleString()
                  }
                </td>
                <td style="padding: 6px 4px; border: 1px solid #ddd;">
                  ${supplier?.address || (isBanglaMode ? "অনুপলব্ধ" : "N/A")}
                </td>
              </tr>
            `
            )
            .join("")}
        </tbody>
        <tfoot>
          <tr style="background-color: #e9e9e9; font-weight: bold;">
            <td colspan="4" style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">
              ${isBanglaMode ? "মোট" : "TOTAL"}
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">
              ${isBanglaMode 
                ? convertToBengaliNumbers(allSuppliers
                    .reduce(
                      (sum, supplier) => sum + parseFloat(supplier?.remaining_balance || 0),
                      0
                    )
                    .toLocaleString())
                : allSuppliers
                    .reduce(
                      (sum, supplier) => sum + parseFloat(supplier?.remaining_balance || 0),
                      0
                    )
                    .toLocaleString()
              }
            </td>
            <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center;">
              ${isBanglaMode ? "সংখ্যাঃ" : "Count:"} ${isBanglaMode ? convertToBengaliNumbers(allSuppliers.length) : allSuppliers.length}
            </td>
          </tr>
        </tfoot>
      </table>

      <!-- Summary Statistics -->
      <div style="display: flex; justify-content: space-between; margin: 20px 0; font-size: 10px;">
        <div style="width: 48%; padding: 10px; background-color: #f8f9fa; border: 1px solid #dee2e6;">
          <h4 style="margin: 0 0 8px 0; font-size: 11px; color: #333;">
            ${isBanglaMode ? "পরিসংখ্যান" : "Statistics"}
          </h4>
          <p style="margin: 2px 0;"><strong>${
            isBanglaMode ? "মোট সরবরাহকারী:" : "Total Suppliers:"
          }</strong> ${isBanglaMode ? convertToBengaliNumbers(allSuppliers.length) : allSuppliers.length}</p>
          <p style="margin: 2px 0;"><strong>${
            isBanglaMode ? "মোট বাকি ব্যালেন্স:" : "Total Remaining Balance:"
          }</strong> ${isBanglaMode 
            ? convertToBengaliNumbers(allSuppliers
                .reduce((sum, supplier) => sum + parseFloat(supplier?.remaining_balance || 0), 0)
                .toLocaleString())
            : allSuppliers
                .reduce((sum, supplier) => sum + parseFloat(supplier?.remaining_balance || 0), 0)
                .toLocaleString()
          }</p>
          <p style="margin: 2px 0;"><strong>${
            isBanglaMode ? "গড় ব্যালেন্স:" : "Average Balance:"
          }</strong> ${
        allSuppliers.length > 0
          ? isBanglaMode 
            ? convertToBengaliNumbers((
              allSuppliers.reduce(
                (sum, supplier) => sum + parseFloat(supplier?.remaining_balance || 0),
                0
              ) / allSuppliers.length
            ).toFixed(2))
            : (
              allSuppliers.reduce(
                (sum, supplier) => sum + parseFloat(supplier?.remaining_balance || 0),
                0
              ) / allSuppliers.length
            ).toFixed(2)
          : (isBanglaMode ? "০" : "0")
      }</p>
        </div>
        <div style="width: 48%; padding: 10px; background-color: #f8f9fa; border: 1px solid #dee2e6;">
          <h4 style="margin: 0 0 8px 0; font-size: 11px; color: #333;">
            ${isBanglaMode ? "রিপোর্ট তথ্য" : "Report Information"}
          </h4>
          <p style="margin: 2px 0;"><strong>${
            isBanglaMode ? "রিপোর্ট তৈরি:" : "Report Generated:"
          }</strong> ${formattedDate}</p>
          <p style="margin: 2px 0;"><strong>${
            isBanglaMode ? "সময়:" : "Time:"
          }</strong> ${formattedTime}</p>
          <p style="margin: 2px 0;"><strong>${
            isBanglaMode ? "ডেটা স্ট্যাটাস:" : "Data Status:"
          }</strong> ${isBanglaMode ? "সক্রিয়" : "Active"}</p>
        </div>
      </div>

      <!-- Footer Section -->
      <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd;">
        <div>
          <p style="margin: 0; font-weight: bold;">
            ${isBanglaMode ? "মোট রেকর্ড:" : "Total Records:"} ${
        isBanglaMode ? convertToBengaliNumbers(allSuppliers.length) : allSuppliers.length
      } ${isBanglaMode ? "(সম্পূর্ণ ডেটা)" : "(Complete Data)"}
          </p>
        </div>
        <div>
          <p style="margin: 0;">
            ${isBanglaMode ? "প্রিন্ট তারিখ:" : "Print Date:"} ${formattedDate}
          </p>
        </div>
      </div>

      <!-- Applied Filters Section (if any) -->
      ${hasFilters
          ? `
        <div style="margin-top: 15px; padding: 10px; background-color: #f9f9f9; border: 1px solid #ddd; font-size: 9px;">
          <p style="margin: 0 0 5px 0; font-weight: bold;">${
            isBanglaMode ? "প্রয়োগকৃত ফিল্টার:" : "Applied Filters:"
          }</p>
          ${
            filters.ownerName
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "মালিকের নাম:" : "Owner Name:"
                } ${filters.ownerName}</p>`
              : ""
          }
          ${
            filters.supplier_organization_name
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "প্রতিষ্ঠানের নাম:" : "Organization Name:"
                } ${filters.supplier_organization_name}</p>`
              : ""
          }
          ${
            filters.phone
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "ফোন:" : "Phone:"
                } ${filters.phone}</p>`
              : ""
          }
          ${
            filters.area_id
              ? `<p style="margin: 2px 0;">${
                  isBanglaMode ? "এলাকার নাম:" : "Area Name:"
                } ${selectedAreaName || filters.area_id}</p>`
              : ""
          }
        </div>
      `
          : ""
      }
    `;

      // Append to body temporarily for rendering
      document.body.appendChild(pdfElement);

      // Create a temporary container to render CompanyHeader component
      const tempContainer = document.createElement('div');
      tempContainer.style.position = 'absolute';
      tempContainer.style.left = '-9999px';
      tempContainer.style.top = '-9999px';
      document.body.appendChild(tempContainer);

      // Render CompanyHeader component
      const { createRoot } = await import('react-dom/client');
      const root = createRoot(tempContainer);
      
      const headerElement = React.createElement(CompanyHeader, {
        title: isBanglaMode ? "সরবরাহকারী তালিকা" : "Supplier List",
      });
      
      root.render(headerElement);
      
      // Wait for the component to load data
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Copy the rendered HTML to PDF
      const headerContainer = pdfElement.querySelector('#company-header-container');
      if (headerContainer && tempContainer.innerHTML) {
        headerContainer.innerHTML = tempContainer.innerHTML;
      }
      
      // Clean up
      root.unmount();
      document.body.removeChild(tempContainer);

      // PDF generation options
      const opt = {
        margin: [0.5, 0.3, 0.5, 0.3],
        filename: `supplier-list-${currentDate.getFullYear()}-${String(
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
        `✅ PDF generated successfully with ${allSuppliers.length} suppliers!${hasFilters ? " (Filtered data)" : " (All data)"}`
      );
    } catch (error) {
      console.error("❌ Error generating PDF:", error);
      setFeedbackMessage("❌ Failed to generate PDF. Please try again.");
    }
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
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "সরবরাহকারী ব্যবস্থাপনা" : "Supplier Management"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-center mb-6 w-11/12 max-w-7xl">
          <input
            type="text"
            name="ownerName"
            placeholder={
              isBanglaMode
                ? "মালিকের নাম দ্বারা ফিল্টার করুন"
                : "Filter by Owner Name"
            }
            value={filters.ownerName}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="text"
            name="supplier_organization_name"
            placeholder={
              isBanglaMode
                ? "প্রতিষ্ঠানের নাম দ্বারা ফিল্টার করুন"
                : "Filter by Organization Name"
            }
            value={filters.supplier_organization_name}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          <input
            type="text"
            name="phone"
            placeholder={
              isBanglaMode
                ? "ফোন নম্বর দ্বারা ফিল্টার করুন"
                : "Filter by Phone"
            }
            value={filters.phone}
            onChange={handleFilterChange}
            className="border border-gray-300 rounded p-2 flex-grow h-10 min-w-[120px]"
          />
          
          {/* Print PDF Button */}
          <button
            onClick={handlePrintPDF}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
            disabled={filteredSupplier.length === 0}
            title={
              (filters.ownerName || filters.supplier_organization_name || filters.phone || filters.area_id)
                ? (isBanglaMode ? "ফিল্টারকৃত ডেটা প্রিন্ট করুন" : "Print Filtered Data")
                : (isBanglaMode ? "সকল ডেটা প্রিন্ট করুন" : "Print All Data")
            }
          >
            {isBanglaMode ? "প্রিন্ট" : "Print"}
          </button>
          
          {canAdd && <button
            onClick={handleAddSupplier}
            className="bg-blue-500 text-white px-4 py-2 rounded h-10 whitespace-nowrap"
          >
            {isBanglaMode ? "সরবরাহকারী যোগ করুন" : "Add Supplier"}
          </button>}
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : (
          <div className="w-11/12 max-w-7xl overflow-x-auto">
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "ফোন" : "Phone"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বাকি ব্যালেন্স" : "Remaining Balance"}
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
                {filteredSupplier.map((customer, index) => (
                  <tr key={index} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4 text-left">
                      {customer?.supplier_organization_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {customer?.owner_name || "N/A"}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(customer?.phone || "N/A")
                        : (customer?.phone || "N/A")
                      }
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode 
                        ? convertToBengaliNumbers(Number(customer?.remaining_balance || 0).toLocaleString())
                        : Number(customer?.remaining_balance || 0).toLocaleString()
                      }
                    </td>
                    <td className="py-2 px-4 text-center">{customer?.created_by_name || "N/A"}</td>
                    {/* <td className="py-2 px-4 text-center">
                      <button
                        onClick={() => handleEditSupplier(customer)}
                        className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
                      >
                        {isBanglaMode ? "আপডেট" : "Update"}
                      </button>
                      <button
                        onClick={() => handleDeleteSupplier(customer.id)}
                        className="bg-red-500 text-white px-2 py-1 rounded"
                      >
                        {isBanglaMode ? "মুছুন" : "Delete"}
                      </button>
                    </td> */}


                     <td className="py-2 px-4 text-right">
                      <div className="flex justify-center space-x-2">
                        {canEdit && <button
                          onClick={() => handleEditSupplier(customer)}
                          title="Update"
                          className="p-1 text-yellow-600 rounded hover:bg-yellow-100"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                          </svg>
                        </button>}
                        {canDelete && <button
                          onClick={() => handleDeleteSupplier(customer.id)}
                          title="Delete"
                          className="p-1 text-red-600 rounded hover:bg-red-100"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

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

      {isModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-6xl max-h-[95vh] overflow-y-auto relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-2 right-4 text-red-600 hover:text-gray-700"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-6 text-center">
              {isAdding
                ? isBanglaMode
                  ? "সরবরাহকারী যোগ করুন"
                  : "Add Supplier"
                : isBanglaMode
                ? "সরবরাহকারী সম্পাদনা করুন"
                : "Edit Supplier"}
            </h2>

            <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "প্রতিষ্ঠানের নাম" : "Organization Name"}
                  </label>
                  <div className="w-2/3">
                    <input
                      type="text"
                      name="supplier_organization_name"
                      placeholder={
                        isBanglaMode
                          ? "সরবরাহকারীর প্রতিষ্ঠানের নাম"
                          : "Supplier Organization Name"
                      }
                      value={newSupplier.supplier_organization_name}
                      onChange={handleChange}
                      className="border border-gray-300 rounded p-2 w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                  </label>
                  <div className="w-2/3">
                    <input
                      type="text"
                      name="owner_name"
                      placeholder={isBanglaMode ? "মালিকের নাম" : "Owner Name"}
                      value={newSupplier.owner_name}
                      onChange={handleChange}
                      className="border border-gray-300 rounded p-2 w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "ফোন" : "Phone"}
                  </label>
                  <div className="w-2/3">
                    <input
                      type="text"
                      name="phone"
                      placeholder={isBanglaMode ? "ফোন" : "Phone"}
                      value={newSupplier.phone}
                      onChange={handleChange}
                      className="border border-gray-300 rounded p-2 w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "বিকল্প ফোন" : "Alternative Phone"}
                  </label>
                  <div className="w-2/3">
                    <input
                      type="text"
                      name="alternative_phone"
                      placeholder={
                        isBanglaMode ? "বিকল্প ফোন" : "Alternative Phone"
                      }
                      value={newSupplier.alternative_phone}
                      onChange={handleChange}
                      className="border border-gray-300 rounded p-2 w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "প্রাথমিক ব্যালেন্স" : "Initial Balance"}
                  </label>
                  <div className="w-2/3">
                    <MultiLangNumberInput
                      name="initial_balance"
                      placeholder={
                        isBanglaMode ? "প্রাথমিক ব্যালেন্স" : "Initial Balance"
                      }
                      value={newSupplier.initial_balance}
                      onChange={handleChange}
                      className="border border-gray-300 rounded p-2 w-full"
                      allowDecimals={true}
                      allowNegative={false}
                      enabledLanguages={['bn', 'en']}
                      preferredLanguages={isBanglaMode ? ['bn'] : ['en']}
                    />
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-4">
                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "সরবরাহকারী ধরন" : "Supplier Type"}:{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="w-2/3">
                    <Select
                      value={
                        newSupplier.supplier_type
                          ? supplierTypeOptions.find(
                              (opt) => opt.value === newSupplier.supplier_type
                            )
                          : null
                      }
                      onChange={(e) => handleChange(e, "supplier_type")}
                      options={supplierTypeOptions}
                      placeholder={isBanglaMode ? "সরবরাহকারী ধরন নির্বাচন করুন" : "Select Supplier Type"}
                      isClearable
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "ঠিকানা" : "Address"}
                  </label>
                  <div className="w-2/3">
                    <input
                      type="text"
                      name="address"
                      placeholder={isBanglaMode ? "ঠিকানা" : "Address"}
                      value={newSupplier.address}
                      onChange={handleChange}
                      className="border border-gray-300 rounded p-2 w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "এলাকা" : "Area"}:{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="w-2/3">
                    {loading ? (
                      <div className="w-full text-center">
                        {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
                      </div>
                    ) : (
                      <Select
                        value={
                          newSupplier.area_id
                            ? areaInfo
                                .map((area) => ({
                                  value: area.area_id,
                                  label: area.name,
                                }))
                                .find(
                                  (option) =>
                                    option.value === newSupplier.area_id
                                )
                            : null
                        }
                        onChange={(selectedOption) =>
                          handleChange(selectedOption, "area_id")
                        }
                        options={areaInfo.map((area) => ({
                          value: area.area_id,
                          label: area.name,
                        }))}
                        isSearchable={true}
                        className="w-full text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        classNamePrefix="select"
                        placeholder={
                          isBanglaMode ? "এলাকা নির্বাচন করুন" : "Select Area"
                        }
                      />
                    )}
                  </div>
                </div>

                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "এনআইডি নম্বর" : "NID Number"}
                  </label>
                  <div className="w-2/3">
                    <input
                      type="number"
                      name="nid_number"
                      placeholder={isBanglaMode ? "এনআইডি নম্বর" : "NID Number"}
                      value={newSupplier.nid_number}
                      onChange={handleChange}
                      className="border border-gray-300 rounded p-2 w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <label className="w-1/3 text-right pr-2">
                    {isBanglaMode ? "বিশেষ মন্তব্য" : "Special Note"}
                  </label>
                  <div className="w-2/3">
                    <input
                      type="text"
                      name="special_note"
                      placeholder={
                        isBanglaMode ? "বিশেষ মন্তব্য" : "Special Note"
                      }
                      value={newSupplier.special_note}
                      onChange={handleChange}
                      className="border border-gray-300 rounded p-2 w-full"
                    />
                  </div>
                </div>
              </div>
            </form>

            {/* Buttons */}
            <div className="flex justify-end mt-6 space-x-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                {isBanglaMode ? "বাতিল করুন" : "Cancel"}
              </button>
              <button
                onClick={handleSaveSupplier}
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
          </div>
        </div>
      )}
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default AddSupplier;
