import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useWallet } from "../../context/WalletContext";
import * as api from "../../services/api";
import { Vote, Wallet, LogOut, Clock, CheckCircle, AlertCircle, Loader2, ExternalLink } from "lucide-react";

interface Election {
  id: string;
  title: string;
  description?: string;
  status: string;
  has_voted: boolean;
  end_date?: string;
  candidates: Array<{
    id: string;
    name: string;
    party?: string;
  }>;
}

export default function VoterDashboard() {
  const { voter, voterLogout, linkWallet } = useAuth();
  const { account, isConnected, isCorrectNetwork, connectWallet, balance, switchNetwork } = useWallet();
  const navigate = useNavigate();
  const [elections, setElections] = useState<Election[]>([]);
  const [loading, setLoading] = useState(true);
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    loadElections();
  }, []);

  useEffect(() => {
    // Auto-link wallet when connected
    if (isConnected && account && voter && !voter.walletAddress) {
      handleLinkWallet();
    }
  }, [isConnected, account, voter]);

  const loadElections = async () => {
    try {
      const res = await api.getVoterElections("active");
      setElections(res.elections);
    } catch (error) {
      console.error("Failed to load elections:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLinkWallet = async () => {
    if (!account) return;
    setLinking(true);
    try {
      await linkWallet(account);
    } catch (error) {
      console.error("Failed to link wallet:", error);
    } finally {
      setLinking(false);
    }
  };

  const handleLogout = () => {
    voterLogout();
    navigate("/");
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "No end date";
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
              <Vote className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-white font-medium">{voter?.fullName || voter?.email}</p>
              <p className="text-slate-400 text-sm">Voter Dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link
              to="/voter/receipts"
              className="text-slate-400 hover:text-white text-sm hidden sm:block"
            >
              My Receipts
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-slate-400 hover:text-white"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Wallet Status */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Wallet className="w-5 h-5 text-cyan-400" />
                MetaMask Wallet
              </h3>
              <p className="text-slate-400 text-sm mt-1">
                {isConnected
                  ? isCorrectNetwork
                    ? `Connected: ${account?.slice(0, 6)}...${account?.slice(-4)}`
                    : "Wrong network - switch to Polygon Amoy"
                  : "Connect your wallet to vote"}
              </p>
              {balance && (
                <p className="text-slate-500 text-sm mt-1">Balance: {parseFloat(balance).toFixed(4)} MATIC</p>
              )}
            </div>

            <div className="flex gap-3">
              {!isConnected ? (
                <button
                  onClick={connectWallet}
                  className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 text-white font-semibold hover:opacity-90 flex items-center gap-2"
                >
                  <Wallet className="w-4 h-4" />
                  Connect MetaMask
                </button>
              ) : !isCorrectNetwork ? (
                <button
                  onClick={switchNetwork}
                  className="px-6 py-2.5 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30"
                >
                  Switch Network
                </button>
              ) : (
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle className="w-5 h-5" />
                  <span className="font-medium">Ready to vote</span>
                </div>
              )}
            </div>
          </div>

          {!isConnected && (
            <div className="mt-4 p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <p className="text-amber-400 text-sm">
                You need MetaMask installed and connected to Polygon Amoy testnet to cast votes.
                <a
                  href="https://faucet.polygon.technology/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-400 hover:text-cyan-300 ml-2 inline-flex items-center gap-1"
                >
                  Get test MATIC <ExternalLink className="w-3 h-3" />
                </a>
              </p>
            </div>
          )}
        </div>

        {/* Elections List */}
        <h2 className="text-xl font-bold text-white mb-4">Active Elections</h2>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
          </div>
        ) : elections.length === 0 ? (
          <div className="bg-slate-800 rounded-xl p-12 text-center border border-slate-700">
            <AlertCircle className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-400">No active elections available</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {elections.map((election) => (
              <div
                key={election.id}
                className="bg-slate-800 rounded-xl p-6 border border-slate-700 hover:border-cyan-500/50 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white">{election.title}</h3>
                    {election.description && (
                      <p className="text-slate-400 text-sm mt-1 line-clamp-2">{election.description}</p>
                    )}
                    <div className="flex items-center gap-4 mt-3 text-sm text-slate-500">
                      <span className="flex items-center gap-1">
                        <CheckCircle className="w-4 h-4" />
                        {election.candidates.length} candidates
                      </span>
                      {election.end_date && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          Ends {formatDate(election.end_date)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {election.has_voted ? (
                      <span className="px-4 py-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" />
                        Voted
                      </span>
                    ) : (
                      <Link
                        to={`/voter/vote/${election.id}`}
                        className={`px-6 py-2.5 rounded-lg font-semibold ${
                          isConnected && isCorrectNetwork
                            ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:opacity-90"
                            : "bg-slate-700 text-slate-400 cursor-not-allowed"
                        }`}
                        onClick={(e) => {
                          if (!isConnected || !isCorrectNetwork) {
                            e.preventDefault();
                            alert("Please connect your wallet first");
                          }
                        }}
                      >
                        Vote Now
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
