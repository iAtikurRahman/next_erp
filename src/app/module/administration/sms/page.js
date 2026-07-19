"use client";
import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const SMS_PROVIDERS = [
  { value: "", label: "-- Select Provider --" },
  { value: "ssl_wireless", label: "SSL Wireless" },
  { value: "alpha_net", label: "Alpha Net" },
  { value: "bulk_sms_bd", label: "BulkSMS BD" },
  { value: "twilio", label: "Twilio" },
  { value: "custom", label: "Custom" },
];



const PLACEHOLDERS = {
  sale: ["{customer_name}", "{invoice_no}", "{chalan_no}", "{amount}", "{total_amount}", "{due_amount}", "{date}", "{company_name}"],
  supply: ["{supplier_name}", "{invoice_no}", "{chalan_no}", "{amount}", "{total_amount}", "{due_amount}", "{date}", "{company_name}"],
  customer_payment: ["{customer_name}", "{amount}", "{total_amount}", "{due_amount}", "{date}", "{company_name}"],
  supply_payment: ["{supplier_name}", "{amount}", "{total_amount}", "{due_amount}", "{date}", "{company_name}"],
};

const DUMMY = {
  "{customer_name}": "মি. আহমেদ",
  "{supplier_name}": "XYZ Traders",
  "{amount}": "৳ ৫,০০০",
  "{total_amount}": "৳ ৫০,০০০",
  "{return_amount}": "৳ ২,০০০",
  "{due_amount}": "৳ ১০,০০০",
  "{invoice_no}": "INV-2026001",
  "{chalan_no}": "CH-2026001",
  "{date}": "৬ মে ২০২৬",
  "{company_name}": "সর্ণা এন্টারপ্রাইজ",
  "{type}": "যন্ত্রপাতি",
  "{source}": "বিবিধ",
  "{message}": "আপনার পেমেন্ট গ্রহণ করা হয়েছে।",
  "{name}": "মি. করিম",
  "{transaction_no}": "TXN-20260518-001",
};

export default function SmsManagement() {
  const convertToBengaliNumbers = (number) => {
    const bengaliDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return String(number).replace(/\d/g, (d) => bengaliDigits[d]);
  };

  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "sms");
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [activeTab, setActiveTab] = useState("config");
  const [feedback, setFeedback] = useState({ msg: "", type: "" });
  const [loading, setLoading] = useState(false);

  const [config, setConfig] = useState({ provider: "", api_url: "", api_key: "", sender_id: "", is_active: false, api_userid: "", api_password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [testPhone, setTestPhone] = useState("");

  const [templates, setTemplates] = useState([]);
  const [templateForm, setTemplateForm] = useState({ id: null, template_name: "", module: "", message_body: "", is_active: true });
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isEditingTemplate, setIsEditingTemplate] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [moduleOptions, setModuleOptions] = useState([]);

  const [processes, setProcesses] = useState([]);
  const [smsBalance, setSmsBalance] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);

  useEffect(() => {
    setIsBarMode(localStorage.getItem("isBarMode") === "true");
    setIsBanglaMode(localStorage.getItem("isBanglaMode") === "true");
    setUserId(localStorage.getItem("user_id"));
  }, []);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        if (res.data?.token) setToken(res.data.token);
      } catch {}
    };
    fetchToken();
  }, []);

  const showFeedback = (msg, type = "success") => {
    setFeedback({ msg, type });
    setTimeout(() => setFeedback({ msg: "", type: "" }), 3000);
  };

  const fetchConfig = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get("/api/auth/administration/sms/config", { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.success && res.data.data) {
        const d = res.data.data;
        setConfig({ provider: d.provider || "", api_url: d.api_url || "", api_key: d.api_key || "", sender_id: d.sender_id || "", is_active: !!d.is_active, api_userid: d.api_userid || "", api_password: d.api_password || "" });
      }
    } catch {}
  }, [token]);

  const fetchTemplates = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get("/api/auth/administration/sms/template", { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.success) setTemplates(res.data.data || []);
    } catch {}
  }, [token]);

  const fetchProcesses = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get("/api/auth/account/sms", { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.success) setProcesses(res.data.data || []);
    } catch {}
  }, [token]);

  const fetchBalance = useCallback(async () => {
    if (!token) return;
    setBalanceLoading(true);
    setSmsBalance(null);
    try {
      const res = await axios.get(`/api/auth/administration/sms/balance?_t=${Date.now()}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.success) setSmsBalance(res.data.balance ?? 0);
    } catch {} finally {
      setBalanceLoading(false);
    }
  }, [token]);

  const fetchModuleOptions = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get("/api/auth/administration/sms/template?modules=true", { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setModuleOptions(res.data.data);
      }
    } catch {}
  }, [token]);

  useEffect(() => {
    if (token) { fetchConfig(); fetchTemplates(); fetchProcesses(); fetchModuleOptions(); }
  }, [token, fetchConfig, fetchTemplates, fetchProcesses, fetchModuleOptions]);

  useEffect(() => {
    if (activeTab === "process" && token) fetchBalance();
  }, [activeTab, token, fetchBalance]);

  const handleBarModeChange = (v) => { setIsBarMode(v); localStorage.setItem("isBarMode", v); };
  const handleLanguageChange = (v) => { setIsBanglaMode(v); localStorage.setItem("isBanglaMode", v); };

  const handleSaveConfig = async () => {
    setLoading(true);
    try {
      const res = await axios.post("/api/auth/administration/sms/config", { ...config, created_by: userId, updated_by: userId }, { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.success) showFeedback(isBanglaMode ? "কনফিগারেশন সংরক্ষিত হয়েছে।" : "Configuration saved successfully.", "success");
      else showFeedback(res.data?.message || "Failed", "error");
    } catch (e) { showFeedback(e.response?.data?.message || "Error", "error"); }
    setLoading(false);
  };

  const handleSaveTemplate = async () => {
    if (!templateForm.template_name || !templateForm.message_body) {
      showFeedback(isBanglaMode ? "নাম এবং বার্তা আবশ্যক।" : "Template name and message body are required.", "error");
      return;
    }
    setLoading(true);
    try {
      const method = isEditingTemplate ? "put" : "post";
      const res = await axios[method]("/api/auth/administration/sms/template", { ...templateForm, created_by: userId, updated_by: userId }, { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.success) {
        showFeedback(isBanglaMode ? "টেমপ্লেট সংরক্ষিত হয়েছে।" : "Template saved.", "success");
        setIsTemplateModalOpen(false); resetTemplateForm(); fetchTemplates();
      } else showFeedback(res.data?.message || "Failed", "error");
    } catch (e) { showFeedback(e.response?.data?.message || "Error", "error"); }
    setLoading(false);
  };

  const handleDeleteTemplate = async (id) => {
    setLoading(true);
    try {
      const res = await axios.delete(`/api/auth/administration/sms/template?id=${id}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.success) { showFeedback(isBanglaMode ? "টেমপ্লেট মুছে ফেলা হয়েছে।" : "Template deleted.", "success"); setDeleteConfirmId(null); fetchTemplates(); }
    } catch {}
    setLoading(false);
  };

  const handleToggleTemplate = async (tpl) => {
    try {
      await axios.put("/api/auth/administration/sms/template", { ...tpl, is_active: tpl.is_active ? 0 : 1 }, { headers: { Authorization: `Bearer ${token}` } });
      fetchTemplates();
    } catch {}
  };

  const handleToggleProcess = async (proc) => {
    try {
      await axios.put("/api/auth/account/sms", { id: proc.id, is_running: proc.is_running ? 0 : 1 }, { headers: { Authorization: `Bearer ${token}` } });
      fetchProcesses();
    } catch {}
  };

  const resetTemplateForm = () => { setTemplateForm({ id: null, template_name: "", module: "", message_body: "", is_active: true }); setIsEditingTemplate(false); };
  const openEditTemplate = (tpl) => { setTemplateForm({ id: tpl.id, template_name: tpl.template_name, module: tpl.module, message_body: tpl.message_body, is_active: !!tpl.is_active }); setIsEditingTemplate(true); setIsTemplateModalOpen(true); };
  const insertPlaceholder = (ph) => setTemplateForm((prev) => ({ ...prev, message_body: prev.message_body + ph }));
  const currentPlaceholders = PLACEHOLDERS[templateForm.module] || [];

  const previewText = (body) =>
    Object.entries(DUMMY).reduce((str, [k, v]) => str.replaceAll(k, v), body);

  if (loaded && !canSee) return (
    <div className="flex items-center justify-center h-screen">
      <p className="text-red-500 text-2xl font-semibold">Access Denied</p>
    </div>
  );

  const tabs = [
    { key: "config", label: isBanglaMode ? "গেটওয়ে কনফিগারেশন" : "Gateway Config" },
    { key: "template", label: isBanglaMode ? "এসএমএস টেমপ্লেট" : "SMS Templates" },
    { key: "process", label: isBanglaMode ? "ব্যালেন্স" : "Balance" },
  ];

  const inputClass = "border border-gray-300 rounded p-2 w-full text-sm focus:outline-none focus:ring-1 focus:ring-blue-400";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1";

  return (
    <>
      <ErpHeader onLanguageChange={handleLanguageChange} />
      <ErpSidebar onBarModeChange={handleBarModeChange} />
      <div
        className={`absolute top-[72px] left-0 right-0 bottom-0 min-h-[calc(100vh-72px)] bg-gray-100 text-gray-800 transition-all duration-300 flex flex-col items-center ${
          isBarMode ? "md:left-[50px]" : "md:left-[200px]"
        }`}
      >
        <h1 className="text-2xl font-bold mb-6 mt-6">
          {isBanglaMode ? "এসএমএস ম্যানেজমেন্ট" : "SMS Management"}
        </h1>

        {feedback.msg && (
          <div className={`mb-4 p-2 rounded text-sm w-11/12 max-w-5xl text-center ${feedback.type === "success" ? "bg-blue-100 text-blue-800" : "bg-red-100 text-red-800"}`}>
            {feedback.msg}
          </div>
        )}

        {/* Tabs */}
        <div className="w-11/12 max-w-5xl mb-5">
          <div className="flex border-b border-gray-300 bg-white rounded-t-lg shadow-sm">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-6 py-3 text-sm font-semibold transition-colors border-b-2 -mb-px ${
                  activeTab === tab.key
                    ? "border-blue-500 text-blue-600 bg-blue-50"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* ───────── TAB: Gateway Config ───────── */}
        {activeTab === "config" && (
          <div className="w-11/12 max-w-5xl bg-white shadow-md rounded-lg overflow-hidden mb-8">
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>{isBanglaMode ? "প্রোভাইডার" : "SMS Provider"}</label>
                <input type="text" value={config.provider} onChange={(e) => setConfig({ ...config, provider: e.target.value })} placeholder="e.g. SSL Wireless, Twilio, etc." className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{isBanglaMode ? "সেন্ডার আইডি / নম্বর" : "Sender ID / Number"}</label>
                <input type="text" value={config.sender_id} onChange={(e) => setConfig({ ...config, sender_id: e.target.value })} className={inputClass} />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>{isBanglaMode ? "এপিআই ইউআরএল" : "API URL / Endpoint"}</label>
                <input type="url" value={config.api_url} onChange={(e) => setConfig({ ...config, api_url: e.target.value })} placeholder="https://api.smsprovider.com/send" className={inputClass} />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>{isBanglaMode ? "এপিআই কী / টোকেন" : "API Key / Auth Token"}</label>
                <input type="text" value={config.api_key} onChange={(e) => setConfig({ ...config, api_key: e.target.value })} placeholder="Enter your API key or auth token" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{isBanglaMode ? "এপিআই ইউজারআইডি" : "API Userid"}</label>
                <input type="text" value={config.api_userid} onChange={(e) => setConfig({ ...config, api_userid: e.target.value })} placeholder="Enter API user ID" className={inputClass} autoComplete="off" />
              </div>
              <div>
                <label className={labelClass}>{isBanglaMode ? "এপিআই পাসওয়ার্ড" : "API Password"}</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={config.api_password}
                    onChange={(e) => setConfig({ ...config, api_password: e.target.value })}
                    placeholder="Enter API password"
                    className={inputClass + " pr-10"}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 text-xs hover:text-gray-700"
                  >
                    {showPassword ? (isBanglaMode ? "লুকান" : "Hide") : (isBanglaMode ? "দেখুন" : "Show")}
                  </button>
                </div>
              </div>

              <div className="md:col-span-2 flex items-center gap-3">
                <span className={labelClass + " mb-0"}>{isBanglaMode ? "গেটওয়ে সক্রিয় করুন" : "Enable Gateway"}</span>
                <div onClick={() => setConfig({ ...config, is_active: !config.is_active })} className={`w-11 h-6 rounded-full cursor-pointer flex items-center px-1 transition-colors ${config.is_active ? "bg-green-500" : "bg-gray-300"}`}>
                  <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${config.is_active ? "translate-x-5" : "translate-x-0"}`} />
                </div>
                <span className={`text-sm font-medium ${config.is_active ? "text-green-600" : "text-gray-400"}`}>
                  {config.is_active ? (isBanglaMode ? "সক্রিয়" : "Active") : (isBanglaMode ? "নিষ্ক্রিয়" : "Inactive")}
                </span>
              </div>
            </div>

            <div className="border-t border-gray-200 px-5 py-3 flex justify-end bg-white">
              {canAdd && (
                <button onClick={handleSaveConfig} disabled={loading} className="bg-blue-500 text-white px-5 py-2 rounded text-sm hover:bg-blue-600 disabled:opacity-50">
                  {loading ? (isBanglaMode ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBanglaMode ? "সংরক্ষণ করুন" : "Save Configuration")}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ───────── TAB: SMS Templates ───────── */}
        {activeTab === "template" && (
          <div className="w-11/12 max-w-5xl mb-8">
            <div className="flex justify-end items-center mb-3">
              {canAdd && (
                <button
                  onClick={() => { resetTemplateForm(); setIsTemplateModalOpen(true); }}
                  className="bg-blue-500 text-white px-4 py-2 rounded text-sm hover:bg-blue-600"
                >
                  + {isBanglaMode ? "নতুন টেমপ্লেট" : "Add Template"}
                </button>
              )}
            </div>

            {templates.length === 0 ? (
              <div className="bg-white shadow-md rounded-lg p-10 text-center text-gray-400 text-sm">
                {isBanglaMode ? "কোনো টেমপ্লেট পাওয়া যায়নি।" : "No templates found. Click \"Add Template\" to create one."}
              </div>
            ) : (
              <div className="bg-white shadow-md rounded-lg overflow-hidden">
                <table className="min-w-full">
                  <thead className="bg-gray-200 text-center">
                    <tr>
                      <th className="py-2 px-4 text-left">#</th>
                      <th className="py-2 px-4 text-left">{isBanglaMode ? "টেমপ্লেটের নাম" : "Template Name"}</th>
                      <th className="py-2 px-4 text-center">{isBanglaMode ? "মডিউল" : "Module"}</th>
                      <th className="py-2 px-4 text-center">{isBanglaMode ? "অবস্থা" : "Status"}</th>
                      <th className="py-2 px-4 text-right">{isBanglaMode ? "ক্রিয়া" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {templates.map((tpl, i) => (
                      <tr key={tpl.id} className="border-t hover:bg-gray-100">
                        <td className="py-2 px-4 text-left text-gray-500 text-sm">{isBanglaMode ? convertToBengaliNumbers(i + 1) : i + 1}</td>
                        <td className="py-2 px-4 text-left">
                          <p className="text-sm font-semibold text-gray-800">{tpl.template_name}</p>
                          <p className="text-xs text-gray-500 mt-0.5 font-mono line-clamp-1">{tpl.message_body}</p>
                        </td>
                        <td className="py-2 px-4 text-center">
                          {tpl.module ? (
                            <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full">
                              {tpl.module.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="py-2 px-4 text-center">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tpl.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-500"}`}>
                            {tpl.is_active ? (isBanglaMode ? "সক্রিয়" : "Active") : (isBanglaMode ? "নিষ্ক্রিয়" : "Inactive")}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {canEdit && (
                              <button onClick={() => openEditTemplate(tpl)} title={isBanglaMode ? "সম্পাদনা" : "Edit"} className="p-1 text-yellow-600 rounded hover:bg-yellow-100">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                  <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                </svg>
                              </button>
                            )}
                            {canDelete && (
                              <button onClick={() => setDeleteConfirmId(tpl.id)} title={isBanglaMode ? "মুছুন" : "Delete"} className="p-1 text-red-600 rounded hover:bg-red-100">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ───────── TAB: Balance ───────── */}
        {activeTab === "process" && (
          <div className="w-11/12 max-w-5xl mb-8">
            <div className="bg-white shadow-md rounded-2xl p-8 flex flex-col items-center gap-4">
              <span className="text-gray-500 text-sm">{isBanglaMode ? "পাওয়া যাচ্ছে ব্যালেন্স" : "Available Balance"}</span>
              <div className="bg-green-50 border border-green-200 rounded-2xl px-20 py-10 flex flex-col items-center gap-1">
                {balanceLoading ? (
                  <span className="text-gray-400 text-sm animate-pulse">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</span>
                ) : smsBalance !== null ? (
                  <span className="text-5xl font-bold text-green-700">৳ {Number(smsBalance).toLocaleString("en-IN")}</span>
                ) : (
                  <span className="text-3xl font-bold text-gray-300">—</span>
                )}
                <span className="text-xs text-gray-400 mt-1">{isBanglaMode ? "টাকা" : "Taka"}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ───────── Modal: Add / Edit Template ───────── */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 px-4">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
              <h2 className="text-base font-semibold text-gray-800">
                {isEditingTemplate
                  ? (isBanglaMode ? "টেমপ্লেট সম্পাদনা করুন" : "Edit Template")
                  : (isBanglaMode ? "নতুন টেমপ্লেট যোগ করুন" : "Add New Template")}
              </h2>
              <button onClick={() => { setIsTemplateModalOpen(false); resetTemplateForm(); }} className="text-gray-400 hover:text-red-500 text-xl leading-none">✕</button>
            </div>

            {/* Body */}
            <div className="px-5 py-5 space-y-4">
              <div>
                <label className={labelClass}>{isBanglaMode ? "টেমপ্লেটের নাম" : "Template Name"}</label>
                <input type="text" value={templateForm.template_name} onChange={(e) => setTemplateForm({ ...templateForm, template_name: e.target.value })} placeholder={isBanglaMode ? "উদাহরণ: বিক্রয় নিশ্চিতকরণ" : "e.g. Sale Confirmation"} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{isBanglaMode ? "মডিউল / ইভেন্ট" : "Module / Event"}</label>
                <select value={templateForm.module} onChange={(e) => setTemplateForm({ ...templateForm, module: e.target.value })} className={inputClass}>
                              <option value="">-- Select Module --</option>
                              {moduleOptions.map((m) => <option key={m} value={m}>{m.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass}>{isBanglaMode ? "ভেরিয়েবল (ক্লিক করে যোগ করুন)" : "Variables (click to insert)"}</label>
                <div className="flex flex-wrap gap-1.5">
                  {currentPlaceholders.map((ph) => (
                    <button key={ph} type="button" onClick={() => insertPlaceholder(ph)} className="text-xs px-2 py-1 rounded bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 font-mono">
                      {ph}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass}>{isBanglaMode ? "বার্তার ফরম্যাট" : "Message Body"}</label>
                <textarea
                  rows={5}
                  value={templateForm.message_body}
                  onChange={(e) => setTemplateForm({ ...templateForm, message_body: e.target.value })}
                  placeholder={isBanglaMode ? "বার্তা লিখুন। ভেরিয়েবল ব্যবহার করুন।" : "Write your message. Use variables like {customer_name}, {amount}, etc."}
                  className="border border-gray-300 rounded p-2 w-full text-sm font-mono focus:outline-none focus:ring-1 focus:ring-blue-400 resize-none"
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>{isBanglaMode ? "ভেরিয়েবলগুলো পাঠানোর সময় স্বয়ংক্রিয়ভাবে প্রতিস্থাপিত হবে।" : "Variables will be auto-replaced when SMS is sent."}</span>
                  <span>{templateForm.message_body.length} chars</span>
                </div>
              </div>
              {templateForm.message_body && (
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-1">{isBanglaMode ? "প্রিভিউ" : "Preview"}</label>
                  <div className="bg-gray-50 border border-gray-200 rounded p-3 text-sm text-gray-700 font-mono whitespace-pre-wrap">
                    {previewText(templateForm.message_body)}
                  </div>
                </div>
              )}
              <div className="flex items-center gap-3">
                <div onClick={() => setTemplateForm({ ...templateForm, is_active: !templateForm.is_active })} className={`w-10 h-5 rounded-full cursor-pointer flex items-center px-0.5 transition-colors ${templateForm.is_active ? "bg-green-500" : "bg-gray-300"}`}>
                  <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${templateForm.is_active ? "translate-x-5" : "translate-x-0"}`} />
                </div>
                <span className="text-sm text-gray-600">{templateForm.is_active ? (isBanglaMode ? "সক্রিয়" : "Active") : (isBanglaMode ? "নিষ্ক্রিয়" : "Inactive")}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-gray-200 bg-gray-50">
              <button onClick={() => { setIsTemplateModalOpen(false); resetTemplateForm(); }} className="px-4 py-2 rounded text-sm bg-gray-200 text-gray-700 hover:bg-gray-300">
                {isBanglaMode ? "বাতিল" : "Cancel"}
              </button>
              <button onClick={handleSaveTemplate} disabled={loading} className="px-4 py-2 rounded text-sm bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50">
                {loading ? (isBanglaMode ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBanglaMode ? "সংরক্ষণ করুন" : "Save Template")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────── Modal: Delete Confirm ───────── */}
      {deleteConfirmId && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 px-4">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-sm text-center">
            <h3 className="text-base font-semibold text-gray-800 mb-2">{isBanglaMode ? "নিশ্চিত করুন" : "Confirm Delete"}</h3>
            <p className="text-sm text-gray-500 mb-5">{isBanglaMode ? "এই টেমপ্লেটটি মুছে ফেলতে চান?" : "Are you sure you want to delete this template?"}</p>
            <div className="flex justify-center gap-2">
              <button onClick={() => setDeleteConfirmId(null)} className="px-4 py-2 rounded text-sm bg-gray-200 text-gray-700 hover:bg-gray-300">{isBanglaMode ? "বাতিল" : "Cancel"}</button>
              <button onClick={() => handleDeleteTemplate(deleteConfirmId)} disabled={loading} className="px-4 py-2 rounded text-sm bg-red-500 text-white hover:bg-red-600 disabled:opacity-50">{isBanglaMode ? "মুছুন" : "Delete"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
