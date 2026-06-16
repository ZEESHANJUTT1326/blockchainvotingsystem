import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import * as api from "../../services/api";
import {
  Vote,
  LayoutDashboard,
  PlusCircle,
  Users,
  Settings,
  LogOut,
  Calendar,
  CheckCircle,
  Clock,
  AlertTriangle,
  TrendingUp,
} from "lucide-react";

interface Election {
  id: string;
  title: string;
  description?: string;
  status: string;
  created_at: string;
  start_date?: string;
  end_date?: string;
}

interface Stats {
  totalElections: number;
  activeElections: number;
  totalVoters: number;
  activeVoters: number;
  totalVotes: number;
}

export default function AdminDashboard() {
  const { admin, adminLogout } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [elections, setElections] = useState<Election[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsRes, electionsRes] = await Promise.all([api.getAdminStats(), api.getElections()]);
      setStats(statsRes.stats);
      setElections(electionsRes.elections);
    } catch (error) {
      console.error("Failed to load data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    adminLogout();
    navigate("/admin/login");
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
      case "ended":
        return "bg-slate-500/20 text-slate-400 border-slate-500/30";
      case "draft":
      default:
        return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "Not set";
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-cyan-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 flex">
      {/* Sidebar */}
      <aside
        className={`${sidebarOpen ? "w-64" : "w-20"} bg-slate-800 border-r border-slate-700 flex flex-col transition-all duration-300`}
      >
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
              <Vote className="w-5 h-5 text-white" />
            </div>
            {sidebarOpen && <span className="font-semibold text-white">Voting Admin</span>}
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <NavItem
            icon={<LayoutDashboard className="w-5 h-5" />}
            label="Dashboard"
            active
            collapsed={!sidebarOpen}
            onClick={() => navigate("/admin/dashboard")}
          />
          <NavItem
            icon={<PlusCircle className="w-5 h-5" />}
            label="Create Election"
            collapsed={!sidebarOpen}
            onClick={() => navigate("/admin/elections/create")}
          />
          <NavItem
            icon={<Users className="w-5 h-5" />}
            label="Manage Voters"
            collapsed={!sidebarOpen}
            onClick={() => navigate("/admin/voters")}
          />
          <NavItem
            icon={<Settings className="w-5 h-5" />}
            label="Settings"
            collapsed={!sidebarOpen}
            onClick={() => {}}
          />
        </nav>

        <div className="p-4 border-t border-slate-700">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <LogOut className="w-5 h-5" />
            {sidebarOpen && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {/* Header */}
        <header className="bg-slate-800/50 border-b border-slate-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">Dashboard</h1>
              <p className="text-slate-400">Welcome back, {admin?.name}</p>
            </div>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg bg-slate-700 text-slate-400 hover:text-white"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="p-6">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            <StatCard
              title="Total Elections"
              value={stats?.totalElections || 0}
              icon={<Vote className="w-6 h-6" />}
              color="cyan"
            />
            <StatCard
              title="Active"
              value={stats?.activeElections || 0}
              icon={<CheckCircle className="w-6 h-6" />}
              color="emerald"
            />
            <StatCard
              title="Total Voters"
              value={stats?.totalVoters || 0}
              icon={<Users className="w-6 h-6" />}
              color="blue"
            />
            <StatCard
              title="Active Voters"
              value={stats?.activeVoters || 0}
              icon={<Users className="w-6 h-6" />}
              color="purple"
            />
            <StatCard
              title="Total Votes"
              value={stats?.totalVotes || 0}
              icon={<TrendingUp className="w-6 h-6" />}
              color="amber"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-4 mb-8">
            <Link
              to="/admin/elections/create"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold hover:opacity-90"
            >
              <PlusCircle className="w-5 h-5" />
              Create New Election
            </Link>
            <Link
              to="/admin/voters"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-slate-700 text-white font-semibold hover:bg-slate-600"
            >
              <Users className="w-5 h-5" />
              Manage Voters
            </Link>
          </div>

          {/* Elections List */}
          <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Elections</h2>
              <Link to="/admin/elections/create" className="text-cyan-400 hover:text-cyan-300 text-sm">
                View All
              </Link>
            </div>

            {elections.length === 0 ? (
              <div className="p-12 text-center">
                <AlertTriangle className="w-12 h-12 text-slate-500 mx-auto mb-4" />
                <p className="text-slate-400">No elections created yet</p>
                <Link
                  to="/admin/elections/create"
                  className="mt-4 inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300"
                >
                  <PlusCircle className="w-4 h-4" />
                  Create your first election
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-700">
                {elections.slice(0, 5).map((election) => (
                  <div key={election.id} className="px-6 py-4 hover:bg-slate-700/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium text-white">{election.title}</h3>
                        <div className="flex items-center gap-4 mt-1 text-sm text-slate-400">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {formatDate(election.start_date)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {election.status === "active" ? "In Progress" : election.status}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(election.status)}`}>
                          {election.status.charAt(0).toUpperCase() + election.status.slice(1)}
                        </span>
                        <Link
                          to={`/admin/elections/${election.id}`}
                          className="px-4 py-2 rounded-lg bg-slate-700 text-white text-sm hover:bg-slate-600"
                        >
                          Manage
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function NavItem({
  icon,
  label,
  active,
  collapsed,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  collapsed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
        active ? "bg-cyan-500/20 text-cyan-400" : "text-slate-400 hover:bg-slate-700 hover:text-white"
      }`}
    >
      {icon}
      {!collapsed && <span>{label}</span>}
    </button>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) {
  const colors: Record<string, string> = {
    cyan: "from-cyan-500/20 to-cyan-500/5 border-cyan-500/30 text-cyan-400",
    emerald: "from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-400",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400",
    purple: "from-purple-500/20 to-purple-500/5 border-purple-500/30 text-purple-400",
    amber: "from-amber-500/20 to-amber-500/5 border-amber-500/30 text-amber-400",
  };

  return (
    <div className={`bg-gradient-to-br ${colors[color]} border rounded-xl p-4`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-slate-400 text-sm">{title}</span>
        {icon}
      </div>
      <p className="text-3xl font-bold text-white">{value}</p>
    </div>
  );
}
