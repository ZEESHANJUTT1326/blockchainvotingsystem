import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Missing Supabase credentials");
}

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

// Edge function URL helper
function edgeFnUrl(fn: string) {
  return `${supabaseUrl}/functions/v1/${fn}`;
}

const fnHeaders: Record<string, string> = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${supabaseAnonKey}`,
  apikey: supabaseAnonKey,
};

// ==================== AUTH (Admin) ====================

export async function adminLogin(email: string, password: string) {
  const res = await fetch(edgeFnUrl("auth"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({ action: "admin-login", email, password }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Login failed");

  const token = generateToken(data.admin.id, "admin");
  localStorage.setItem("adminToken", token);

  return { token, admin: data.admin };
}

export async function adminRegister(data: { email: string; password: string; name: string }) {
  const res = await fetch(edgeFnUrl("auth"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({ action: "admin-register", ...data }),
  });

  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "Registration failed");

  const token = generateToken(result.admin.id, "admin");
  localStorage.setItem("adminToken", token);

  return { token, admin: result.admin };
}

export async function getAdminMe() {
  const token = localStorage.getItem("adminToken");
  if (!token) throw new Error("Not authenticated");

  const decoded = decodeToken(token);
  if (!decoded || decoded.type !== "admin") throw new Error("Invalid token");

  const { data: admin, error } = await supabase
    .from("admins")
    .select("id, email, name, wallet_address")
    .eq("id", decoded.id)
    .single();

  if (error || !admin) throw new Error("Admin not found");

  return { admin };
}

export function adminLogout() {
  localStorage.removeItem("adminToken");
}

// ==================== AUTH (Voter) ====================

export async function voterLogin(email: string, password: string) {
  const res = await fetch(edgeFnUrl("auth"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({ action: "voter-login", email, password }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Login failed");

  const token = generateToken(data.voter.id, "voter");
  localStorage.setItem("voterToken", token);

  return {
    token,
    requirePasswordChange: data.requirePasswordChange,
    voter: data.voter,
  };
}

export async function voterChangePassword(currentPassword: string, newPassword: string) {
  const token = localStorage.getItem("voterToken");
  if (!token) throw new Error("Not authenticated");

  const decoded = decodeToken(token);
  if (!decoded || decoded.type !== "voter") throw new Error("Invalid token");

  const res = await fetch(edgeFnUrl("auth"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({
      action: "voter-change-password",
      userId: decoded.id,
      currentPassword,
      newPassword,
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to change password");

  return { message: "Password changed successfully" };
}

export async function getVoterMe() {
  const token = localStorage.getItem("voterToken");
  if (!token) throw new Error("Not authenticated");

  const decoded = decodeToken(token);
  if (!decoded || decoded.type !== "voter") throw new Error("Invalid token");

  const { data: voter, error } = await supabase
    .from("voters")
    .select("id, email, full_name, wallet_address, force_password_change")
    .eq("id", decoded.id)
    .single();

  if (error || !voter) throw new Error("Voter not found");

  return {
    voter: {
      id: voter.id,
      email: voter.email,
      fullName: voter.full_name,
      walletAddress: voter.wallet_address,
      forcePasswordChange: voter.force_password_change,
    },
  };
}

export async function linkVoterWallet(walletAddress: string) {
  const token = localStorage.getItem("voterToken");
  if (!token) throw new Error("Not authenticated");

  const decoded = decodeToken(token);
  if (!decoded || decoded.type !== "voter") throw new Error("Invalid token");

  const res = await fetch(edgeFnUrl("auth"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({
      action: "link-wallet",
      userId: decoded.id,
      walletAddress,
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to link wallet");

  return { message: data.message, walletAddress: data.walletAddress };
}

export function voterLogout() {
  localStorage.removeItem("voterToken");
}

// ==================== ELECTIONS ====================

export async function getElections(status?: string) {
  let query = supabase.from("elections").select("*").order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);

  const { data: elections, error } = await query;
  if (error) throw new Error("Failed to fetch elections");

  const electionIds = elections.map((e: any) => e.id);
  if (electionIds.length === 0) return { elections: [] };

  const { data: allCandidates } = await supabase.from("candidates").select("*").in("election_id", electionIds);

  const candidateMap: Record<string, any[]> = {};
  (allCandidates || []).forEach((c: any) => {
    if (!candidateMap[c.election_id]) candidateMap[c.election_id] = [];
    candidateMap[c.election_id].push(c);
  });

  return {
    elections: elections.map((e: any) => ({
      ...e,
      candidates: candidateMap[e.id] || [],
    })),
  };
}

export async function getElection(id: string) {
  const { data: election, error } = await supabase.from("elections").select("*").eq("id", id).single();
  if (error || !election) throw new Error("Election not found");

  const { data: candidates } = await supabase.from("candidates").select("*").eq("election_id", id);

  const { count: totalVotes } = await supabase
    .from("votes")
    .select("*", { count: "exact", head: true })
    .eq("election_id", id);

  return {
    election: {
      ...election,
      candidates: candidates || [],
      total_votes: totalVotes || 0,
    },
  };
}

export async function createElection(data: {
  title: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  candidates?: Array<{ name: string; party?: string; description?: string; imageUrl?: string }>;
}) {
  const token = localStorage.getItem("adminToken");
  const decoded = decodeToken(token || "");
  const createdBy = decoded?.id || null;

  const { data: election, error } = await supabase
    .from("elections")
    .insert({
      title: data.title,
      description: data.description || null,
      start_date: data.startDate || null,
      end_date: data.endDate || null,
      status: "draft",
      created_by: createdBy,
    })
    .select()
    .single();

  if (error || !election) throw new Error("Failed to create election: " + error.message);

  if (data.candidates && data.candidates.length > 0) {
    const candidateRecords = data.candidates.map((c, index) => ({
      election_id: election.id,
      candidate_id: `candidate-${election.id}-${index}`,
      name: c.name,
      party: c.party || null,
      description: c.description || null,
      image_url: c.imageUrl || null,
    }));

    const { error: candError } = await supabase.from("candidates").insert(candidateRecords);
    if (candError) console.error("Failed to insert candidates:", candError);
  }

  return {
    message: "Election created successfully",
    election: { id: election.id, title: election.title },
  };
}

export async function addCandidate(
  electionId: string,
  data: { name: string; party?: string; description?: string; imageUrl?: string }
) {
  const { data: election } = await supabase.from("elections").select("status").eq("id", electionId).single();
  if (!election) throw new Error("Election not found");
  if (election.status === "ended") throw new Error("Cannot add candidates to ended election");

  const candidateId = `candidate-${electionId}-${Date.now()}`;

  const { data: candidate, error } = await supabase
    .from("candidates")
    .insert({
      election_id: electionId,
      candidate_id: candidateId,
      name: data.name,
      party: data.party || null,
      description: data.description || null,
      image_url: data.imageUrl || null,
    })
    .select()
    .single();

  if (error) throw new Error("Failed to add candidate");

  return { message: "Candidate added successfully", candidate };
}

export async function startElection(id: string) {
  const { data: election } = await supabase.from("elections").select("status").eq("id", id).single();
  if (!election) throw new Error("Election not found");
  if (election.status !== "draft") throw new Error("Only draft elections can be started");

  const { data: updated, error } = await supabase
    .from("elections")
    .update({
      status: "active",
      start_date: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error("Failed to start election");

  return { message: "Election started successfully", election: updated };
}

export async function endElection(id: string) {
  const { data: election } = await supabase.from("elections").select("status").eq("id", id).single();
  if (!election) throw new Error("Election not found");
  if (election.status !== "active") throw new Error("Only active elections can be ended");

  const { data: updated, error } = await supabase
    .from("elections")
    .update({
      status: "ended",
      end_date: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error("Failed to end election");

  return { message: "Election ended successfully", election: updated };
}

export async function deleteElection(id: string) {
  const { data: election } = await supabase.from("elections").select("status").eq("id", id).single();
  if (!election) throw new Error("Election not found");
  if (election.status !== "draft") throw new Error("Only draft elections can be deleted");

  const { error } = await supabase.from("elections").delete().eq("id", id);
  if (error) throw new Error("Failed to delete election");

  return { message: "Election deleted successfully" };
}

export async function getElectionVoters(id: string) {
  const { data: votes, error } = await supabase
    .from("votes")
    .select("id, timestamp, transaction_hash, wallet_address, voter_id, candidate_id, election_id")
    .eq("election_id", id)
    .order("timestamp", { ascending: false });

  if (error) throw new Error("Failed to fetch voters");

  const voterIds = [...new Set((votes || []).map((v: any) => v.voter_id))];
  const candidateIds = [...new Set((votes || []).map((v: any) => v.candidate_id))];

  let voterMap: Record<string, any> = {};
  let candMap: Record<string, any> = {};

  if (voterIds.length > 0) {
    const { data: voterDetails } = await supabase.from("voters").select("id, email, full_name").in("id", voterIds);
    (voterDetails || []).forEach((v: any) => { voterMap[v.id] = v; });
  }

  if (candidateIds.length > 0) {
    const { data: candidateDetails } = await supabase.from("candidates").select("candidate_id, name").in("candidate_id", candidateIds);
    (candidateDetails || []).forEach((c: any) => { candMap[c.candidate_id] = c; });
  }

  return {
    votes: (votes || []).map((v: any) => ({
      ...v,
      voters: voterMap[v.voter_id] || null,
      candidates: candMap[v.candidate_id] || null,
    })),
  };
}

export async function getResults(id: string) {
  const { data: election, error } = await supabase.from("elections").select("*").eq("id", id).single();
  if (error || !election) throw new Error("Election not found");

  const { data: candidates } = await supabase.from("candidates").select("*").eq("election_id", id);

  const { count: totalVotes } = await supabase
    .from("votes")
    .select("*", { count: "exact", head: true })
    .eq("election_id", id);

  return {
    election: {
      ...election,
      candidates: candidates || [],
      total_votes: totalVotes || 0,
    },
  };
}

// ==================== VOTER ELECTIONS ====================

export async function getVoterElections(status?: string) {
  const token = localStorage.getItem("voterToken");
  const decoded = decodeToken(token || "");
  const voterId = decoded?.id;

  let query = supabase.from("elections").select("*").order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  else query = query.in("status", ["active"]);

  const { data: elections, error } = await query;
  if (error) throw new Error("Failed to fetch elections");
  if (!elections || elections.length === 0) return { elections: [] };

  const electionIds = elections.map((e: any) => e.id);
  const { data: allCandidates } = await supabase.from("candidates").select("*").in("election_id", electionIds);

  let votedSet = new Set<string>();
  if (voterId) {
    const { data: userVotes } = await supabase.from("votes").select("election_id").eq("voter_id", voterId);
    (userVotes || []).forEach((v: any) => votedSet.add(v.election_id));
  }

  const candidateMap: Record<string, any[]> = {};
  (allCandidates || []).forEach((c: any) => {
    if (!candidateMap[c.election_id]) candidateMap[c.election_id] = [];
    candidateMap[c.election_id].push(c);
  });

  return {
    elections: elections.map((e: any) => ({
      ...e,
      has_voted: votedSet.has(e.id),
      candidates: candidateMap[e.id] || [],
    })),
  };
}

export async function getVoterElection(id: string) {
  const token = localStorage.getItem("voterToken");
  const decoded = decodeToken(token || "");
  const voterId = decoded?.id;

  const { data: election, error } = await supabase.from("elections").select("*").eq("id", id).single();
  if (error || !election) throw new Error("Election not found");

  const { data: candidates } = await supabase.from("candidates").select("*").eq("election_id", id);

  let existingVote = null;
  if (voterId) {
    const { data } = await supabase
      .from("votes")
      .select("*")
      .eq("election_id", id)
      .eq("voter_id", voterId)
      .maybeSingle();
    existingVote = data;
  }

  return {
    election: {
      ...election,
      has_voted: !!existingVote,
      vote: existingVote || null,
      candidates: candidates || [],
    },
  };
}

// ==================== VOTES ====================

export async function castVote(electionId: string, candidateId: string, transactionHash: string) {
  const token = localStorage.getItem("voterToken");
  const decoded = decodeToken(token || "");
  if (!decoded || decoded.type !== "voter") throw new Error("Not authenticated");

  const { data: election } = await supabase.from("elections").select("status").eq("id", electionId).single();
  if (!election || election.status !== "active") throw new Error("Election is not active");

  const { data: existing } = await supabase
    .from("votes")
    .select("id")
    .eq("election_id", electionId)
    .eq("voter_id", decoded.id)
    .maybeSingle();

  if (existing) throw new Error("You have already voted in this election");

  const { data: vote, error } = await supabase
    .from("votes")
    .insert({
      election_id: electionId,
      voter_id: decoded.id,
      candidate_id: candidateId,
      transaction_hash: transactionHash,
      timestamp: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw new Error("Failed to record vote: " + error.message);

  // Update candidate vote count
  const { data: candidate } = await supabase
    .from("candidates")
    .select("vote_count")
    .eq("candidate_id", candidateId)
    .eq("election_id", electionId)
    .single();

  if (candidate) {
    await supabase
      .from("candidates")
      .update({ vote_count: (candidate.vote_count || 0) + 1 })
      .eq("candidate_id", candidateId)
      .eq("election_id", electionId);
  }

  return {
    message: "Vote cast successfully",
    vote: {
      id: vote.id,
      electionId: vote.election_id,
      candidateId: vote.candidate_id,
      transactionHash: vote.transaction_hash,
      timestamp: vote.timestamp,
    },
    transactionHash,
    blockchainExplorer: `https://amoy.polygonscan.com/tx/${transactionHash}`,
  };
}

export async function getVoterReceipts() {
  const token = localStorage.getItem("voterToken");
  const decoded = decodeToken(token || "");
  if (!decoded || decoded.type !== "voter") throw new Error("Not authenticated");

  const { data: votes, error } = await supabase
    .from("votes")
    .select("id, transaction_hash, block_number, timestamp, election_id, candidate_id")
    .eq("voter_id", decoded.id)
    .order("timestamp", { ascending: false });

  if (error) throw new Error("Failed to fetch receipts");
  if (!votes || votes.length === 0) return { receipts: [] };

  const electionIds = [...new Set(votes.map((v: any) => v.election_id))];
  const candidateIds = [...new Set(votes.map((v: any) => v.candidate_id))];

  const { data: elections } = await supabase.from("elections").select("id, title, status").in("id", electionIds);
  const { data: candidates } = await supabase.from("candidates").select("candidate_id, name, party").in("candidate_id", candidateIds);

  const electionMap: Record<string, any> = {};
  (elections || []).forEach((e: any) => { electionMap[e.id] = e; });

  const candMap: Record<string, any> = {};
  (candidates || []).forEach((c: any) => { candMap[c.candidate_id] = c; });

  return {
    receipts: votes.map((v: any) => ({
      id: v.id,
      electionId: v.election_id,
      electionTitle: electionMap[v.election_id]?.title || "Unknown",
      electionStatus: electionMap[v.election_id]?.status || "unknown",
      candidateName: candMap[v.candidate_id]?.name || "Unknown",
      candidateParty: candMap[v.candidate_id]?.party || null,
      transactionHash: v.transaction_hash,
      blockNumber: v.block_number,
      timestamp: v.timestamp,
      explorerUrl: `https://amoy.polygonscan.com/tx/${v.transaction_hash}`,
    })),
  };
}

// ==================== ADMIN VOTERS ====================

export async function getVoters(page = 1, limit = 20, search?: string) {
  const offset = (page - 1) * limit;

  let query = supabase.from("voters").select("id, email, full_name, wallet_address, is_active, force_password_change, created_at, last_login", { count: "exact" });

  if (search) {
    query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
  }

  const { data: voters, error, count } = await query
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error("Failed to fetch voters");

  return {
    voters: voters || [],
    pagination: {
      page,
      limit,
      total: count || 0,
      pages: Math.ceil((count || 0) / limit),
    },
  };
}

export async function createVoter(data: { email: string; fullName?: string }) {
  const res = await fetch(edgeFnUrl("voter-admin"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({ action: "create-voter", email: data.email, fullName: data.fullName }),
  });

  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "Failed to create voter");

  return result;
}

export async function createVotersBulk(voters: Array<{ email: string; fullName?: string }>) {
  const res = await fetch(edgeFnUrl("voter-admin"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({ action: "create-voters-bulk", voters }),
  });

  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "Failed to create voters");

  return result;
}

export async function updateVoter(id: string, data: { fullName?: string; isActive?: boolean; resetPassword?: boolean }) {
  const res = await fetch(edgeFnUrl("voter-admin"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({ action: "update-voter", voterId: id, ...data }),
  });

  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "Failed to update voter");

  return { ...result, voter: { id, ...(data.fullName ? { fullName: data.fullName } : {}), ...(data.isActive !== undefined ? { isActive: data.isActive } : {}) } };
}

export async function deleteVoter(id: string) {
  const res = await fetch(edgeFnUrl("voter-admin"), {
    method: "POST",
    headers: fnHeaders,
    body: JSON.stringify({ action: "delete-voter", voterId: id }),
  });

  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "Failed to delete voter");

  return result;
}

export async function getAdminStats() {
  const [
    { count: totalElections },
    { count: activeElections },
    { count: totalVoters },
    { count: activeVoters },
    { count: totalVotes },
  ] = await Promise.all([
    supabase.from("elections").select("*", { count: "exact", head: true }),
    supabase.from("elections").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("voters").select("*", { count: "exact", head: true }),
    supabase.from("voters").select("*", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("votes").select("*", { count: "exact", head: true }),
  ]);

  const { data: recentElections } = await supabase
    .from("elections")
    .select("id, title, status, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  return {
    stats: {
      totalElections: totalElections || 0,
      activeElections: activeElections || 0,
      totalVoters: totalVoters || 0,
      activeVoters: activeVoters || 0,
      totalVotes: totalVotes || 0,
    },
    recentElections: recentElections || [],
  };
}

// ==================== PUBLIC ====================

export async function getPublicElections(status?: string) {
  return getElections(status);
}

export async function getPublicElection(id: string) {
  return getElection(id);
}

// ==================== HELPERS ====================

function generateToken(id: string, type: string): string {
  const payload = { id, type, exp: Date.now() + 24 * 60 * 60 * 1000 };
  return btoa(JSON.stringify(payload));
}

function decodeToken(token: string): { id: string; type: string; exp: number } | null {
  try {
    const payload = JSON.parse(atob(token));
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
