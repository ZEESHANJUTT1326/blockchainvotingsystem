import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { WalletProvider } from "./context/WalletContext";

// Pages
import LandingPage from "./pages/LandingPage";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminRegister from "./pages/admin/AdminRegister";
import AdminDashboard from "./pages/admin/AdminDashboard";
import CreateElection from "./pages/admin/CreateElection";
import ManageElection from "./pages/admin/ManageElection";
import ManageVoters from "./pages/admin/ManageVoters";
import Results from "./pages/admin/Results";
import VoterLogin from "./pages/voter/VoterLogin";
import ChangePassword from "./pages/voter/ChangePassword";
import VoterDashboard from "./pages/voter/VoterDashboard";
import VotePage from "./pages/voter/VotePage";
import MyReceipts from "./pages/voter/MyReceipts";
import ElectionResults from "./pages/ElectionResults";

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-cyan-500 border-t-transparent mx-auto"></div>
        <p className="text-slate-400 mt-4">Loading...</p>
      </div>
    </div>
  );
}

// Protected Route Components
function AdminRoute({ children }: { children: React.ReactNode }) {
  const { admin, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return admin ? <>{children}</> : <Navigate to="/admin/login" />;
}

function VoterRoute({ children }: { children: React.ReactNode }) {
  const { voter, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!voter) return <Navigate to="/voter/login" />;
  if (voter.forcePasswordChange) return <Navigate to="/voter/change-password" />;
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/results/:id" element={<ElectionResults />} />

      {/* Admin Routes */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin/register" element={<AdminRegister />} />
      <Route
        path="/admin/dashboard"
        element={
          <AdminRoute>
            <AdminDashboard />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/elections/create"
        element={
          <AdminRoute>
            <CreateElection />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/elections/:id"
        element={
          <AdminRoute>
            <ManageElection />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/voters"
        element={
          <AdminRoute>
            <ManageVoters />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/results/:id"
        element={
          <AdminRoute>
            <Results />
          </AdminRoute>
        }
      />

      {/* Voter Routes */}
      <Route path="/voter/login" element={<VoterLogin />} />
      <Route path="/voter/change-password" element={<ChangePassword />} />
      <Route
        path="/voter/dashboard"
        element={
          <VoterRoute>
            <VoterDashboard />
          </VoterRoute>
        }
      />
      <Route
        path="/voter/vote/:id"
        element={
          <VoterRoute>
            <VotePage />
          </VoterRoute>
        }
      />
      <Route
        path="/voter/receipts"
        element={
          <VoterRoute>
            <MyReceipts />
          </VoterRoute>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WalletProvider>
          <AppRoutes />
        </WalletProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
