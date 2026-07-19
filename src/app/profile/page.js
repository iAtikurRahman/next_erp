"use client";
import axios from "axios";
import React, { useState, useEffect } from "react";
import ErpHeader from "../_components/ErpHeader";
import ErpSidebar from "../_components/ErpSidebar";
import { CameraIcon } from "@heroicons/react/24/outline"; // For Heroicons v2
import { useProfile } from "./ProfileContext";

const UserProfile = () => {
  const { setProfilePic, setProfileName } = useProfile();
  const [loading, setLoading] = useState(false);
  const [administratorData, setAdministratorData] = useState({
    employee_id: "",
    access_role: "",
    name: "",
    email: "",
    password: "",
    picture: "",
    phone: "",
    alternative_phone: "",
    emergency_number: "",
    designation: "",
    division: "",
    district: "",
    thana: "",
    country: "",
    address: "",
    dob: "",
    nid: "",
    nid_picture: "",
    marital_status: "",
    bb_routing_no: "",
    bank_account_name: "",
    bank_account_no: "",
    is_active: "",
    is_deleted: 0,
    updated_by: "",
    created_by: "",
  });

  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [token, setToken] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const [userId, setUserId] = useState(false);
  const [picture, setPicture] = useState(null);
  const [nidPicture, setNidPicture] = useState(null);

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
    console.log("Saved Bar Mode:", picture);
    console.log("Saved Bangla Mode:", nidPicture);
  }, []);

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
    if (token) {
      fetchAdministrators(token);
    }
  }, [token]);

  const fetchAdministrators = async (token) => {
    setLoading(true);
    try {
      const response = await axios.get("/api/auth/user/", {
        params: { page: 1, user_id: userId },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (
        response.data &&
        Array.isArray(response.data.members) &&
        response.data.members.length > 0
      ) {
        setAdministratorData(response.data.members[0]);
        setProfilePic(response.data.members[0].picture || null);
        setProfileName(response.data.members[0].name || null);
        console.log("Fetched administrator data:", response.data.members[0]);
        // If there's an existing picture, set it in the state
        if (response.data.members[0].picture) {
          setPicture(response.data.members[0].picture);
        }
        if (response.data.members[0].nid_picture) {
          setNidPicture(response.data.members[0].nid_picture);
        }
      } else {
        console.warn("Unexpected response format:", response.data);
      }
    } catch (error) {
      console.error(
        "Error fetching administrator data:",
        error.response || error.message
      );
      setFeedbackMessage("Failed to fetch administrator data");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setAdministratorData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  // const handleFileChange = (e, setImage, fieldName) => {
  //   const file = e.target.files[0];
  //   if (file) {
  //     setImage(URL.createObjectURL(file));
  //     setAdministratorData((prevState) => ({
  //       ...prevState,
  //       [fieldName]: file,
  //     }));
  //   }
  // };

  const handleUpdateUser = async () => {
    setLoading(true);

    try {
      const formData = new FormData();

      // Append all form fields
      Object.keys(administratorData).forEach((key) => {
        if (key !== "picture") {
          formData.append(key, administratorData[key]);
        }
      });

      // Append files if they exist
      if (administratorData.picture) {
        formData.append("picture", administratorData.picture);
      }

      formData.append("updated_by", userId);

      const url = `/api/auth/user?id=${userId}`;
      const response = await axios({
        method: "put",
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
        data: formData,
      });

      if (response.status === 200 && response.data.success === true) {
        await fetchAdministrators(token);
        setProfilePic(administratorData.picture || null);
        setProfileName(administratorData.name || null);
        setFeedbackMessage("Profile updated successfully!");
      } else {
        setFeedbackMessage("Failed to update profile");
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      setFeedbackMessage(
        `Failed to update profile: ${
          error.response?.data?.message || "Unknown error"
        }`
      );
    } finally {
      setLoading(false);
    }
  };
  const isFieldReadOnly = (name) =>
    [
      "employee_id",
      "bank_account_name",
      "designation",
      "nid",
      "bb_routing_no",
      "bank_account_no",
    ].includes(name);
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target.result;
        console.log("Image preview URL:", result);
        // Update the local state for preview
        setPicture(result);
        // Update the administratorData state with the new picture
        setAdministratorData({
          ...administratorData,
          picture: result,
        });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <>
      <ErpHeader />
      <ErpSidebar onBarModeChange={setIsBarMode} />
      <div
        className={`absolute top-[72px] left-0 right-0 bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center px-4 ${
          isBarMode ? "left-[50px]" : "left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mt-6 text-center">
          {isBanglaMode ? "আপনার প্রোফাইল" : "Your Profile"}
        </h1>

        {feedbackMessage && (
          <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded text-center">
            {feedbackMessage}
          </div>
        )}

        <form className="w-full max-w-screen-lg grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col"></div>
          <div className="flex flex-col items-center col-span-full">
            <label
              htmlFor="profilePictureInput"
              className="flex items-center justify-center bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-full w-32 h-32 cursor-pointer transition-transform hover:scale-105 relative"
            >
              {administratorData.picture ? (
                <img
                  src={administratorData.picture}
                  alt="Profile Preview"
                  className="w-full h-full object-cover rounded-full border-4 border-white shadow-lg"
                />
              ) : (
                <div className="flex items-center justify-center w-full h-full bg-gray-200 text-gray-500 rounded-full">
                  <span className="text-xl">+</span>
                </div>
              )}
              <div className="absolute bottom-1 right-1 bg-white p-2 rounded-full shadow-md cursor-pointer">
                <CameraIcon className="w-6 h-6 text-gray-500" />
              </div>
            </label>

            <input
              id="profilePictureInput"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageChange}
            />
          </div>

          {[
            {
              name: "employee_id",
              label: "Employee ID",
              placeholder: "Enter Employee ID",
            },

            { name: "name", label: "Name", placeholder: "Enter Name" },
            {
              name: "email",
              label: "Email",
              placeholder: "Enter Email",
              type: "email",
            },

            { name: "phone", label: "Phone", placeholder: "Enter Phone" },
            {
              name: "alternative_phone",
              label: "Alternative Phone",
              placeholder: "Enter Alternative Phone",
            },
            {
              name: "emergency_number",
              label: "Emergency Number",
              placeholder: "Enter Emergency Number",
            },
            {
              name: "designation",
              label: "Designation",
              placeholder: "Enter Designation",
            },
            { name: "address", label: "Address", placeholder: "Enter Address" },
            {
              name: "dob",
              label: "Date of Birth",
              placeholder: "Select Date of Birth",
              type: "date",
            },
            { name: "nid", label: "NID", placeholder: "Enter NID" },
            {
              name: "bb_routing_no",
              label: "Bank Routing No",
              placeholder: "Enter Bank Routing No",
            },
            {
              name: "bank_account_name",
              label: "Bank Account Name",
              placeholder: "Enter Bank Account Name",
            },
            {
              name: "bank_account_no",
              label: "Bank Account No",
              placeholder: "Enter Bank Account No",
            },
          ].map(({ name, label, placeholder, type = "text" }) => (
            <div key={name} className="flex flex-col">
              <label className="font-medium mb-1">{label}</label>
              <input
                type={type}
                name={name}
                placeholder={placeholder}
                value={
                  type === "date" && administratorData[name]
                    ? administratorData[name].split("T")[0]
                    : administratorData[name] || ""
                }
                onChange={handleChange}
                className={`border rounded w-full p-2 ${
                  isFieldReadOnly(name)
                    ? "bg-gray-200 cursor-not-allowed text-gray-500"
                    : "border-gray-300"
                }`}
                readOnly={isFieldReadOnly(name)}
              />
            </div>
          ))}
          <div className="flex flex-col">
            <label className="font-medium mb-1">Marital Status</label>
            <select
              name="marital_status"
              value={
                administratorData.marital_status?.toLowerCase() === "single"
                  ? "Single"
                  : administratorData.marital_status?.toLowerCase() ===
                    "married"
                  ? "Married"
                  : ""
              }
              onChange={handleChange}
              className="border border-gray-300 rounded w-full p-2"
            >
              <option value="">Select Marital Status</option>
              <option value="Single">Single</option>
              <option value="Married">Married</option>
            </select>
          </div>

          <div className="flex flex-col">
            <label className="font-medium mb-1">Status</label>
            <select
              name="is_active"
              value={administratorData.is_active || ""}
              onChange={handleChange}
              className="border border-gray-300 rounded w-full p-2"
              disabled
            >
              <option value="">Select Status</option>
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </select>
          </div>
        </form>

        {/* Update Button */}
        <div className="flex justify-center md:justify-end  mt-6 space-x-4 w-full max-w-screen-lg">
          <button
            onClick={handleUpdateUser}
            disabled={loading}
            className={`bg-green-500 text-white px-4 py-2 mb-4 rounded w-full md:w-auto ${
              loading ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {loading ? "Updating..." : "Update"}
          </button>
        </div>
      </div>
    </>
  );
};

// Force dynamic rendering to avoid localStorage issues during build
export const dynamic = 'force-dynamic';

export default UserProfile;
