"use client";
import { createContext, useContext, useState, useEffect } from "react";
import axios from "axios";

const PermissionsContext = createContext({
  permissions: {},
  accessRole: "",
  isAdmin: false,
  loaded: false,
  hasPermissionInModule: () => true,
});

export const usePermissionsContext = () => useContext(PermissionsContext);

/**
 * Hook to get permissions for a specific module/submodule.
 * If no permissions are configured for the role, defaults to full access.
 */
export const useModulePermissions = (moduleKey, subModuleKey) => {
  const ctx = useContext(PermissionsContext);
  const { permissions, loaded, isAdmin } = ctx;

  // Not loaded yet
  if (!loaded) {
    return { canSee: true, canAdd: true, canEdit: true, canDelete: true, isAdmin: false, loaded: false };
  }

  const key = `${moduleKey}|${subModuleKey}`;
  const p = permissions[key];

  // If no permission record exists for this module/submodule, deny access
  if (!p) {
    return { canSee: false, canAdd: false, canEdit: false, canDelete: false, isAdmin, loaded: true };
  }

  return {
    canSee: !!p.can_see,
    canAdd: !!p.can_add,
    canEdit: !!p.can_edit,
    canDelete: !!p.can_delete,
    isAdmin,
    loaded: true,
  };
};

export const PermissionsProvider = ({ children }) => {
  const [permissions, setPermissions] = useState({});
  const [accessRole, setAccessRole] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const fetchPermissions = async () => {
      try {
        // First get the token, just like all other components do
        const tokenRes = await axios.get("/api/auth/token");
        const token = tokenRes.data?.token;
        if (!token) {
          setLoaded(true);
          return;
        }
        const res = await axios.get("/api/auth/user/permissions", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data?.success) {
          const map = {};
          (res.data.permissions || []).forEach((p) => {
            map[`${p.module_key}|${p.sub_module_key}`] = p;
          });
          setPermissions(map);
          const role = res.data.access_role || "";
          setAccessRole(role);
          const roleLower = role.toLowerCase().trim();
          setIsAdmin(
            roleLower === "admin" ||
            roleLower === "super admin" ||
            roleLower === "superadmin" ||
            roleLower === "super_admin"
          );
        }
      } catch (e) {
        // On error, allow full access
      } finally {
        setLoaded(true);
      }
    };
    fetchPermissions();
  }, []);

  /**
   * Returns true if user can see ANY submodule within the given module.
   * Used by the sidebar to show/hide top-level menu items.
   */
  const hasPermissionInModule = (moduleKey) => {
    if (!loaded) return true; // still loading — don't flash empty sidebar
    const entries = Object.entries(permissions).filter(([k]) =>
      k.startsWith(`${moduleKey}|`)
    );
    if (entries.length === 0) return false; // no entries = no access
    return entries.some(([, p]) => !!p.can_see);
  };

  const canSeeSubModule = (moduleKey, subModuleKey) => {
    if (!loaded) return true;
    const key = `${moduleKey}|${subModuleKey}`;
    const p = permissions[key];
    if (!p) return false;
    return !!p.can_see;
  };

  return (
    <PermissionsContext.Provider
      value={{ permissions, accessRole, isAdmin, loaded, hasPermissionInModule, canSeeSubModule }}
    >
      {children}
    </PermissionsContext.Provider>
  );
};

export default PermissionsContext;
