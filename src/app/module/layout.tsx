import { PermissionsProvider } from "../_components/PermissionsContext";

export const metadata = {
  title: 'Nexora ERP',
  description: "It's not just a mill, it's think about future.",
}

export default function ModuleLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <PermissionsProvider>{children}</PermissionsProvider>;
}
