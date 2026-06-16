import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useWallet } from "../../context/WalletContext";
import * as api from "../../services/api";
import {
  Vote,
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  Loader2,
  ExternalLink,
  Wallet,
} from "lucide-react";
import { Contract, ethers } from "ethers";

interface Candidate {
  id: string;
  candidate_id: string;
  name: string;
  party?: string;
  description?: string;
  image_url?: string;
}

interface Election {
  id: string;
  title: string;
  description?: string;
  status: string;
  contract_election_id?: number;
  has_voted: boolean;
  candidates: Candidate[];
}

export default function VotePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { voter } = useAuth();
  const { account, isConnected, isCorrectNetwork, connectWallet, switchNetwork, contractAddress } = useWallet();

  const [election, setElection] = useState<Election | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState<"select" | "confirm" | "signing" | "recording" | "success">("select");
  const [txHash, setTxHash] = useState<string | null>(null);

  useEffect(() => {
    loadElection();
  }, [id]);

  const loadElection = async () => {
    if (!id) return;
    try {
      const res = await api.getVoterElection(id);
      if (res.election.has_voted) {
        setError("You have already voted in this election");
      }
      setElection(res.election);
    } catch (err) {
      setError("Failed to load election");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCandidate = (candidateId: string) => {
    setSelectedCandidate(candidateId);
    setStep("confirm");
  };

  const handleConnectWallet = async () => {
    await connectWallet();
    if (!isCorrectNetwork) {
      await switchNetwork();
    }
  };

  const handleCastVote = async () => {
    if (!selectedCandidate || !election || !isConnected || !isCorrectNetwork || !account) {
      setError("Please connect your wallet first");
      return;
    }

    if (!election.contract_election_id || !contractAddress) {
      setError("This election is not configured for blockchain voting");
      return;
    }

    setVoting(true);
    setStep("signing");
    setError("");

    try {
      // Get the contract
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      // Contract ABI - minimal for voting
      const abi = [
        "function castVote(uint256 _electionId, bytes32 _candidateId) external",
        "function hasUserVoted(uint256 _electionId, address _voter) view returns (bool)",
      ];

      const contract = new Contract(contractAddress, abi, signer);

      // Convert candidate_id to bytes32 if needed
      const candidateBytes32 = selectedCandidate.startsWith("0x")
        ? selectedCandidate
        : ethers.keccak256(ethers.toUtf8Bytes(selectedCandidate));

      // Check if already voted on chain
      const hasVotedOnChain = await contract.hasUserVoted(election.contract_election_id, account);
      if (hasVotedOnChain) {
        throw new Error("You have already voted on the blockchain");
      }

      setStep("signing");

      // Send vote transaction
      const tx = await contract.castVote(election.contract_election_id, candidateBytes32);
      setTxHash(tx.hash);

      // Wait for confirmation
      setStep("recording");
      const receipt = await tx.wait();

      if (receipt.status !== 1) {
        throw new Error("Transaction failed on the blockchain");
      }

      // Record vote in backend
      await api.castVote(election.id, selectedCandidate, tx.hash);

      setStep("success");
    } catch (err: any) {
      console.error("Voting error:", err);
      if (err.code === "ACTION_REJECTED" || err.code === 4001) {
        setError("Transaction was rejected by user");
        setStep("confirm");
      } else {
        setError(err.reason || err.message || "Failed to cast vote");
        setStep("confirm");
      }
    } finally {
      setVoting(false);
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
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <p className="text-slate-400">{error || "Election not found"}</p>
          <Link to="/voter/dashboard" className="mt-4 text-cyan-400 hover:text-cyan-300">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (election.has_voted) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <CheckCircle className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Already Voted</h2>
          <p className="text-slate-400">You have already voted in this election.</p>
          <Link to="/voter/dashboard" className="mt-6 inline-block text-cyan-400 hover:text-cyan-300">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link
            to="/voter/dashboard"
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-white">{election.title}</h1>
            <p className="text-slate-400 text-sm">Select your candidate</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center gap-3 text-red-400">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* Wallet Check */}
        {step === "select" && !isConnected && (
          <div className="bg-slate-800 rounded-xl p-8 border border-slate-700 text-center mb-8">
            <Wallet className="w-12 h-12 text-orange-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">Connect Your Wallet</h3>
            <p className="text-slate-400 mb-6">You need to connect MetaMask to vote</p>
            <button
              onClick={handleConnectWallet}
              className="px-8 py-3 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 text-white font-semibold hover:opacity-90"
            >
              Connect MetaMask
            </button>
          </div>
        )}

        {step === "select" && !isCorrectNetwork && isConnected && (
          <div className="bg-slate-800 rounded-xl p-8 border border-amber-500/30 text-center mb-8">
            <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">Wrong Network</h3>
            <p className="text-slate-400 mb-6">Please switch to Polygon Amoy testnet</p>
            <button
              onClick={switchNetwork}
              className="px-8 py-3 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30"
            >
              Switch Network
            </button>
          </div>
        )}

        {/* Candidates */}
        {(step === "select" || step === "confirm") && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-white">
              {step === "confirm" ? "Confirm Your Vote" : "Select a Candidate"}
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              {election.candidates.map((candidate) => (
                <button
                  key={candidate.id}
                  onClick={() => step === "select" && handleSelectCandidate(candidate.candidate_id)}
                  disabled={step === "confirm" && selectedCandidate !== candidate.candidate_id}
                  className={`p-6 rounded-xl border-2 transition-all text-left ${
                    selectedCandidate === candidate.candidate_id
                      ? "bg-cyan-500/10 border-cyan-500"
                      : step === "confirm"
                        ? "bg-slate-800/50 border-slate-700 opacity-50"
                        : "bg-slate-800 border-slate-700 hover:border-cyan-500/50"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-cyan-500/20 to-blue-500/20 flex items-center justify-center text-2xl font-bold text-cyan-400">
                      {candidate.name.charAt(0)}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-white">{candidate.name}</h3>
                      {candidate.party && <p className="text-slate-400 text-sm">{candidate.party}</p>}
                      {candidate.description && (
                        <p className="text-slate-500 text-sm mt-1">{candidate.description}</p>
                      )}
                    </div>
                    {selectedCandidate === candidate.candidate_id && (
                      <CheckCircle className="w-6 h-6 text-cyan-400" />
                    )}
                  </div>
                </button>
              ))}
            </div>

            {/* Vote Button */}
            {step === "confirm" && selectedCandidate && (
              <div className="mt-8 p-6 rounded-xl bg-slate-800 border border-slate-700">
                <div className="text-center mb-6">
                  <p className="text-slate-400 text-sm">You are about to vote for:</p>
                  <p className="text-xl font-bold text-white mt-1">
                    {election.candidates.find((c) => c.candidate_id === selectedCandidate)?.name}
                  </p>
                  <p className="text-slate-500 text-sm mt-2">
                    Your vote will be recorded on the Polygon blockchain
                  </p>
                </div>

                <button
                  onClick={handleCastVote}
                  disabled={!isConnected || !isCorrectNetwork || voting}
                  className="w-full py-4 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold text-lg hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {!isConnected ? (
                    "Connect Wallet First"
                  ) : !isCorrectNetwork ? (
                    "Switch to Polygon Amoy"
                  ) : (
                    <>
                      <Vote className="w-5 h-5" />
                      Cast Your Vote
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Signing Transaction */}
        {step === "signing" && (
          <div className="bg-slate-800 rounded-xl p-12 border border-slate-700 text-center">
            <Loader2 className="w-16 h-16 text-cyan-400 animate-spin mx-auto mb-6" />
            <h3 className="text-xl font-bold text-white mb-2">Waiting for Signature</h3>
            <p className="text-slate-400">
              Please confirm the transaction in MetaMask. This will record your vote on the blockchain.
            </p>
          </div>
        )}

        {/* Recording Vote */}
        {step === "recording" && (
          <div className="bg-slate-800 rounded-xl p-12 border border-slate-700 text-center">
            <Loader2 className="w-16 h-16 text-cyan-400 animate-spin mx-auto mb-6" />
            <h3 className="text-xl font-bold text-white mb-2">Recording Your Vote</h3>
            <p className="text-slate-400 mb-4">Transaction submitted. Waiting for blockchain confirmation...</p>
            {txHash && (
              <a
                href={`https://amoy.polygonscan.com/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300"
              >
                View on Polygonscan <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        )}

        {/* Success */}
        {step === "success" && txHash && (
          <div className="bg-slate-800 rounded-xl p-12 border border-emerald-500/30 text-center">
            <CheckCircle className="w-20 h-20 text-emerald-400 mx-auto mb-6" />
            <h3 className="text-2xl font-bold text-white mb-2">Vote Cast Successfully!</h3>
            <p className="text-slate-400 mb-6">
              Your vote has been recorded on the Polygon blockchain and cannot be changed.
            </p>

            <div className="bg-slate-900 rounded-lg p-4 mb-6">
              <p className="text-slate-500 text-sm mb-1">Transaction Hash</p>
              <p className="text-cyan-400 font-mono text-sm break-all">{txHash}</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href={`https://amoy.polygonscan.com/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30 inline-flex items-center justify-center gap-2"
              >
                Verify on Polygonscan <ExternalLink className="w-4 h-4" />
              </a>
              <Link
                to="/voter/receipts"
                className="px-6 py-3 rounded-lg bg-slate-700 text-white hover:bg-slate-600"
              >
                View My Receipts
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
