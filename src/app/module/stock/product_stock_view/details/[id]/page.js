"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { useParams } from "next/navigation";
import ErpHeader from "../../../../../_components/ErpHeader";
import ErpSidebar from "../../../../../_components/ErpSidebar";
import { createPrintableCompanyHeader } from "../../../../../_utils/companyHeaderUtils";
import { useModulePermissions } from "../../../../../_components/PermissionsContext";

const convertToBengaliNumbers = (text) => {
  const englishToBengali = { 0: "০", 1: "১", 2: "২", 3: "৩", 4: "৪", 5: "৫", 6: "৬", 7: "৭", 8: "৮", 9: "৯" };
  return String(text).replace(/[0-9]/g, (digit) => englishToBengali[digit] || digit);
};

const ProductStockDetailsPage = () => {
  const { id } = useParams();
  const [token, setToken] = useState(null);
  const [data, setData] = useState(null);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("stock", "product_stock_view");

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
  }, []);

  const handleBarModeChange = (barMode) => setIsBarMode(barMode);
  const handleLanguageChange = (banglaMode) => setIsBanglaMode(banglaMode);

  const handleDownloadPDF = async () => {
    if (!data || warehouses.length === 0) return;
    try {
      const html2pdf = (await import("html2pdf.js")).default;

      const currentDate = new Date();
      const formattedDate = currentDate.toLocaleDateString();
      const formattedTime = currentDate.toLocaleTimeString();

      const productName = data?.product_name || "N/A";
      const reportTitle = isBanglaMode ? "পণ্য স্টক বিবরণ" : "Product Stock Details";

      const companyHeaderHTML = await createPrintableCompanyHeader(reportTitle);

      const totalBags = warehouses.reduce((sum, r) => sum + Number(r?.warehouse_bags_count || 0), 0);
      const bagSize = Number(data?.quantity_in_package || 0);
      const totalKg = totalBags * bagSize;
      const totalMon = totalKg / 40;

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

        <div style="margin-bottom: 12px; font-size: 12px;">
          <strong>${isBanglaMode ? "পণ্যের নাম:" : "Product Name:"}</strong> ${productName}
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 6px 4px; text-align: left; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "গুদাম" : "Warehouse"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "বস্তা" : "Quantity (Bag)"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "পরিমাণ (মণ)" : "Quantity (Mon)"}</th>
              <th style="padding: 6px 4px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (Kg)"}</th>
            </tr>
          </thead>
          <tbody>
            ${warehouses.map((row, idx) => {
              const bags = Number(row?.warehouse_bags_count || 0);
              const kg = bags * bagSize;
              const mon = kg / 40;
              return `
            <tr style="${idx % 2 === 0 ? "background-color: #fafafa;" : ""}">
              <td style="padding: 6px 4px; border: 1px solid #ddd;">${row?.warehouse_name || "N/A"}</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">${isBanglaMode ? convertToBengaliNumbers(bags) : bags.toLocaleString()}</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">${isBanglaMode ? convertToBengaliNumbers(mon.toFixed(2)) : mon.toFixed(2)}</td>
              <td style="padding: 6px 4px; text-align: center; border: 1px solid #ddd;">${isBanglaMode ? convertToBengaliNumbers(kg.toLocaleString()) : kg.toLocaleString()}</td>
            </tr>`;
            }).join("")}
          </tbody>
          <tfoot>
            <tr style="background-color: #d1fae5; font-weight: bold;">
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: right;">${isBanglaMode ? "মোট:" : "Total:"}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center; font-family: monospace;">${isBanglaMode ? convertToBengaliNumbers(totalBags) : totalBags.toLocaleString()}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center; font-family: monospace;">${isBanglaMode ? convertToBengaliNumbers(totalMon.toFixed(2)) : totalMon.toFixed(2)}</td>
              <td style="padding: 8px 4px; border: 1px solid #ddd; text-align: center; font-family: monospace;">${isBanglaMode ? convertToBengaliNumbers(totalKg.toLocaleString()) : totalKg.toLocaleString()}</td>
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
        filename: `product-stock-details-${id}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, letterRendering: true, logging: false },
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
    } catch (err) {
      console.error("PDF error:", err);
    }
  };

  const handleDownloadXLSX = () => {
    if (!warehouses.length) return;
    const productName = data?.product_name || "N/A";
    const headers = isBanglaMode
      ? { warehouse: "গুদাম", bags: "বস্তা", mon: "পরিমাণ (মণ)", kg: "পরিমাণ (কেজি)" }
      : { warehouse: "Warehouse", bags: "Quantity (Bag)", mon: "Quantity (Mon)", kg: "Quantity (Kg)" };
    const bagSize = Number(data?.quantity_in_package || 0);
    const rows = warehouses.map((row) => {
      const bags = Number(row?.warehouse_bags_count || 0);
      const kg = bags * bagSize;
      const mon = kg / 40;
      return {
        [headers.warehouse]: row?.warehouse_name || "N/A",
        [headers.bags]: isBanglaMode ? convertToBengaliNumbers(bags) : bags,
        [headers.mon]: isBanglaMode ? convertToBengaliNumbers(mon.toFixed(2)) : Number(mon.toFixed(2)),
        [headers.kg]: isBanglaMode ? convertToBengaliNumbers(kg.toLocaleString()) : kg,
      };
    });
    const totalBags = warehouses.reduce((sum, r) => sum + Number(r?.warehouse_bags_count || 0), 0);
    const totalKg = totalBags * bagSize;
    const totalMon = totalKg / 40;
    rows.push({
      [headers.warehouse]: isBanglaMode ? "মোট" : "Total",
      [headers.bags]: isBanglaMode ? convertToBengaliNumbers(totalBags) : totalBags,
      [headers.mon]: isBanglaMode ? convertToBengaliNumbers(totalMon.toFixed(2)) : Number(totalMon.toFixed(2)),
      [headers.kg]: isBanglaMode ? convertToBengaliNumbers(totalKg.toLocaleString()) : totalKg,
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isBanglaMode ? "পণ্য স্টক" : "Product Stock");
    XLSX.writeFile(wb, `product-stock-details-${productName}-${id}.xlsx`);
  };

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const response = await axios.get("/api/auth/token");
        setToken(response.data?.token || null);
      } catch (err) {
        setError("Failed to get token");
        setLoading(false);
      }
    };

    fetchToken();
  }, []);

  useEffect(() => {
    if (!token || !id) return;

    const fetchDetails = async () => {
      try {
        setLoading(true);
        console.log("Fetching product stock details for id:", id);
        const response = await axios.get(
          `/api/auth/stock/stock_view/product_stock_view/details/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        console.log("API Response:", response.data);

        if (response.data?.success && response.data?.product) {
          setData(response.data.product);
          setWarehouses(response.data?.warehouses || []);
          setError("");
        } else {
          setData(null);
          setWarehouses([]);
          setError(response.data?.message || "No data found for this product");
        }
      } catch (err) {
        console.error("Fetch error:", err);
        setError(err?.response?.data?.message || "Failed to fetch details");
        setData(null);
        setWarehouses([]);
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [token, id]);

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
        <h1 className="text-2xl font-bold mb-6">
          {isBanglaMode ? "পণ্য স্টক বিবরণ" : "Product Stock Details"}
        </h1>

        {!loading && error && (
          <div className="mb-4 p-2 bg-red-100 text-red-700 rounded">{error}</div>
        )}

        {loading && (
          <p className="text-center text-gray-500">Loading...</p>
        )}

        {!loading && !error && data && (
          <div className="w-full overflow-x-auto">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-base sm:text-lg font-bold">
                {isBanglaMode ? "পণ্যের নাম" : "Product Name"}: {data?.product_name || "N/A"}
              </span>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors whitespace-nowrap"
                >
                  {isBanglaMode ? "প্রিন্ট PDF" : "Print PDF"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadXLSX}
                  className="bg-emerald-600 text-white px-4 py-2 rounded hover:bg-emerald-700 transition-colors whitespace-nowrap"
                >
                  XLSX
                </button>
              </div>
            </div>
            <table className="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="py-2 px-4 text-left">
                    {isBanglaMode ? "গুদাম" : "Warehouse"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "বস্তা" : "Quantity (Bag)"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ (মণ)" : "Quantity (Mon)"}
                  </th>
                  <th className="py-2 px-4 text-center">
                    {isBanglaMode ? "পরিমাণ (কেজি)" : "Quantity (Kg)"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {warehouses.map((row, index) => {
                  const bags = Number(row?.warehouse_bags_count || 0);
                  const bagSize = Number(data?.quantity_in_package || 0);
                  const kg = bags * bagSize;
                  const mon = kg / 40;
                  return (
                  <tr key={`${row?.warehouse_id || "na"}-${index}`} className="border-t hover:bg-gray-100">
                    <td className="py-2 px-4">{row?.warehouse_name || "N/A"}</td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode ? convertToBengaliNumbers(bags) : bags.toLocaleString()}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode ? convertToBengaliNumbers(mon.toFixed(2)) : mon.toFixed(2)}
                    </td>
                    <td className="py-2 px-4 text-center">
                      {isBanglaMode ? convertToBengaliNumbers(kg.toLocaleString()) : kg.toLocaleString()}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-green-100 border-t-2 border-green-400 font-bold">
                  <td className="py-2 px-4 text-left">
                    {isBanglaMode ? "মোট" : "Total"}
                  </td>
                  <td className="py-2 px-4 text-center">
                    {(() => {
                      const totalBags = warehouses.reduce((sum, r) => sum + Number(r?.warehouse_bags_count || 0), 0);
                      const bagSize = Number(data?.quantity_in_package || 0);
                      const totalKg = totalBags * bagSize;
                      const totalMon = totalKg / 40;
                      return isBanglaMode ? convertToBengaliNumbers(totalBags) : totalBags.toLocaleString();
                    })()}
                  </td>
                  <td className="py-2 px-4 text-center">
                    {(() => {
                      const totalBags = warehouses.reduce((sum, r) => sum + Number(r?.warehouse_bags_count || 0), 0);
                      const bagSize = Number(data?.quantity_in_package || 0);
                      const totalKg = totalBags * bagSize;
                      const totalMon = totalKg / 40;
                      return isBanglaMode ? convertToBengaliNumbers(totalMon.toFixed(2)) : totalMon.toFixed(2);
                    })()}
                  </td>
                  <td className="py-2 px-4 text-center">
                    {(() => {
                      const totalBags = warehouses.reduce((sum, r) => sum + Number(r?.warehouse_bags_count || 0), 0);
                      const bagSize = Number(data?.quantity_in_package || 0);
                      const totalKg = totalBags * bagSize;
                      return isBanglaMode ? convertToBengaliNumbers(totalKg.toLocaleString()) : totalKg.toLocaleString();
                    })()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        </div>
      </div>
    </>
  );
};

export const dynamic = "force-dynamic";

export default ProductStockDetailsPage;
