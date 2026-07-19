"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { ProfileProvider } from "./profile/ProfileContext";
import { SidebarProvider } from "./_components/SidebarContext";

function AxiosInterceptorSetup() {
  const router = useRouter();

  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401) {
          try {
            await axios.post("/api/auth/logout");
          } catch {
            // ignore logout errors
          }
          router.push("/");
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, [router]);

  return null;
}

export default function Providers({ children }) {
  return (
    <ProfileProvider>
      <SidebarProvider>
        <AxiosInterceptorSetup />
        {children}
      </SidebarProvider>
    </ProfileProvider>
  );
}
