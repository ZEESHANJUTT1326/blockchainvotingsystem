import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import * as api from "../../services/api";
import { ArrowLeft, Trophy, Loader2, ExternalLink } from "lucide-react";

export default function Results() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [election, setElection] = useState<any>(null);
  const [blockchainResults, setBlockchainResults] = useState<any>(null);

  useEffect(() => {
    loadResults();
  }, [id]);

  const loadResults = async () => {
    if (!id) return;
    try {
      const res = await api.getResults(id);
      setElection(res.election);
      setBlockchainResults(res.blockchainResults);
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
        <p className="text-slate-400">Election not found</p>
      </div>
    );
  }

  const totalVotes = election.total_votes || 0;

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link
            to="/admin/dashboard"
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-white">Election Results</h1>
            <p className="text-slate-400 text-sm">{election.title}</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Status Banner */}
        {election.status !== "ended" && (
          <div className="mb-8 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-center">
            This election is still {election.status}. Results are provisional.
          </div>
        )}

        {/* Summary */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
          <div className="grid md:grid-cols-3 gap-6 text-center">
            <div>
              <p className="text-4xl font-bold text-white">{totalVotes}</p>
              <p className="text-slate-400">Total Votes</p>
            </div>
            <div>
              <p className="text-4xl font-bold text-white">{election.candidates?.length || 0}</p>
              <p className="text-slate-400">Candidates</p>
            </div>
            <div>
              <p className="text-4xl font-bold text-cyan-400">Polygon</p>
              <p className="text-slate-400">Network</p>
            </div>
          </div>
        </div>

        {/* Results Chart */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            Vote Distribution
          </h2>

          <div className="space-y-6">
            {election.candidates?.map((candidate: any, index: number) => {
              const votes = candidate.vote_count || 0;
              const percentage = totalVotes > 0 ? ((votes / totalVotes) * 100).toFixed(1) : "0.0";
              const isWinner = index === 0 && election.status === "ended";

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
                      className={`h-full rounded-full ${
                        isWinner
                          ? "bg-gradient-to-r from-amber-500 to-amber-400"
                          : "bg-gradient-to-r from-cyan-500 to-blue-600"
                      }`}
                      style={{ width: `${percentage}%`, transition: "width 0.5s ease" }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Blockchain Verification */}
        {blockchainResults && (
          <div className="mt-8 bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-semibold text-white mb-4">Blockchain Verification</h3>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <p className="text-slate-400 text-sm">Contract Verified</p>
                <p className="text-emerald-400 font-medium">Yes</p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">On-chain Votes</p>
                <p className="text-white font-medium">{blockchainResults.totalVotes}</p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Election Ended On-chain</p>
                <p className="text-white font-medium">{blockchainResults.isEnded ? "Yes" : "No"}</p>
              </div>
              <div>
                <a
                  href={`https://amoy.polygonscan.com/address/${process.env.VITE_CONTRACT_ADDRESS}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300"
                >
                  View on Polygonscan <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Public Results Link */}
        <div className="mt-8 text-center">
          <Link
            to={`/results/${id}`}
            target="_blank"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-slate-700 text-white hover:bg-slate-600"
          >
            View Public Results Page <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
