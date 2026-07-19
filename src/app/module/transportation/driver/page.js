'use client';
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import ErpHeader from '../../../_components/ErpHeader';
import ErpSidebar from '../../../_components/ErpSidebar';
import { useModulePermissions } from '../../../_components/PermissionsContext';

const Driver = () => {
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState({
    customerOrganizationName: '',
    ownerName: '',
    phone: '',
    customerType: ''
  });
  const [newCustomer, setNewCustomer] = useState({
    customer_id: '',
    customer_organization_name: '',
    owner_name: '',
    customer_image: '',
    phone: '',
    alternative_phone: '',
    official_phone: '',
    address: '',
    area_id: '',
    nid_number: '',
    nid_picture: '',
    customer_type: '',
    special_note: '',
    credit_limit: '',
    updated_by: '',
    created_by: '',
    updated_at: '',
    created_at: ''
  });
  // States for sidebar collapse and dark mode
  const [editCustomerId, setEditCustomerId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = parseInt(sessionStorage.getItem("transportation_driver_page") || "1", 10);
      if (saved > 1) {
        sessionStorage.removeItem("transportation_driver_page");
        return saved;
      }
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions('transportation', 'driver');

  useEffect(() => {
    // Run only in the client
    const savedBarMode = localStorage.getItem('isBarMode') === 'true';
    const savedBanglaMode = localStorage.getItem('isBanglaMode') === 'true';
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  // Fetch the token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get('/api/auth/token');
        if (response.data && response.data.token) {
          setToken(response.data.token);
        } else {
          throw new Error('Token not found in response');
        }
      } catch (error) {
        setFeedbackMessage(`Failed to retrieve authentication token: ${error.message}`);
      }
    };

    fetchToken();
  }, []);

  useEffect(() => {
    if (token && currentPage) {
      fetchCustomers(token, currentPage);
    }
  }, [token, currentPage]);
  
  const fetchCustomers = async (token, currentPage) => {
    setLoading(true);
    try {
      const response = await axios.get('/api/auth/customer', {
        params: { page: currentPage },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
  
      if (response.data && Array.isArray(response.data.customers)) {
        setCustomers(response.data.customers); // Corrected setCustomers
        setTotalPages(Math.ceil(response.data.customers[0]?.total / 10)); // Use response.data.total
      } else {
        console.warn('Unexpected response format:', response.data);
      }
    } catch (error) {
      console.error('Error fetching customers:', error.response || error.message);
      setFeedbackMessage('Failed to fetch customers');
    } finally {
      setLoading(false);
    }
  };
  
  

  const handleAddCustomer = () => {
    setNewCustomer({
      customer_id: '',
      customer_organization_name: '',
      owner_name: '',
      customer_image: '',
      phone: '',
      alternative_phone: '',
      official_phone: '',
      address: '',
      area_id: '',
      nid_number: '',
      nid_picture: '',
      customer_type: '',
      special_note: '',
      credit_limit: '',
      updated_by: '',
      created_by: '',
      updated_at: '',
      created_at: ''
    });
    setIsAdding(true);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setNewCustomer((prevState) => ({
      ...prevState,
      [name]: files ? files[0] : value, // Use the file object if `files` exists
    }));
  };
  

  const handleSaveCustomer = async () => {
    if (!newCustomer.owner_name || !newCustomer.customer_id) {
      setFeedbackMessage('Product Name and Product ID are required.');
      return;
    }
  
    setLoading(true);
  
    try {
      const formData = new FormData();
      formData.append('customer_id', newCustomer.customer_id);
      formData.append('customer_organization_name', newCustomer.customer_organization_name);
      formData.append('owner_name', newCustomer.owner_name);
      formData.append('phone', newCustomer.phone);
      formData.append('alternative_phone', newCustomer.alternative_phone);
      formData.append('address', newCustomer.address);
      formData.append('area_id', newCustomer.area_id);
      formData.append('nid_number', newCustomer.nid_number);
      formData.append('customer_type', newCustomer.customer_type);
      formData.append('special_note', newCustomer.special_note);
      formData.append('credit_limit', newCustomer.credit_limit);
      formData.append('updated_by', newCustomer.updated_by);
      formData.append('created_by', newCustomer.created_by);
  
      // Check if an image is included
      if (newCustomer.customer_image) {
        formData.append('customer_image', newCustomer.customer_image);
      }

      if (newCustomer.nid_picture) {
        formData.append('nid_picture', newCustomer.nid_picture);
      }

      const url = isAdding ? '/api/auth/customer' : `/api/auth/customer?id=${editCustomerId}`;
      const method = isAdding ? 'post' : 'put';
  
      const resResult = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
        data: formData,
      });

      if (resResult.status === 200 && resResult.data.success === true) {
        // Refetch products and reset state
        await fetchCustomers(token, isAdding ? 1 : currentPage);
        setFeedbackMessage(isAdding ? 'Customer added successfully!' : 'Customer updated successfully!');
      setIsModalOpen(false);
      setEditCustomerId(null);
      setIsAdding(false);
      } else {
        window.alert(`Data not inserted successfully.`);
      }         
    } catch (error) {
      console.error('Error saving customer:', error);
      setFeedbackMessage(`Failed to save customer: ${error.response?.data?.message || 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };
  

  const handleDeleteCustomer = async (id) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
  
    setLoading(true);
    try {
      await axios.delete(`/api/auth/customer?id=${id}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      // Refetch products to ensure latest data
      await fetchCustomers(token,currentPage);
      setFeedbackMessage('Customer deleted successfully.');
    } catch (error) {
      setFeedbackMessage(`Failed to delete customer: ${error.response?.data?.message || 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };
  

  const handleEditCustomer = (customer) => {
    setNewCustomer(customer);
    setEditCustomerId(customer.id);
    setIsAdding(false);
    setIsModalOpen(true);
  };  

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const filteredCustomers = customers.filter((customer) => {
    const { ownerNameName, customer_organization_name, customer_type, credit_limit } = filters;
    return (
      (!ownerNameName || customer.ownerNameName.toLowerCase().includes(ownerNameName.toLowerCase())) &&
      (!customer_organization_name || customer.customer_organization_name === customer_organization_name) &&
      (!customer_type || customer.customer_type?.toString().includes(customer_type)) &&
      (!credit_limit || customer.credit_limit?.toString().includes(credit_limit))
    );
  });
  
  const handlePageChange = (page) => {
    sessionStorage.setItem("transportation_driver_page", page);
    setCurrentPage(page);
    fetchProducts(token, page);
  };
  

  const handleBarModeChange = (newBarMode) => {
    setIsBarMode(newBarMode);
    localStorage.setItem('isBarMode', newBarMode);
  };

  if (loaded && !canSee) return <div className="flex items-center justify-center h-screen"><p className="text-red-500 text-2xl font-semibold">Access Denied</p></div>;

  return (
    <>
      <ErpHeader />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${isBarMode ? 'left-[50px]' : 'left-[200px]'}`}>
      <h1 className="text-2xl font-bold mb-6">{isBanglaMode?"":"Transport Management"}</h1>

      {feedbackMessage && (
        <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded">
          {feedbackMessage}
        </div>
      )}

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

{isModalOpen && (
  <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
    <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto">
      <h2 className="text-2xl font-bold mb-6 text-center">
        {isAdding ? "Add Customer" : "Edit Customer"}
      </h2>
      <form autoComplete="off" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Customer ID */}
        <input
          type="number"
          name="customer_id"
          placeholder="Customer ID"
          value={newCustomer.customer_id}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Organization Name */}
        <input
          type="text"
          name="customer_organization_name"
          placeholder="Organization Name"
          value={newCustomer.customer_organization_name}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Owner Name */}
        <input
          type="text"
          name="owner_name"
          placeholder="Owner Name"
          value={newCustomer.owner_name}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Customer Image */}
        <input
          type="file"
          name="customer_image"
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Phone */}
        <input
          type="text"
          name="phone"
          placeholder="Phone"
          value={newCustomer.phone}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Alternative Phone */}
        <input
          type="text"
          name="alternative_phone"
          placeholder="Alternative Phone"
          value={newCustomer.alternative_phone}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Official Phone */}
        <input
          type="text"
          name="official_phone"
          placeholder="Official Phone"
          value={newCustomer.official_phone}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Address */}
        <input
          type="text"
          name="address"
          placeholder="Address"
          value={newCustomer.address}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Area ID */}
        <input
          type="number"
          name="area_id"
          placeholder="Area ID"
          value={newCustomer.area_id}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* NID Number */}
        <input
          type="number"
          name="nid_number"
          placeholder="NID Number"
          value={newCustomer.nid_number}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* NID Picture */}
        <input
          type="file"
          name="nid_picture"
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Customer Type */}
        <input
          type="text"
          name="customer_type"
          placeholder="Customer Type"
          value={newCustomer.customer_type}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Special Note */}
        <input
          type="text"
          name="special_note"
          placeholder="Special Note"
          value={newCustomer.special_note}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Credit Limit */}
        <input
          type="number"
          name="credit_limit"
          placeholder="Credit Limit"
          value={newCustomer.credit_limit}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Updated By */}
        <input
          type="number"
          name="updated_by"
          placeholder="Updated By"
          value={newCustomer.updated_by}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Created By */}
        <input
          type="number"
          name="created_by"
          placeholder="Created By"
          value={newCustomer.created_by}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Updated At */}
        <input
          type="datetime-local"
          name="updated_at"
          placeholder="Updated At"
          value={newCustomer.updated_at}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
        {/* Created At */}
        <input
          type="datetime-local"
          name="created_at"
          placeholder="Created At"
          value={newCustomer.created_at}
          onChange={handleChange}
          className="border border-gray-300 rounded p-2"
        />
      </form>
      {/* Buttons */}
      <div className="flex justify-end mt-6 space-x-4">
        <button
          onClick={() => setIsModalOpen(false)}
          className="bg-gray-500 text-white px-4 py-2 rounded"
        >
          Cancel
        </button>
        <button
          onClick={handleSaveCustomer}
          className="bg-green-500 text-white px-4 py-2 rounded"
        >
          Save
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

export default Driver;
