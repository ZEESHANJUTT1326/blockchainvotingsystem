import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import * as api from "../services/api";

interface Admin {
  id: string;
  email: string;
  name: string;
  walletAddress?: string;
}

interface Voter {
  id: string;
  email: string;
  fullName: string;
  walletAddress?: string;
  forcePasswordChange: boolean;
}

interface AuthContextType {
  admin: Admin | null;
  voter: Voter | null;
  loading: boolean;
  adminLogin: (email: string, password: string) => Promise<void>;
  adminRegister: (data: { email: string; password: string; name: string }) => Promise<void>;
  adminLogout: () => void;
  voterLogin: (email: string, password: string) => Promise<{ forcePasswordChange: boolean }>;
  voterChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  voterLogout: () => void;
  linkWallet: (address: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [voter, setVoter] = useState<Voter | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const storedAdminToken = localStorage.getItem("adminToken");
      const storedVoterToken = localStorage.getItem("voterToken");

      if (storedAdminToken) {
        const response = await api.getAdminMe();
        setAdmin(response.admin);
      } else if (storedVoterToken) {
        const response = await api.getVoterMe();
        setVoter(response.voter);
      }
    } catch (error) {
      console.error("Auth check failed:", error);
      localStorage.removeItem("adminToken");
      localStorage.removeItem("voterToken");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (email: string, password: string) => {
    const response = await api.adminLogin(email, password);
    setAdmin(response.admin);
  };

  const handleAdminRegister = async (data: { email: string; password: string; name: string }) => {
    const response = await api.adminRegister(data);
    setAdmin(response.admin);
  };

  const handleAdminLogout = () => {
    api.adminLogout();
    setAdmin(null);
  };

  const handleVoterLogin = async (email: string, password: string) => {
    const response = await api.voterLogin(email, password);
    setVoter(response.voter);
    return { forcePasswordChange: response.requirePasswordChange };
  };

  const handleVoterChangePassword = async (currentPassword: string, newPassword: string) => {
    await api.voterChangePassword(currentPassword, newPassword);
    if (voter) {
      setVoter({ ...voter, forcePasswordChange: false });
    }
  };

  const handleVoterLogout = () => {
    api.voterLogout();
    setVoter(null);
  };

  const handleLinkWallet = async (address: string) => {
    await api.linkVoterWallet(address);
    if (voter) {
      setVoter({ ...voter, walletAddress: address });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        voter,
        loading,
        adminLogin: handleAdminLogin,
        adminRegister: handleAdminRegister,
        adminLogout: handleAdminLogout,
        voterLogin: handleVoterLogin,
        voterChangePassword: handleVoterChangePassword,
        voterLogout: handleVoterLogout,
        linkWallet: handleLinkWallet,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
