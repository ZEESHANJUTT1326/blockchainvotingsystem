import { Router } from "express";
import { supabase, createAuditLog } from "../config/database.js";
import { authenticateVoter, requirePasswordChange } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { ethers } from "ethers";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Get contract instance (read-only for verification)
function getContract() {
  const rpcUrl = process.env.POLYGON_RPC_URL || "https://rpc-amoy.polygon.technology/";
  const provider = new ethers.JsonRpcProvider(rpcUrl);

  if (!process.env.CONTRACT_ADDRESS) {
    return null;
  }

  let abi;
  try {
    const artifactPath = path.join(__dirname, "../../artifacts/contracts/Voting.sol/VotingContract.json");
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    abi = artifact.abi;
  } catch {
    // Fallback to minimal ABI for verification
    abi = [
      "function hasUserVoted(uint256 electionId, address voter) view returns (bool)",
      "function getVoterChoice(uint256 electionId, address voter) view returns (bytes32)",
      "function getResults(uint256 electionId) view returns (tuple)",
      "function elections(uint256) view returns (uint256, string, string, uint256, uint256, bool, bool, address, uint256)",
    ];
  }

  return new ethers.Contract(process.env.CONTRACT_ADDRESS, abi, provider);
}

// Verify transaction on blockchain
async function verifyTransaction(txHash, expectedElectionId, expectedCandidateId, voterAddress) {
  const rpcUrl = process.env.POLYGON_RPC_URL || "https://rpc-amoy.polygon.technology/";
  const provider = new ethers.JsonRpcProvider(rpcUrl);

  try {
    const receipt = await provider.getTransactionReceipt(txHash);

    if (!receipt) {
      return { valid: false, error: "Transaction not found" };
    }

    if (receipt.status !== 1) {
      return { valid: false, error: "Transaction failed" };
    }

    // Verify the sender
    const tx = await provider.getTransaction(txHash);
    if (tx.from.toLowerCase() !== voterAddress.toLowerCase()) {
      return { valid: false, error: "Transaction sender does not match voter address" };
    }

    // Verify the contract was called
    if (receipt.to.toLowerCase() !== process.env.CONTRACT_ADDRESS.toLowerCase()) {
      return { valid: false, error: "Transaction did not call the voting contract" };
    }

    return {
      valid: true,
      blockNumber: receipt.blockNumber,
      transactionHash: txHash,
      from: tx.from,
    };
  } catch (error) {
    console.error("Transaction verification error:", error);
    return { valid: false, error: error.message };
  }
}

// Cast vote (record after blockchain transaction)
router.post(
  "/",
  authenticateVoter,
  requirePasswordChange,
  asyncHandler(async (req, res) => {
    const { electionId, candidateId, transactionHash } = req.body;

    if (!electionId || !candidateId || !transactionHash) {
      throw new AppError("Election ID, candidate ID, and transaction hash are required", 400);
    }

    // Verify election exists and is active
    const { data: election, error: electionError } = await supabase
      .from("elections")
      .select("*")
      .eq("id", electionId)
      .single();

    if (electionError || !election) {
      throw new AppError("Election not found", 404);
    }

    if (election.status !== "active") {
      throw new AppError("Election is not active", 400);
    }

    // Verify candidate exists
    const { data: candidate, error: candidateError } = await supabase
      .from("candidates")
      .select("*")
      .eq("election_id", electionId)
      .eq("candidate_id", candidateId)
      .single();

    if (candidateError || !candidate) {
      throw new AppError("Candidate not found in this election", 404);
    }

    // Check if voter has already voted
    const { data: existingVote } = await supabase
      .from("votes")
      .select("*")
      .eq("election_id", electionId)
      .eq("voter_id", req.user.id)
      .single();

    if (existingVote) {
      throw new AppError("You have already voted in this election", 400);
    }

    // Verify wallet address
    let walletAddress = req.user.wallet_address;

    // Verify the transaction
    const verification = await verifyTransaction(transactionHash, election.contract_election_id, candidateId, walletAddress);

    if (!verification.valid) {
      console.error("Vote verification failed:", verification.error);
      // Store vote anyway but flag as unverified (optional: change this behavior)
      throw new AppError(`Vote verification failed: ${verification.error}`, 400);
    }

    // Verify on-chain that this address voted
    if (process.env.CONTRACT_ADDRESS && election.contract_election_id) {
      try {
        const contract = getContract();
        const hasVoted = await contract.hasUserVoted(election.contract_election_id, walletAddress);

        if (!hasVoted) {
          throw new AppError("Vote not recorded on blockchain", 400);
        }

        // Get the voter's choice from blockchain to verify
        const chainChoice = await contract.getVoterChoice(election.contract_election_id, walletAddress);
        if (chainChoice !== candidateId) {
          throw new AppError("Candidate mismatch with blockchain record", 400);
        }
      } catch (contractError) {
        console.error("Contract verification error:", contractError);
        if (contractError.message.includes("Vote not recorded") || contractError.message.includes("Candidate mismatch")) {
          throw contractError;
        }
        // Continue if contract call failed (network issues)
      }
    }

    // Record the vote in database
    const { data: vote, error: voteError } = await supabase
      .from("votes")
      .insert({
        election_id: electionId,
        voter_id: req.user.id,
        candidate_id: candidateId,
        transaction_hash: transactionHash,
        block_number: verification.blockNumber,
        wallet_address: walletAddress?.toLowerCase(),
        timestamp: new Date().toISOString(),
      })
      .select()
      .single();

    if (voteError) {
      console.error("Failed to record vote:", voteError);
      throw new AppError("Vote was recorded on blockchain but failed to save receipt", 500);
    }

    // Update candidate vote count in database
    await supabase
      .from("candidates")
      .update({ vote_count: (candidate.vote_count || 0) + 1 })
      .eq("id", candidate.id);

    await createAuditLog(
      req.user.id,
      "voter",
      "vote_cast",
      "vote",
      vote.id,
      {
        election_id: electionId,
        candidate_id: candidateId,
        transaction_hash: transactionHash,
        block_number: verification.blockNumber,
      },
      req
    );

    res.status(201).json({
      message: "Vote cast successfully",
      vote: {
        id: vote.id,
        electionId: vote.election_id,
        candidateId: vote.candidate_id,
        transactionHash: vote.transaction_hash,
        blockNumber: vote.block_number,
        timestamp: vote.timestamp,
      },
      transactionHash,
      blockchainExplorer: `https://amoy.polygonscan.com/tx/${transactionHash}`,
    });
  })
);

// Get voter's vote receipts
router.get(
  "/receipts",
  authenticateVoter,
  requirePasswordChange,
  asyncHandler(async (req, res) => {
    const { data: votes, error } = await supabase
      .from("votes")
      .select(
        `
        id,
        transaction_hash,
        block_number,
        timestamp,
        elections (
          id,
          title,
          status
        ),
        candidates (
          id,
          name,
          party
        )
      `
      )
      .eq("voter_id", req.user.id)
      .order("timestamp", { ascending: false });

    if (error) {
      throw new AppError("Failed to fetch receipts", 500);
    }

    const receipts = votes.map((v) => ({
      id: v.id,
      electionId: v.elections?.id,
      electionTitle: v.elections?.title,
      electionStatus: v.elections?.status,
      candidateName: v.candidates?.name,
      candidateParty: v.candidates?.party,
      transactionHash: v.transaction_hash,
      blockNumber: v.block_number,
      timestamp: v.timestamp,
      explorerUrl: `https://amoy.polygonscan.com/tx/${v.transaction_hash}`,
    }));

    res.json({ receipts });
  })
);

// Get single vote receipt
router.get(
  "/receipts/:id",
  authenticateVoter,
  requirePasswordChange,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: vote, error } = await supabase
      .from("votes")
      .select(
        `
        id,
        transaction_hash,
        block_number,
        timestamp,
        wallet_address,
        elections (
          id,
          title,
          description,
          status
        ),
        candidates (
          id,
          name,
          party,
          image_url
        )
      `
      )
      .eq("id", id)
      .eq("voter_id", req.user.id)
      .single();

    if (error || !vote) {
      throw new AppError("Vote receipt not found", 404);
    }

    res.json({
      receipt: {
        id: vote.id,
        election: vote.elections,
        candidate: vote.candidates,
        transactionHash: vote.transaction_hash,
        blockNumber: vote.block_number,
        walletAddress: vote.wallet_address,
        timestamp: vote.timestamp,
        explorerUrl: `https://amoy.polygonscan.com/tx/${vote.transaction_hash}`,
      },
    });
  })
);

// Verify a vote on blockchain (for transparency)
router.get(
  "/verify/:txHash",
  asyncHandler(async (req, res) => {
    const { txHash } = req.params;

    const rpcUrl = process.env.POLYGON_RPC_URL || "https://rpc-amoy.polygon.technology/";
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    try {
      const receipt = await provider.getTransactionReceipt(txHash);

      if (!receipt) {
        throw new AppError("Transaction not found", 404);
      }

      const tx = await provider.getTransaction(txHash);
      const block = await provider.getBlock(receipt.blockNumber);

      res.json({
        verified: receipt.status === 1,
        transactionHash: txHash,
        from: tx.from,
        to: tx.to,
        value: tx.value?.toString(),
        gasUsed: receipt.gasUsed.toString(),
        blockNumber: receipt.blockNumber,
        blockTimestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
        status: receipt.status === 1 ? "Success" : "Failed",
        explorerUrl: `https://amoy.polygonscan.com/tx/${txHash}`,
      });
    } catch (error) {
      throw new AppError(`Verification failed: ${error.message}`, 400);
    }
  })
);

export default router;
