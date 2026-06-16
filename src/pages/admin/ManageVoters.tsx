import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import * as api from "../../services/api";
import { ArrowLeft, Users, Search, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";

interface Voter {
  id: string;
  email: string;
  full_name: string;
  wallet_address?: string;
  is_active: boolean;
  force_password_change: boolean;
  created_at: string;
  last_login?: string;
}

export default function ManageVoters() {
  const [voters, setVoters] = useState<Voter[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");

  useEffect(() => {
    loadVoters();
  }, [page, search]);

  const loadVoters = async () => {
    setLoading(true);
    try {
      const res = await api.getVoters(page, 20, search || undefined);
      setVoters(res.voters);
      setTotalPages(res.pagination.pages);
    } catch (error) {
      console.error("Failed to load voters:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddVoter = async () => {
    if (!newEmail.trim()) return;

    setActionLoading("add");
    try {
      const result = await api.createVoter({ email: newEmail, fullName: newName || undefined });
      setShowAddModal(false);
      setNewEmail("");
      setNewName("");
      loadVoters();
      if (result.generatedPassword) {
        alert(`Voter created! Password: ${result.generatedPassword}\n\nPlease share this with the voter.`);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to add voter");
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleActive = async (voter: Voter) => {
    setActionLoading(voter.id);
    try {
      await api.updateVoter(voter.id, { isActive: !voter.is_active });
      loadVoters();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to update voter");
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetPassword = async (voter: Voter) => {
    if (!confirm(`Reset password for ${voter.email}?`)) return;

    setActionLoading(voter.id);
    try {
      const result = await api.updateVoter(voter.id, { resetPassword: true });
      if (result.newPassword) {
        alert(`Password reset for ${voter.email}!\n\nNew password: ${result.newPassword}`);
      } else {
        alert("Password has been reset.");
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to reset password");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (voter: Voter) => {
    if (!confirm(`Delete ${voter.email}? This cannot be undone.`)) return;

    setActionLoading(voter.id);
    try {
      await api.deleteVoter(voter.id);
      loadVoters();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to delete voter");
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              to="/admin/dashboard"
              className="p-2 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-white"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-white">Manage Voters</h1>
              <p className="text-slate-400 text-sm">Add and manage voter accounts</p>
            </div>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 rounded-lg bg-cyan-500 text-white font-semibold hover:bg-cyan-600 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Voter
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by email or name..."
              className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-12 pr-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Table */}
        <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
          {loading ? (
            <div className="p-12 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-400 mx-auto" />
            </div>
          ) : voters.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="w-12 h-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No voters found</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="px-6 py-4 text-left text-slate-400 text-sm font-medium">Email</th>
                  <th className="px-6 py-4 text-left text-slate-400 text-sm font-medium">Name</th>
                  <th className="px-6 py-4 text-left text-slate-400 text-sm font-medium">Wallet</th>
                  <th className="px-6 py-4 text-left text-slate-400 text-sm font-medium">Status</th>
                  <th className="px-6 py-4 text-left text-slate-400 text-sm font-medium">Created</th>
                  <th className="px-6 py-4 text-right text-slate-400 text-sm font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {voters.map((voter) => (
                  <tr key={voter.id} className="hover:bg-slate-700/50">
                    <td className="px-6 py-4 text-white">{voter.email}</td>
                    <td className="px-6 py-4 text-slate-300">{voter.full_name || "-"}</td>
                    <td className="px-6 py-4">
                      {voter.wallet_address ? (
                        <span className="text-cyan-400 text-sm font-mono">
                          {voter.wallet_address.slice(0, 6)}...{voter.wallet_address.slice(-4)}
                        </span>
                      ) : (
                        <span className="text-slate-500">Not linked</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 rounded text-xs ${
                          voter.is_active ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"
                        }`}
                      >
                        {voter.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-400 text-sm">{formatDate(voter.created_at)}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleResetPassword(voter)}
                          disabled={actionLoading === voter.id}
                          className="p-2 rounded text-slate-400 hover:text-amber-400 hover:bg-amber-500/20"
                          title="Reset password"
                        >
                          {actionLoading === voter.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RefreshCw className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => handleToggleActive(voter)}
                          disabled={actionLoading === voter.id}
                          className={`px-3 py-1.5 rounded text-sm ${
                            voter.is_active
                              ? "bg-red-500/20 text-red-400 hover:bg-red-500/30"
                              : "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                          }`}
                        >
                          {voter.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          onClick={() => handleDelete(voter)}
                          disabled={actionLoading === voter.id}
                          className="p-2 rounded text-red-400 hover:bg-red-500/20"
                          title="Delete voter"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-4 py-2 rounded-lg bg-slate-700 text-white disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-slate-400">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="px-4 py-2 rounded-lg bg-slate-700 text-white disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </main>

      {/* Add Voter Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl p-6 w-full max-w-md border border-slate-700">
            <h3 className="text-lg font-semibold text-white mb-4">Add New Voter</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Email *</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-cyan-500"
                  placeholder="voter@email.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Full Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-cyan-500"
                  placeholder="John Doe"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-700 text-white hover:bg-slate-600"
              >
                Cancel
              </button>
              <button
                onClick={handleAddVoter}
                disabled={actionLoading !== null || !newEmail.trim()}
                className="px-4 py-2 rounded-lg bg-cyan-500 text-white hover:bg-cyan-600 disabled:opacity-50"
              >
                {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Voter"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
