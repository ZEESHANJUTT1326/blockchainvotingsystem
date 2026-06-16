import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import * as api from "../../services/api";
import {
  ArrowLeft,
  Play,
  Square,
  Trash2,
  Users,
  Trophy,
  Calendar,
  Clock,
  AlertCircle,
  Loader2,
  Copy,
  CheckCircle,
} from "lucide-react";

interface Candidate {
  id: string;
  candidate_id: string;
  name: string;
  party?: string;
  description?: string;
  image_url?: string;
  vote_count: number;
}

interface Election {
  id: string;
  title: string;
  description?: string;
  status: string;
  start_date?: string;
  end_date?: string;
  contract_election_id?: number;
  total_votes: number;
  created_at: string;
  candidates: Candidate[];
}

export default function ManageElection() {
  const { id } = useParams();
  const [election, setElection] = useState<Election | null>(null);
  const [voters, setVoters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"details" | "candidates" | "voters" | "results">("details");

  const [newVoterEmail, setNewVoterEmail] = useState("");
  const [newVoterName, setNewVoterName] = useState("");
  const [bulkVoters, setBulkVoters] = useState("");

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    if (!id) return;
    try {
      const [electionRes] = await Promise.all([api.getElection(id)]);
      setElection(electionRes.election);

      if (electionRes.election.status !== "draft") {
        const votersRes = await api.getElectionVoters(id);
        setVoters(votersRes.votes || []);
      }
    } catch (err) {
      setError("Failed to load election data");
    } finally {
      setLoading(false);
    }
  };

  const handleStartElection = async () => {
    if (!id || !election) return;
    if (!confirm("Are you sure you want to start this election?")) return;

    setActionLoading("start");
    try {
      await api.startElection(id);
      setElection({ ...election, status: "active" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start election");
    } finally {
      setActionLoading(null);
    }
  };

  const handleEndElection = async () => {
    if (!id || !election) return;
    if (!confirm("Are you sure you want to end this election? This cannot be undone.")) return;

    setActionLoading("end");
    try {
      await api.endElection(id);
      setElection({ ...election, status: "ended" });
      loadData(); // Refresh vote counts
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to end election");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteElection = async () => {
    if (!id || !election) return;
    if (!confirm("Are you sure you want to DELETE this election? All data will be lost.")) return;

    setActionLoading("delete");
    try {
      await api.deleteElection(id);
      window.location.href = "/admin/dashboard";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete election");
    } finally {
      setActionLoading(null);
    }
  };

  const handleAddVoter = async () => {
    if (!newVoterEmail.trim()) return;

    try {
      await api.createVoter({ email: newVoterEmail, fullName: newVoterName || undefined });
      setNewVoterEmail("");
      setNewVoterName("");
      alert("Voter created and credentials sent!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add voter");
    }
  };

  const handleBulkAddVoters = async () => {
    if (!bulkVoters.trim()) return;

    const lines = bulkVoters.split("\n").filter((l) => l.trim());
    const voters = lines.map((line) => {
      const parts = line.split(",").map((p) => p.trim());
      return { email: parts[0], fullName: parts[1] };
    });

    try {
      const result = await api.createVotersBulk(voters);
      alert(`Created ${result.results.created.length} voters. ${result.results.failed.length} failed.`);
      setBulkVoters("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add voters");
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "Not set";
    return new Date(dateStr).toLocaleString();
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      active: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
      ended: "bg-slate-500/20 text-slate-400 border-slate-500/30",
    };
    return styles[status] || styles.draft;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (!election) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <p className="text-slate-400">Election not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/admin/dashboard" className="p-2 rounded-lg text-slate-400 hover:bg-slate-700">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-white">{election.title}</h1>
                <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusBadge(election.status)}`}>
                  {election.status.toUpperCase()}
                </span>
              </div>
              {election.contract_election_id && (
                <p className="text-slate-500 text-sm mt-1">Contract ID: {election.contract_election_id}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {election.status === "draft" && (
              <>
                <button
                  onClick={handleDeleteElection}
                  disabled={actionLoading !== null}
                  className="px-4 py-2 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:opacity-50 flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
                <button
                  onClick={handleStartElection}
                  disabled={actionLoading !== null}
                  className="px-4 py-2 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-50 flex items-center gap-2"
                >
                  {actionLoading === "start" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  Start Election
                </button>
              </>
            )}
            {election.status === "active" && (
              <button
                onClick={handleEndElection}
                disabled={actionLoading !== null}
                className="px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 disabled:opacity-50 flex items-center gap-2"
              >
                {actionLoading === "end" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Square className="w-4 h-4" />
                )}
                End Election
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-slate-800/50 border-b border-slate-700">
        <div className="max-w-6xl mx-auto px-6">
          <nav className="flex gap-6">
            {(["details", "candidates", "voters", "results"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab
                    ? "text-cyan-400 border-cyan-400"
                    : "text-slate-400 border-transparent hover:text-white"
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center gap-3 text-red-400">
            <AlertCircle className="w-5 h-5" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {activeTab === "details" && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
              <h3 className="text-lg font-semibold text-white mb-4">Election Info</h3>
              <div className="space-y-4">
                <div>
                  <p className="text-slate-400 text-sm">Title</p>
                  <p className="text-white">{election.title}</p>
                </div>
                {election.description && (
                  <div>
                    <p className="text-slate-400 text-sm">Description</p>
                    <p className="text-white">{election.description}</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-slate-400 text-sm flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Start
                    </p>
                    <p className="text-white text-sm">{formatDate(election.start_date)}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-sm flex items-center gap-1">
                      <Clock className="w-3 h-3" /> End
                    </p>
                    <p className="text-white text-sm">{formatDate(election.end_date)}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
              <h3 className="text-lg font-semibold text-white mb-4">Statistics</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-900 rounded-lg p-4">
                  <p className="text-3xl font-bold text-white">{election.candidates?.length || 0}</p>
                  <p className="text-slate-400 text-sm">Candidates</p>
                </div>
                <div className="bg-slate-900 rounded-lg p-4">
                  <p className="text-3xl font-bold text-white">{election.total_votes || 0}</p>
                  <p className="text-slate-400 text-sm">Total Votes</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "candidates" && (
          <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-700">
              <h3 className="font-semibold text-white">Candidates ({election.candidates?.length || 0})</h3>
            </div>
            <div className="divide-y divide-slate-700">
              {election.candidates?.map((candidate) => (
                <div key={candidate.id} className="px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-slate-700 flex items-center justify-center text-white font-bold">
                      {candidate.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-white">{candidate.name}</p>
                      <p className="text-slate-400 text-sm">{candidate.party || "Independent"}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-cyan-400">{candidate.vote_count || 0}</p>
                    <p className="text-slate-500 text-sm">votes</p>
                  </div>
                </div>
              ))}
              {(!election.candidates || election.candidates.length === 0) && (
                <div className="px-6 py-12 text-center text-slate-400">No candidates added</div>
              )}
            </div>
          </div>
        )}

        {activeTab === "voters" && (
          <div className="space-y-6">
            {election.status === "draft" && (
              <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                <h3 className="font-semibold text-white mb-4">Add Voters</h3>

                <div className="space-y-4">
                  <div className="grid md:grid-cols-3 gap-4">
                    <input
                      type="email"
                      value={newVoterEmail}
                      onChange={(e) => setNewVoterEmail(e.target.value)}
                      placeholder="Email address"
                      className="bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-cyan-500"
                    />
                    <input
                      type="text"
                      value={newVoterName}
                      onChange={(e) => setNewVoterName(e.target.value)}
                      placeholder="Full name (optional)"
                      className="bg-slate-900 border border-slate-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      onClick={handleAddVoter}
                      className="px-6 py-2.5 rounded-lg bg-cyan-500 text-white font-semibold hover:bg-cyan-600"
                    >
                      Add Voter
                    </button>
                  </div>

                  <div>
                    <p className="text-slate-400 text-sm mb-2">Or add multiple voters (CSV: email, name)</p>
                    <textarea
                      value={bulkVoters}
                      onChange={(e) => setBulkVoters(e.target.value)}
                      placeholder="voter1@email.com, John Doe&#10;voter2@email.com, Jane Smith"
                      rows={4}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 resize-none"
                    />
                    <button
                      onClick={handleBulkAddVoters}
                      className="mt-2 px-6 py-2 rounded-lg bg-slate-700 text-white hover:bg-slate-600"
                    >
                      Add Multiple Voters
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-700">
                <h3 className="font-semibold text-white">Voters ({voters.length})</h3>
              </div>
              {voters.length > 0 ? (
                <div className="divide-y divide-slate-700">
                  {voters.map((vote: any) => (
                    <div key={vote.id} className="px-6 py-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-white">{vote.voters?.email}</p>
                          <p className="text-slate-500 text-sm">Voted for: {vote.candidates?.name}</p>
                        </div>
                        <a
                          href={`https://amoy.polygonscan.com/tx/${vote.transaction_hash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 text-sm hover:text-cyan-300"
                        >
                          View TX
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-6 py-12 text-center text-slate-400">
                  {election.status === "draft" ? "Add voters before starting the election" : "No votes cast yet"}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "results" && (
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            {election.status === "ended" ? (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-white mb-4">Final Results</h3>
                {election.candidates?.map((candidate, index) => {
                  const totalVotes = election.total_votes || 1;
                  const percentage = ((candidate.vote_count / totalVotes) * 100).toFixed(1);

                  return (
                    <div key={candidate.id} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-lg bg-cyan-500 flex items-center justify-center text-white font-bold text-sm">
                            #{index + 1}
                          </span>
                          <div>
                            <p className="font-medium text-white">{candidate.name}</p>
                            <p className="text-slate-400 text-sm">{candidate.party || "Independent"}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold text-white">{candidate.vote_count}</p>
                          <p className="text-cyan-400 text-sm">{percentage}%</p>
                        </div>
                      </div>
                      <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full"
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12">
                <Trophy className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                <p className="text-slate-400">
                  {election.status === "active"
                    ? "Results will be available after the election ends"
                    : "Start the election to see results"}
                </p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
