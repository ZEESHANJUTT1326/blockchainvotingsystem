import { Router } from "express";
import { supabase, createAuditLog } from "../config/database.js";
import { authenticateAdmin, authenticateVoter, requirePasswordChange } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { ethers } from "ethers";
import VotingContractABI from "./../contracts/VotingContract.json" assert { type: "json" };
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Get contract instance
function getContract() {
  const rpcUrl = process.env.POLYGON_RPC_URL || "https://rpc-amoy.polygon.technology/";
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const privateKey = process.env.PRIVATE_KEY;

  if (!process.env.CONTRACT_ADDRESS) {
    throw new AppError("Contract address not configured", 500);
  }

  // Read ABI from artifacts
  let abi;
  try {
    const artifactPath = path.join(__dirname, "../../artifacts/contracts/Voting.sol/VotingContract.json");
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    abi = artifact.abi;
  } catch {
    // Use imported ABI if available
    abi = VotingContractABI.abi || VotingContractABI;
  }

  const wallet = privateKey ? new ethers.Wallet(privateKey, provider) : null;
  const contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, abi, wallet || provider);

  return { contract, wallet, provider };
}

// ==================== PUBLIC ROUTES ====================

// Get all elections (public - for viewing)
router.get(
  "/public",
  asyncHandler(async (req, res) => {
    const { status } = req.query;

    let query = supabase.from("elections").select(`
        id,
        title,
        description,
        start_date,
        end_date,
        status,
        contract_election_id,
        created_at,
        candidates (id, name, party, image_url, vote_count)
      `);

    if (status) {
      query = query.eq("status", status);
    }

    const { data: elections, error } = await query.order("created_at", { ascending: false });

    if (error) {
      throw new AppError("Failed to fetch elections", 500);
    }

    res.json({ elections });
  })
);

// Get single election details (public)
router.get(
  "/public/:id",
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: election, error } = await supabase
      .from("elections")
      .select(
        `
        id,
        title,
        description,
        start_date,
        end_date,
        status,
        contract_election_id,
        created_at,
        candidates (id, candidate_id, name, party, description, image_url, vote_count)
      `
      )
      .eq("id", id)
      .single();

    if (error || !election) {
      throw new AppError("Election not found", 404);
    }

    res.json({ election });
  })
);

// ==================== ADMIN ROUTES ====================

// Get all elections (admin)
router.get(
  "/",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { status } = req.query;

    let query = supabase.from("elections").select(`
        id,
        title,
        description,
        start_date,
        end_date,
        status,
        contract_election_id,
        created_at,
        admins (id, name, email)
      `);

    if (status) {
      query = query.eq("status", status);
    }

    const { data: elections, error } = await query.order("created_at", { ascending: false });

    if (error) {
      throw new AppError("Failed to fetch elections", 500);
    }

    res.json({ elections });
  })
);

// Get single election (admin)
router.get(
  "/:id",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: election, error } = await supabase
      .from("elections")
      .select(
        `
        id,
        title,
        description,
        start_date,
        end_date,
        status,
        contract_election_id,
        created_at,
        created_by,
        candidates (id, candidate_id, name, party, description, image_url, vote_count, created_at),
        admins (id, name, email)
      `
      )
      .eq("id", id)
      .single();

    if (error || !election) {
      throw new AppError("Election not found", 404);
    }

    // Get voter count for this election
    const { count: voterCount } = await supabase
      .from("votes")
      .select("*", { count: "exact", head: true })
      .eq("election_id", id);

    res.json({
      election: {
        ...election,
        total_votes: voterCount || 0,
      },
    });
  })
);

// Create new election
router.post(
  "/",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { title, description, startDate, endDate, candidates } = req.body;

    if (!title) {
      throw new AppError("Title is required", 400);
    }

    // Create election in database first
    const { data: election, error: dbError } = await supabase
      .from("elections")
      .insert({
        title,
        description,
        start_date: startDate || null,
        end_date: endDate || null,
        status: "draft",
        created_by: req.user.id,
      })
      .select()
      .single();

    if (dbError) {
      console.error("Database error:", dbError);
      throw new AppError("Failed to create election", 500);
    }

    // If contract is configured, create on blockchain
    let contractElectionId = null;

    if (process.env.CONTRACT_ADDRESS && candidates && candidates.length > 0) {
      try {
        const { contract } = getContract();

        // Create election on blockchain
        const startTime = startDate ? Math.floor(new Date(startDate).getTime() / 1000) : 0;
        const endTime = endDate ? Math.floor(new Date(endDate).getTime() / 1000) : 0;

        const tx = await contract.createElection(title, description || "", startTime, endTime);
        const receipt = await tx.wait();

        // Get election ID from event
        const event = receipt.logs.find((log) => {
          try {
            const parsed = contract.interface.parseLog(log);
            return parsed?.name === "ElectionCreated";
          } catch {
            return false;
          }
        });

        if (event) {
          const parsed = contract.interface.parseLog(event);
          contractElectionId = parsed.args[0].toString();

          // Update database with contract election ID
          await supabase.from("elections").update({ contract_election_id: contractElectionId }).eq("id", election.id);

          // Add candidates to blockchain
          const names = candidates.map((c) => c.name);
          const parties = candidates.map((c) => c.party || "");

          if (names.length > 0) {
            const candidateTx = await contract.addCandidatesBatch(contractElectionId, names, parties);
            await candidateTx.wait();
          }
        }
      } catch (contractError) {
        console.error("Contract error (election still created in DB):", contractError);
        // Continue - election is still stored in database
      }
    }

    // Store candidates in database
    if (candidates && candidates.length > 0) {
      const candidateRecords = candidates.map((c, index) => ({
        election_id: election.id,
        candidate_id:
          contractElectionId && process.env.CONTRACT_ADDRESS
            ? ethers.keccak256(ethers.solidityPacked(["uint256", "string"], [contractElectionId, c.name]))
            : `candidate-${election.id}-${index}`,
        name: c.name,
        party: c.party || null,
        description: c.description || null,
        image_url: c.imageUrl || null,
      }));

      const { error: candidatesError } = await supabase.from("candidates").insert(candidateRecords);

      if (candidatesError) {
        console.error("Failed to insert candidates:", candidatesError);
      }
    }

    await createAuditLog(
      req.user.id,
      "admin",
      "election_created",
      "election",
      election.id,
      { title, contractElectionId },
      req
    );

    res.status(201).json({
      message: "Election created successfully",
      election: {
        ...election,
        contract_election_id: contractElectionId,
      },
    });
  })
);

// Add candidate to election
router.post(
  "/:id/candidates",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { name, party, description, imageUrl } = req.body;

    if (!name) {
      throw new AppError("Candidate name is required", 400);
    }

    // Check if election exists
    const { data: election, error: electionError } = await supabase
      .from("elections")
      .select("*")
      .eq("id", id)
      .single();

    if (electionError || !election) {
      throw new AppError("Election not found", 404);
    }

    if (election.status === "ended") {
      throw new AppError("Cannot add candidates to ended election", 400);
    }

    let candidateId = `candidate-${id}-${Date.now()}`;

    // Add to blockchain if contract exists and election has contract ID
    if (process.env.CONTRACT_ADDRESS && election.contract_election_id) {
      try {
        const { contract } = getContract();
        const tx = await contract.addCandidate(election.contract_election_id, name, party || "");
        await tx.wait();

        candidateId = ethers.keccak256(
          ethers.solidityPacked(["uint256", "string"], [election.contract_election_id, name])
        );
      } catch (contractError) {
        console.error("Contract error:", contractError);
        // Continue - candidate will be stored in database only
      }
    }

    // Add to database
    const { data: candidate, error } = await supabase
      .from("candidates")
      .insert({
        election_id: id,
        candidate_id: candidateId,
        name,
        party: party || null,
        description: description || null,
        image_url: imageUrl || null,
      })
      .select()
      .single();

    if (error) {
      throw new AppError("Failed to add candidate", 500);
    }

    await createAuditLog(req.user.id, "admin", "candidate_added", "candidate", candidate.id, { name, party }, req);

    res.status(201).json({
      message: "Candidate added successfully",
      candidate,
    });
  })
);

// Update election
router.put(
  "/:id",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { title, description, startDate, endDate } = req.body;

    const { data: election, error: fetchError } = await supabase
      .from("elections")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !election) {
      throw new AppError("Election not found", 404);
    }

    if (election.status === "ended") {
      throw new AppError("Cannot update ended election", 400);
    }

    const updateData = {};
    if (title) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (startDate !== undefined) updateData.start_date = startDate;
    if (endDate !== undefined) updateData.end_date = endDate;

    const { data: updated, error } = await supabase
      .from("elections")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw new AppError("Failed to update election", 500);
    }

    await createAuditLog(req.user.id, "admin", "election_updated", "election", id, updateData, req);

    res.json({
      message: "Election updated successfully",
      election: updated,
    });
  })
);

// Start election
router.put(
  "/:id/start",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: election } = await supabase.from("elections").select("*").eq("id", id).single();

    if (!election) {
      throw new AppError("Election not found", 404);
    }

    if (election.status !== "draft") {
      throw new AppError("Only draft elections can be started", 400);
    }

    // Start on blockchain if contract exists
    if (process.env.CONTRACT_ADDRESS && election.contract_election_id) {
      try {
        const { contract } = getContract();
        const tx = await contract.startElection(election.contract_election_id);
        await tx.wait();
      } catch (contractError) {
        console.error("Contract error:", contractError);
      }
    }

    // Update database
    const { data: updated, error } = await supabase
      .from("elections")
      .update({
        status: "active",
        start_date: election.start_date || new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw new AppError("Failed to start election", 500);
    }

    await createAuditLog(req.user.id, "admin", "election_started", "election", id, {}, req);

    res.json({
      message: "Election started successfully",
      election: updated,
    });
  })
);

// End election
router.put(
  "/:id/end",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: election } = await supabase.from("elections").select("*").eq("id", id).single();

    if (!election) {
      throw new AppError("Election not found", 404);
    }

    if (election.status !== "active") {
      throw new AppError("Only active elections can be ended", 400);
    }

    // End on blockchain if contract exists
    if (process.env.CONTRACT_ADDRESS && election.contract_election_id) {
      try {
        const { contract } = getContract();
        const tx = await contract.endElection(election.contract_election_id);
        await tx.wait();

        // Get final results from blockchain
        const results = await contract.getResults(election.contract_election_id);
        const candidateIds = results[0];
        const voteCounts = results[3];

        // Update candidate vote counts in database
        for (let i = 0; i < candidateIds.length; i++) {
          await supabase
            .from("candidates")
            .update({ vote_count: parseInt(voteCounts[i].toString()) })
            .eq("election_id", id)
            .eq("candidate_id", candidateIds[i]);
        }
      } catch (contractError) {
        console.error("Contract error:", contractError);
      }
    }

    // Update database
    const { data: updated, error } = await supabase
      .from("elections")
      .update({
        status: "ended",
        end_date: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw new AppError("Failed to end election", 500);
    }

    await createAuditLog(req.user.id, "admin", "election_ended", "election", id, {}, req);

    res.json({
      message: "Election ended successfully",
      election: updated,
    });
  })
);

// Delete election (only draft)
router.delete(
  "/:id",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: election } = await supabase.from("elections").select("*").eq("id", id).single();

    if (!election) {
      throw new AppError("Election not found", 404);
    }

    if (election.status !== "draft") {
      throw new AppError("Only draft elections can be deleted", 400);
    }

    const { error } = await supabase.from("elections").delete().eq("id", id);

    if (error) {
      throw new AppError("Failed to delete election", 500);
    }

    await createAuditLog(req.user.id, "admin", "election_deleted", "election", id, { title: election.title }, req);

    res.json({ message: "Election deleted successfully" });
  })
);

// Get election results
router.get(
  "/:id/results",
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: election, error } = await supabase
      .from("elections")
      .select(
        `
        id,
        title,
        status,
        contract_election_id,
        candidates (id, candidate_id, name, party, image_url, vote_count)
      `
      )
      .eq("id", id)
      .single();

    if (error || !election) {
      throw new AppError("Election not found", 404);
    }

    // Get total votes
    const { count: totalVotes } = await supabase
      .from("votes")
      .select("*", { count: "exact", head: true })
      .eq("election_id", id);

    let blockchainResults = null;

    // Get blockchain results if available
    if (process.env.CONTRACT_ADDRESS && election.contract_election_id) {
      try {
        const { contract } = getContract();
        const results = await contract.getResults(election.contract_election_id);

        blockchainResults = {
          candidateIds: results[0],
          names: results[1],
          parties: results[2],
          voteCounts: results[3].map((v) => Number(v)),
          totalVotes: Number(results[4]),
          isEnded: results[5],
        };
      } catch (contractError) {
        console.error("Contract error:", contractError);
      }
    }

    res.json({
      election: {
        ...election,
        total_votes: totalVotes || 0,
      },
      blockchainResults,
    });
  })
);

// Get voters for an election
router.get(
  "/:id/voters",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Check election exists
    const { data: election } = await supabase.from("elections").select("id").eq("id", id).single();

    if (!election) {
      throw new AppError("Election not found", 404);
    }

    // Get voters who have voted
    const { data: votes } = await supabase
      .from("votes")
      .select(
        `
        id,
        timestamp,
        transaction_hash,
        wallet_address,
        voters (id, email, full_name),
        candidates (name)
      `
      )
      .eq("election_id", id)
      .order("timestamp", { ascending: false });

    res.json({ votes: votes || [] });
  })
);

// ==================== VOTER ROUTES ====================

// Get active elections for voter
router.get(
  "/voter/active",
  authenticateVoter,
  requirePasswordChange,
  asyncHandler(async (req, res) => {
    const { status } = req.query;

    let query = supabase.from("elections").select(`
        id,
        title,
        description,
        start_date,
        end_date,
        status,
        candidates (id, candidate_id, name, party, image_url)
      `);

    if (status) {
      query = query.eq("status", status);
    } else {
      query = query.in("status", ["active"]);
    }

    const { data: elections, error } = await query.order("created_at", { ascending: false });

    if (error) {
      throw new AppError("Failed to fetch elections", 500);
    }

    // Check which elections the voter has already voted in
    const { data: userVotes } = await supabase
      .from("votes")
      .select("election_id")
      .eq("voter_id", req.user.id);

    const votedElectionIds = new Set(userVotes?.map((v) => v.election_id) || []);

    const electionsWitStatus = elections.map((e) => ({
      ...e,
      has_voted: votedElectionIds.has(e.id),
    }));

    res.json({ elections: electionsWitStatus });
  })
);

// Get election details for voter (with voting status)
router.get(
  "/voter/:id",
  authenticateVoter,
  requirePasswordChange,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: election, error } = await supabase
      .from("elections")
      .select(
        `
        id,
        title,
        description,
        start_date,
        end_date,
        status,
        contract_election_id,
        candidates (id, candidate_id, name, party, description, image_url)
      `
      )
      .eq("id", id)
      .single();

    if (error || !election) {
      throw new AppError("Election not found", 404);
    }

    // Check if voter has already voted
    const { data: existingVote } = await supabase
      .from("votes")
      .select("*")
      .eq("election_id", id)
      .eq("voter_id", req.user.id)
      .single();

    // Check blockchain voting status if contract exists
    let hasVotedOnChain = false;
    if (process.env.CONTRACT_ADDRESS && election.contract_election_id && req.user.wallet_address) {
      try {
        const { contract } = getContract();
        hasVotedOnChain = await contract.hasUserVoted(election.contract_election_id, req.user.wallet_address);
      } catch (contractError) {
        console.error("Contract error:", contractError);
      }
    }

    res.json({
      election: {
        ...election,
        has_voted: !!existingVote || hasVotedOnChain,
        vote: existingVote || null,
      },
    });
  })
);

export default router;
