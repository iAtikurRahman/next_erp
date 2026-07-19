"use client";

import React, { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import axios from "axios";
import CompanyHeader from "../../../../../_components/CompanyHeader";

const ProductConversionViewPage = () => {
  const { conversion_id } = useParams();
  const [conversion, setConversion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [token, setToken] = useState(null);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const printRef = useRef(null);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        setToken(res.data?.token);
      } catch (err) {
        setError("Failed to retrieve token.");
        setLoading(false);
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (!conversion_id || !token) return;
    const fetchConversion = async () => {
      try {
        const res = await axios.get(
          `/api/auth/product/product_conversion?id=${conversion_id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.data?.success) {
          setConversion(res.data.conversion);
        } else {
          setError("Conversion not found.");
        }
      } catch (err) {
        setError("Failed to load conversion details.");
      } finally {
        setLoading(false);
      }
    };
    fetchConversion();
  }, [conversion_id, token]);

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const datePart = String(dateString).split("T")[0].split(" ")[0];
    const [year, month, day] = datePart.split("-");
    if (!year || !month || !day) return datePart;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day));
    if (Number.isNaN(parsed.getTime())) return datePart;
    return new Intl.DateTimeFormat(isBanglaMode ? "bn-BD" : "en-GB", {
      day: "numeric", month: "long", year: "numeric",
    }).format(parsed);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <p className="text-gray-500">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
      </div>
    );
  }

  if (error || !conversion) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <p className="text-red-500">{error || "Conversion not found."}</p>
      </div>
    );
  }

  const sources = Array.isArray(conversion.sources) ? conversion.sources : [];
  const converted = Array.isArray(conversion.converted) ? conversion.converted : [];

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      {/* Action buttons - hidden on print */}
      <div className="flex justify-end gap-2 mb-4 print:hidden">
        <button
          onClick={() => setIsBanglaMode((prev) => !prev)}
          className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 text-sm"
        >
          {isBanglaMode ? "English" : "বাংলা দেখুন"}
        </button>
        <button
          onClick={handlePrint}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
        >
          🖨️ {isBanglaMode ? "প্রিন্ট" : "Print"}
        </button>
      </div>

      {/* Printable area */}
      <div
        ref={printRef}
        className="bg-white max-w-4xl mx-auto shadow-md rounded p-6"
      >
        <CompanyHeader title={isBanglaMode ? "পণ্য রূপান্তর বিবরণ" : "Product Conversion Details"} />

        {/* Meta info */}
        <div className="flex justify-between text-sm mb-6 border-b pb-4">
          <div>
            <p>
              <strong>{isBanglaMode ? "তারিখ:" : "Date:"}</strong>{" "}
              {formatDate(conversion.conversion_date)}
            </p>
            {conversion.remarks && (
              <p>
                <strong>{isBanglaMode ? "মন্তব্য:" : "Remarks:"}</strong>{" "}
                {conversion.remarks}
              </p>
            )}
          </div>
          <div className="text-right">
            <p>
              <strong>{isBanglaMode ? "তৈরি করেছেন:" : "Created By:"}</strong>{" "}
              {conversion.created_by_name || "N/A"}
            </p>
          </div>
        </div>

        {/* Source Products */}
        <div className="mb-6">
          <h2 className="text-base font-semibold mb-2 bg-gray-100 px-3 py-1 rounded">
            {isBanglaMode ? "উৎস পণ্য সমূহ" : "Source Products"}
          </h2>
          <table className="w-full table-fixed text-sm border border-gray-200">
            <colgroup>
              <col className="w-[9%]" />
              <col className="w-[28%]" />
              <col className="w-[28%]" />
              <col className="w-[17.5%]" />
              <col className="w-[17.5%]" />
            </colgroup>
            <thead className="bg-gray-50">
              <tr>
                <th className="py-2 px-3 text-center border border-gray-200">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                <th className="py-2 px-3 text-left border border-gray-200">
                  {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                </th>
                <th className="py-2 px-3 text-left border border-gray-200">
                  {isBanglaMode ? "ওয়্যারহাউস" : "Warehouse"}
                </th>
                <th className="py-2 px-3 text-center border border-gray-200">
                  {isBanglaMode ? "পরিমাণ (বস্তা)" : "Quantity (Bag)"}
                </th>
                <th className="py-2 px-3 text-center border border-gray-200">
                  {isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (Kg)"}
                </th>
              </tr>
            </thead>
            <tbody>
              {sources.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-3 text-center text-gray-400 border border-gray-200">
                    {isBanglaMode ? "কোনো তথ্য নেই" : "No data"}
                  </td>
                </tr>
              ) : (
                sources.map((s, i) => (
                  <tr key={i} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="py-2 px-3 text-center border border-gray-200">{isBanglaMode ? (i + 1).toLocaleString('bn-BD') : i + 1}</td>
                    <td className="py-2 px-3 border border-gray-200">{s.product_name || "N/A"}</td>
                    <td className="py-2 px-3 border border-gray-200">{s.warehouse_name || "N/A"}</td>
                    <td className="py-2 px-3 text-center border border-gray-200">{isBanglaMode ? Number(s.quantity_bag).toLocaleString('bn-BD') : s.quantity_bag}</td>
                    <td className="py-2 px-3 text-center border border-gray-200">{s.quantity_in_package ? (isBanglaMode ? (Number(s.quantity_bag) * Number(s.quantity_in_package)).toLocaleString('bn-BD') : Number(s.quantity_bag) * Number(s.quantity_in_package)) : "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Converted Products */}
        <div>
          <h2 className="text-base font-semibold mb-2 bg-gray-100 px-3 py-1 rounded">
            {isBanglaMode ? "রূপান্তরিত পণ্য সমূহ" : "Converted Products"}
          </h2>
          <table className="w-full table-fixed text-sm border border-gray-200">
            <colgroup>
              <col className="w-[9%]" />
              <col className="w-[28%]" />
              <col className="w-[28%]" />
              <col className="w-[17.5%]" />
              <col className="w-[17.5%]" />
            </colgroup>
            <thead className="bg-gray-50">
              <tr>
                <th className="py-2 px-3 text-center border border-gray-200">{isBanglaMode ? "ক্রমিক" : "SL"}</th>
                <th className="py-2 px-3 text-left border border-gray-200">
                  {isBanglaMode ? "পণ্যের নাম" : "Product Name"}
                </th>
                <th className="py-2 px-3 text-left border border-gray-200">
                  {isBanglaMode ? "ওয়্যারহাউস" : "Warehouse"}
                </th>
                <th className="py-2 px-3 text-center border border-gray-200">
                  {isBanglaMode ? "পরিমাণ (বস্তা)" : "Quantity (Bag)"}
                </th>
                <th className="py-2 px-3 text-center border border-gray-200">
                  {isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (Kg)"}
                </th>
              </tr>
            </thead>
            <tbody>
              {converted.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-3 text-center text-gray-400 border border-gray-200">
                    {isBanglaMode ? "কোনো তথ্য নেই" : "No data"}
                  </td>
                </tr>
              ) : (
                converted.map((c, i) => (
                  <tr key={i} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="py-2 px-3 text-center border border-gray-200">{isBanglaMode ? (i + 1).toLocaleString('bn-BD') : i + 1}</td>
                    <td className="py-2 px-3 border border-gray-200">{c.product_name || "N/A"}</td>
                    <td className="py-2 px-3 border border-gray-200">{c.warehouse_name || "N/A"}</td>
                    <td className="py-2 px-3 text-center border border-gray-200">{isBanglaMode ? Number(c.quantity_bag).toLocaleString('bn-BD') : c.quantity_bag}</td>
                    <td className="py-2 px-3 text-center border border-gray-200">{c.quantity_in_package ? (isBanglaMode ? (Number(c.quantity_bag) * Number(c.quantity_in_package)).toLocaleString('bn-BD') : Number(c.quantity_bag) * Number(c.quantity_in_package)) : "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Signatures */}
        <div className="flex justify-between mt-16 text-sm text-center">
          <div className="border-t border-gray-400 w-36 pt-1">
            {isBanglaMode ? "প্রস্তুতকারীর স্বাক্ষর" : "Preparer Signature"}
          </div>
          <div className="border-t border-gray-400 w-36 pt-1">
            {isBanglaMode ? "ম্যানেজারের স্বাক্ষর" : "Manager Signature"}
          </div>
          <div className="border-t border-gray-400 w-36 pt-1">
            {isBanglaMode ? "মালিকের স্বাক্ষর" : "Owner Signature"}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductConversionViewPage;
