"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import ErpHeader from "../../../_components/ErpHeader";
import ErpSidebar from "../../../_components/ErpSidebar";
import { useModulePermissions } from "../../../_components/PermissionsContext";

const AccessRole = () => {
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [isBarMode, setIsBarMode] = useState(false);
  const [isBanglaMode, setIsBanglaMode] = useState(false);
  const { canSee, canAdd, canEdit, canDelete, loaded } = useModulePermissions("administration", "access_role");

  const [accessRoles, setAccessRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState(null);

  // Flat rows fetched from DB
  const [allRows, setAllRows] = useState([]);
  const [loadingModules, setLoadingModules] = useState(false);

  // permissions keyed by "module_key|sub_module_key"
  const [permissions, setPermissions] = useState({});

  const [loadingRoles, setLoadingRoles] = useState(false);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const savedBarMode = localStorage.getItem("isBarMode") === "true";
    const savedBanglaMode = localStorage.getItem("isBanglaMode") === "true";
    const savedUserId = localStorage.getItem("user_id");
    setIsBarMode(savedBarMode);
    setIsBanglaMode(savedBanglaMode);
    setUserId(savedUserId);
  }, []);

  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await axios.get("/api/auth/token");
        if (res.data?.token) setToken(res.data.token);
      } catch (e) {
        console.error("Token fetch failed:", e);
      }
    };
    fetchToken();
  }, []);

  useEffect(() => {
    if (token) {
      fetchAccessRoles();
      fetchModules();
    }
  }, [token]);

  const fetchAccessRoles = async () => {
    setLoadingRoles(true);
    try {
      const res = await axios.get("/api/auth/administration/access_role", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) setAccessRoles(res.data.data || []);
    } catch (e) {
      console.error("Error fetching access roles:", e);
    } finally {
      setLoadingRoles(false);
    }
  };

  const fetchModules = async () => {
    setLoadingModules(true);
    try {
      const res = await axios.get("/api/auth/administration/access_role/modules", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.success) setAllRows(res.data.data || []);
    } catch (e) {
      console.error("Error fetching modules:", e);
    } finally {
      setLoadingModules(false);
    }
  };

  const fetchPermissions = useCallback(
    async (roleId) => {
      setLoadingPermissions(true);
      setPermissions({});
      try {
        const res = await axios.get(
          "/api/auth/administration/access_role/permissions",
          {
            params: { access_id: roleId },
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (res.data?.success) {
          const map = {};
          (res.data.data || []).forEach((p) => {
            const k = `${p.module_key}|${p.sub_module_key}`;
            map[k] = {
              can_see: !!p.can_see,
              can_add: !!p.can_add,
              can_edit: !!p.can_edit,
              can_delete: !!p.can_delete,
            };
          });
          setPermissions(map);
        }
      } catch (e) {
        console.error("Error fetching permissions:", e);
      } finally {
        setLoadingPermissions(false);
      }
    },
    [token]
  );

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    setFeedback("");
    fetchPermissions(role.id);
  };

  const getKey = (row) => `${row.module_key}|${row.sub_module_key}`;
  const getPermission = (row, field) => permissions[getKey(row)]?.[field] || false;

  const togglePermission = (row, field) => {
    const k = getKey(row);
    setPermissions((prev) => ({
      ...prev,
      [k]: {
        can_see: false, can_add: false, can_edit: false, can_delete: false,
        ...prev[k],
        [field]: !(prev[k]?.[field] || false),
      },
    }));
  };

  const toggleRowAll = (row) => {
    const k = getKey(row);
    const p = permissions[k];
    const allOn = p?.can_see && p?.can_add && p?.can_edit && p?.can_delete;
    setPermissions((prev) => ({
      ...prev,
      [k]: { can_see: !allOn, can_add: !allOn, can_edit: !allOn, can_delete: !allOn },
    }));
  };

  const toggleColumn = (field) => {
    const allOn = allRows.every((row) => getPermission(row, field));
    const updated = { ...permissions };
    allRows.forEach((row) => {
      const k = getKey(row);
      updated[k] = {
        can_see: false, can_add: false, can_edit: false, can_delete: false,
        ...updated[k],
        [field]: !allOn,
      };
    });
    setPermissions(updated);
  };

  const handleSave = async () => {
    if (!selectedRole) return;
    setSaving(true);
    setFeedback("");
    try {
      const permissionsArray = allRows.map((row) => {
        const p = permissions[getKey(row)] || {};
        return {
          module_key: row.module_key,
          sub_module_key: row.sub_module_key,
          can_see: p.can_see ? 1 : 0,
          can_add: p.can_add ? 1 : 0,
          can_edit: p.can_edit ? 1 : 0,
          can_delete: p.can_delete ? 1 : 0,
        };
      });

      const res = await axios.post(
        "/api/auth/administration/access_role/permissions",
        { access_id: selectedRole.id, permissions: permissionsArray, updated_by: userId },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setFeedback(
        res.data?.success
          ? isBanglaMode ? "অনুমতি সফলভাবে সংরক্ষিত হয়েছে!" : "Permissions saved successfully!"
          : isBanglaMode ? "অনুমতি সংরক্ষণ ব্যর্থ হয়েছে।" : "Failed to save permissions."
      );
    } catch (e) {
      console.error("Error saving permissions:", e);
      setFeedback(isBanglaMode ? "একটি ত্রুটি ঘটেছে।" : "An error occurred.");
    } finally {
      setSaving(false);
    }
  };

  const handleBarModeChange = (v) => { setIsBarMode(v); localStorage.setItem("isBarMode", v); };
  const handleLanguageChange = (v) => { setIsBanglaMode(v); localStorage.setItem("isBanglaMode", v); };

  // Group rows by module_key for rendering
  const groupedRows = useMemo(() => {
    const g = {};
    allRows.forEach((row) => {
      if (!g[row.module_key]) g[row.module_key] = [];
      g[row.module_key].push(row);
    });
    return g;
  }, [allRows]);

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
        <div className="flex flex-col items-center py-6 px-4 w-full">
          <h1 className="text-2xl font-bold mb-6">
            {isBanglaMode ? "অ্যাক্সেস রোল ব্যবস্থাপনা" : "Access Role Management"}
          </h1>

          <div className="flex flex-col md:flex-row gap-4 w-11/12 max-w-7xl">
            {/* Left Panel: Role List */}
            <div className="w-full md:w-64 flex-shrink-0">
              <div className="bg-white rounded-lg shadow-md overflow-hidden">
                <div className="bg-gray-200 py-2 px-4 font-semibold text-sm text-gray-700">
                  {isBanglaMode ? "রোল তালিকা" : "Role List"}
                </div>
                {loadingRoles ? (
                  <p className="p-4 text-gray-500 text-sm">{isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}</p>
                ) : accessRoles.length === 0 ? (
                  <p className="p-4 text-gray-500 text-sm">{isBanglaMode ? "কোনো রোল নেই" : "No roles found"}</p>
                ) : (
                  <ul>
                    {accessRoles.map((role) => (
                      <li key={role.id}>
                        <button
                          onClick={() => handleRoleSelect(role)}
                          className={`w-full text-left px-4 py-2 text-sm border-t hover:bg-gray-100 transition-colors ${
                            selectedRole?.id === role.id
                              ? "bg-blue-50 text-blue-700 font-semibold border-l-4 border-l-blue-500"
                              : "text-gray-700"
                          }`}
                        >
                          {role.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Right Panel: Permissions Table */}
            <div style={{ flex: 1, minWidth: 0, width: '100%' }}>
              {!selectedRole ? (
                <div className="bg-white shadow-md rounded-lg p-8 text-center text-gray-400">
                  {isBanglaMode
                    ? "অনুমতি পরিচালনা করতে বাম থেকে একটি রোল নির্বাচন করুন"
                    : "Select a role from the left to manage its permissions"}
                </div>
              ) : (
                <div className="bg-white shadow-md rounded-lg">
                  <div className="flex items-center justify-between py-2 px-4 border-b border-gray-200">
                    <span className="font-semibold text-gray-700">
                      {isBanglaMode ? "অনুমতি:" : "Permissions:"}{" "}
                      <span className="font-bold text-blue-700">{selectedRole.name}</span>
                    </span>
                    {canEdit && <button
                      onClick={handleSave}
                      disabled={saving}
                      className="bg-blue-500 text-white px-4 py-2 rounded disabled:opacity-60 text-sm"
                    >
                      {saving
                        ? isBanglaMode ? "সংরক্ষণ হচ্ছে..." : "Saving..."
                        : isBanglaMode ? "অনুমতি সংরক্ষণ করুন" : "Save Permissions"}
                    </button>}
                  </div>

                  {feedback && (
                    <div className={`px-4 py-2 text-sm font-medium ${
                      feedback.includes("success") || feedback.includes("???")
                        ? "bg-green-50 text-green-700"
                        : "bg-red-50 text-red-700"
                    }`}>
                      {feedback}
                    </div>
                  )}

                  {loadingPermissions || loadingModules ? (
                    <p className="p-6 text-center text-gray-500">
                      {isBanglaMode ? "লোড হচ্ছে..." : "Loading..."}
                    </p>
                  ) : (
                    <div style={{ overflowX: 'auto', width: '100%' }}>
                      <table style={{ minWidth: '600px', width: '100%' }} className="bg-white">
                        <thead className="bg-gray-200">
                          <tr>
                            <th className="py-2 px-4 text-left">
                              {isBanglaMode ? "মডিউল" : "Module"}
                            </th>
                            <th className="py-2 px-4 text-center">
                              {isBanglaMode ? "উপ-মডিউল" : "Sub-Module"}
                            </th>
                            <th className="py-2 px-4 cursor-pointer hover:bg-gray-300 select-none text-center" onClick={() => toggleColumn("can_see")}>
                              {isBanglaMode ? "দেখুন" : "See"}
                            </th>
                            <th className="py-2 px-4 cursor-pointer hover:bg-gray-300 select-none text-center" onClick={() => toggleColumn("can_add")}>
                              {isBanglaMode ? "যোগ" : "Add"}
                            </th>
                            <th className="py-2 px-4 cursor-pointer hover:bg-gray-300 select-none text-center" onClick={() => toggleColumn("can_edit")}>
                              {isBanglaMode ? "সম্পাদনা" : "Edit"}
                            </th>
                            <th className="py-2 px-4 cursor-pointer hover:bg-gray-300 select-none text-center" onClick={() => toggleColumn("can_delete")}>
                              {isBanglaMode ? "মুছুন" : "Delete"}
                            </th>
                            <th className="py-2 px-4 text-right">
                              {isBanglaMode ? "সব" : "All"}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(groupedRows).map(([, rows]) =>
                            rows.map((row, idx) => (
                              <tr key={`${row.module_key}-${row.sub_module_key}-${idx}`} className="border-t hover:bg-gray-100">
                                {idx === 0 ? (
                                  <td
                                    rowSpan={rows.length}
                                    className="py-2 px-4 font-semibold text-blue-700 align-middle bg-blue-50 border-r border-gray-200 text-left"
                                  >
                                    {isBanglaMode ? row.module_name_bn : row.module_name}
                                  </td>
                                ) : null}
                                <td className="py-2 px-4 text-center">
                                  {row.sub_module_key
                                    ? (isBanglaMode ? row.sub_module_name_bn : row.sub_module_name)
                                    : <span className="text-gray-400 italic text-xs">{isBanglaMode ? "(মডিউল স্তর)" : "(module level)"}</span>
                                  }
                                </td>
                                {["can_see", "can_add", "can_edit", "can_delete"].map((field) => (
                                  <td key={field} className="py-2 px-4 text-center">
                                    <input
                                      type="checkbox"
                                      checked={getPermission(row, field)}
                                      onChange={() => togglePermission(row, field)}
                                      className="w-4 h-4 accent-blue-600 cursor-pointer"
                                    />
                                  </td>
                                ))}
                                <td className="py-2 px-4 text-right">
                                  <input
                                    type="checkbox"
                                    checked={
                                      getPermission(row, "can_see") &&
                                      getPermission(row, "can_add") &&
                                      getPermission(row, "can_edit") &&
                                      getPermission(row, "can_delete")
                                    }
                                    onChange={() => toggleRowAll(row)}
                                    className="w-4 h-4 accent-green-600 cursor-pointer"
                                  />
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="flex justify-end px-4 py-3 border-t border-gray-200">
                    {canEdit && <button
                      onClick={handleSave}
                      disabled={saving}
                      className="bg-blue-500 text-white px-4 py-2 rounded disabled:opacity-60"
                    >
                      {saving
                        ? isBanglaMode ? "সংরক্ষণ হচ্ছে..." : "Saving..."
                        : isBanglaMode ? "অনুমতি সংরক্ষণ করুন" : "Save Permissions"}
                    </button>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default AccessRole;
