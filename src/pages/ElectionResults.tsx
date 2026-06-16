import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import * as api from "../services/api";
import { Vote, Trophy, Loader2, ExternalLink, BarChart3 } from "lucide-react";

export default function ElectionResults() {
  const { id } = useParams();
  const [election, setElection] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadResults();
  }, [id]);

  const loadResults = async () => {
    if (!id) return;
    try {
      const res = await api.getResults(id);
      setElection(res.election);
    } catch (error) {
      console.error("Failed to load results:", error);
    } finally {
      setLoading(false);
    }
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
        <div className="text-center">
          <Vote className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400">Election not found</p>
          <Link to="/" className="mt-4 text-cyan-400 hover:text-cyan-300 block">
            Go to Home
          </Link>
        </div>
      </div>
    );
  }

  const totalVotes = election.total_votes || 0;
  const isEnded = election.status === "ended";

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="p-2 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-white">
              <Vote className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-white">{election.title}</h1>
              <div className="flex items-center gap-2 text-sm">
                <span
                  className={`px-2 py-0.5 rounded text-xs ${
                    isEnded ? "bg-slate-500/20 text-slate-400" : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {isEnded ? "Completed" : "In Progress"}
                </span>
                <span className="text-slate-500">Polygon Amoy</span>
              </div>
            </div>
          </div>

          {process.env.VITE_CONTRACT_ADDRESS && (
            <a
              href={`https://amoy.polygonscan.com/address/${process.env.VITE_CONTRACT_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-400 hover:text-cyan-300 text-sm inline-flex items-center gap-1"
            >
              View Contract <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Summary */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
          <div className="grid grid-cols-3 gap-6 text-center">
            <div>
              <p className="text-4xl font-bold text-white">{totalVotes}</p>
              <p className="text-slate-400 text-sm">Total Votes</p>
            </div>
            <div>
              <p className="text-4xl font-bold text-white">{election.candidates?.length || 0}</p>
              <p className="text-slate-400 text-sm">Candidates</p>
            </div>
            <div>
              <p className="text-4xl font-bold text-cyan-400">Verified</p>
              <p className="text-slate-400 text-sm">On Blockchain</p>
            </div>
          </div>
        </div>

        {/* Results */}
        {!isEnded && (
          <div className="mb-8 p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-center">
            This election is still in progress. Results shown are live counts.
          </div>
        )}

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyan-400" />
            {isEnded ? "Final Results" : "Live Results"}
          </h2>

          <div className="space-y-6">
            {election.candidates?.map((candidate: any, index: number) => {
              const votes = candidate.vote_count || 0;
              const percentage = totalVotes > 0 ? ((votes / totalVotes) * 100).toFixed(1) : "0.0";
              const isWinner = isEnded && index === 0 && votes > 0;

              return (
                <div key={candidate.id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold ${
                          isWinner ? "bg-gradient-to-br from-amber-400 to-amber-600" : "bg-slate-600"
                        }`}
                      >
                        {isWinner ? <Trophy className="w-5 h-5" /> : index + 1}
                      </div>
                      <div>
                        <p className="font-medium text-white">{candidate.name}</p>
                        <p className="text-slate-500 text-sm">{candidate.party || "Independent"}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-white">{votes}</p>
                      <p className="text-cyan-400 text-sm">{percentage}%</p>
                    </div>
                  </div>
                  <div className="h-4 bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isWinner
                          ? "bg-gradient-to-r from-amber-500 to-amber-400"
                          : "bg-gradient-to-r from-cyan-500 to-blue-600"
                      }`}
                      style={{ width: `${percentage}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Info */}
        {election.description && (
          <div className="mt-8 bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="font-semibold text-white mb-2">About This Election</h3>
            <p className="text-slate-400 leading-relaxed">{election.description}</p>
          </div>
        )}
      </main>
    </div>
  );
}
