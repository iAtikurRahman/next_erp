import { PermissionsProvider } from "../_components/PermissionsContext";

export default function DashboardLayout({ children }) {
  return <PermissionsProvider>{children}</PermissionsProvider>;
}
