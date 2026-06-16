import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import * as api from "../../services/api";
import { ArrowLeft, Receipt, ExternalLink, Loader2, CheckCircle } from "lucide-react";

interface Receipt {
  id: string;
  electionId: string;
  electionTitle: string;
  electionStatus: string;
  candidateName: string;
  candidateParty?: string;
  transactionHash: string;
  blockNumber: number;
  timestamp: string;
  explorerUrl: string;
}

export default function MyReceipts() {
  const { voter, voterLogout } = useAuth();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    loadReceipts();
  }, []);

  const loadReceipts = async () => {
    try {
      const res = await api.getVoterReceipts();
      setReceipts(res.receipts);
    } catch (error) {
      console.error("Failed to load receipts:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              to="/voter/dashboard"
              className="p-2 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-white"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-white">My Vote Receipts</h1>
              <p className="text-slate-400 text-sm">{voter?.fullName || voter?.email}</p>
            </div>
          </div>

          <button
            onClick={() => voterLogout()}
            className="text-slate-400 hover:text-white"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
          </div>
        ) : receipts.length === 0 ? (
          <div className="bg-slate-800 rounded-xl p-12 text-center border border-slate-700">
            <Receipt className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-400">You haven't voted in any elections yet.</p>
            <Link to="/voter/dashboard" className="mt-4 text-cyan-400 hover:text-cyan-300 block">
              Go to Dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {receipts.map((receipt) => (
              <div
                key={receipt.id}
                className="bg-slate-800 rounded-xl p-6 border border-slate-700 hover:border-cyan-500/30 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-emerald-400" />
                      <h3 className="font-semibold text-white">{receipt.electionTitle}</h3>
                    </div>
                    <div className="mt-2 text-sm text-slate-400">
                      <p>
                        Voted for: <span className="text-cyan-400">{receipt.candidateName}</span>
                        {receipt.candidateParty && ` (${receipt.candidateParty})`}
                      </p>
                      <p className="mt-1">{formatDate(receipt.timestamp)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right hidden sm:block">
                      <p className="text-slate-500 text-xs">Block</p>
                      <p className="text-white font-mono text-sm">{receipt.blockNumber}</p>
                    </div>
                    <a
                      href={receipt.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30 inline-flex items-center gap-2 text-sm"
                    >
                      Verify <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                {/* Transaction Hash */}
                <div className="mt-4 pt-4 border-t border-slate-700">
                  <p className="text-slate-500 text-xs mb-1">Transaction Hash</p>
                  <p className="text-cyan-400 font-mono text-xs break-all">{receipt.transactionHash}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Receipt Modal */}
        {selectedReceipt && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-slate-800 rounded-xl p-6 w-full max-w-lg border border-slate-700">
              <div className="text-center mb-6">
                <CheckCircle className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-white">Vote Verified</h3>
              </div>

              <div className="space-y-4">
                <div className="bg-slate-900 rounded-lg p-4">
                  <p className="text-slate-500 text-sm">Election</p>
                  <p className="text-white">{selectedReceipt.electionTitle}</p>
                </div>

                <div className="bg-slate-900 rounded-lg p-4">
                  <p className="text-slate-500 text-sm">Candidate</p>
                  <p className="text-white">{selectedReceipt.candidateName}</p>
                </div>

                <div className="bg-slate-900 rounded-lg p-4">
                  <p className="text-slate-500 text-sm">Timestamp</p>
                  <p className="text-white">{formatDate(selectedReceipt.timestamp)}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedReceipt(null)}
                className="mt-6 w-full py-3 rounded-lg bg-slate-700 text-white hover:bg-slate-600"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
