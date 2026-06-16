const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("VotingContract", function () {
  let votingContract;
  let owner;
  let addr1;
  let addr2;
  let addrs;

  beforeEach(async function () {
    [owner, addr1, addr2, ...addrs] = await ethers.getSigners();

    const VotingContract = await ethers.getContractFactory("VotingContract");
    votingContract = await VotingContract.deploy(owner.address);
    await votingContract.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await votingContract.owner()).to.equal(owner.address);
    });

    it("Should have zero elections initially", async function () {
      expect(await votingContract.getTotalElections()).to.equal(0);
    });
  });

  describe("Election Creation", function () {
    it("Should create an election", async function () {
      const tx = await votingContract.createElection(
        "Test Election",
        "Description of test election",
        0,
        0
      );
      await tx.wait();

      expect(await votingContract.getTotalElections()).to.equal(1);

      const electionIds = await votingContract.getAllElectionIds();
      expect(electionIds.length).to.equal(1);

      const [title, description, startTime, endTime, isActive, isEnded, totalVotes, candidateCount] =
        await votingContract.getElection(1);

      expect(title).to.equal("Test Election");
      expect(description).to.equal("Description of test election");
      expect(isActive).to.equal(false);
      expect(isEnded).to.equal(false);
      expect(totalVotes).to.equal(0);
    });

    it("Should emit ElectionCreated event", async function () {
      await expect(
        votingContract.createElection("Test Election", "Description", 0, 0)
      ).to.emit(votingContract, "ElectionCreated");
    });

    it("Should fail if title is empty", async function () {
      await expect(
        votingContract.createElection("", "Description", 0, 0)
      ).to.be.revertedWith("Title cannot be empty");
    });

    it("Should fail if non-owner tries to create election", async function () {
      await expect(
        votingContract.connect(addr1).createElection("Test", "Description", 0, 0)
      ).to.be.reverted;
    });
  });

  describe("Candidate Management", function () {
    beforeEach(async function () {
      await votingContract.createElection("Test Election", "Description", 0, 0);
    });

    it("Should add a candidate", async function () {
      const tx = await votingContract.addCandidate(1, "John Doe", "Democratic");
      await tx.wait();

      const [candidateIds, names, parties, voteCounts] =
        await votingContract.getCandidates(1);

      expect(names.length).to.equal(1);
      expect(names[0]).to.equal("John Doe");
      expect(parties[0]).to.equal("Democratic");
    });

    it("Should emit CandidateAdded event", async function () {
      await expect(
        votingContract.addCandidate(1, "John Doe", "Democratic")
      ).to.emit(votingContract, "CandidateAdded");
    });

    it("Should not allow duplicate candidates", async function () {
      await votingContract.addCandidate(1, "John Doe", "Democratic");
      await expect(
        votingContract.addCandidate(1, "John Doe", "Republican")
      ).to.be.revertedWith("Candidate already exists in this election");
    });

    it("Should add multiple candidates in batch", async function () {
      const names = ["John Doe", "Jane Smith", "Bob Johnson"];
      const parties = ["Democratic", "Republican", "Independent"];

      await votingContract.addCandidatesBatch(1, names, parties);

      const [candidateIds, namesResult, partiesResult, voteCounts] =
        await votingContract.getCandidates(1);

      expect(namesResult.length).to.equal(3);
    });
  });

  describe("Election Lifecycle", function () {
    beforeEach(async function () {
      await votingContract.createElection("Test Election", "Description", 0, 0);
      await votingContract.addCandidate(1, "John Doe", "Democratic");
    });

    it("Should start an election", async function () {
      await votingContract.startElection(1);

      const [title, desc, start, end, isActive, isEnded, votes, count] =
        await votingContract.getElection(1);

      expect(isActive).to.equal(true);
    });

    it("Should emit ElectionStarted event", async function () {
      await expect(votingContract.startElection(1)).to.emit(
        votingContract,
        "ElectionStarted"
      );
    });

    it("Should end an election", async function () {
      await votingContract.startElection(1);
      await votingContract.endElection(1);

      const [title, desc, start, end, isActive, isEnded, votes, count] =
        await votingContract.getElection(1);

      expect(isActive).to.equal(false);
      expect(isEnded).to.equal(true);
    });

    it("Should not allow voting on inactive election", async function () {
      const candidateId = ethers.keccak256(
        ethers.toUtf8Bytes("1John Doe")
      );

      await expect(
        votingContract.connect(addr1).castVote(1, candidateId)
      ).to.be.reverted;
    });
  });

  describe("Voting", function () {
    let candidateId;

    beforeEach(async function () {
      await votingContract.createElection("Test Election", "Description", 0, 0);
      await votingContract.addCandidate(1, "John Doe", "Democratic");
      await votingContract.startElection(1);

      candidateId = ethers.keccak256(
        ethers.solidityPacked(["uint256", "string"], [1, "John Doe"])
      );
    });

    it("Should cast a vote", async function () {
      const tx = await votingContract.connect(addr1).castVote(1, candidateId);
      await tx.wait();

      const hasVoted = await votingContract.hasUserVoted(1, addr1.address);
      expect(hasVoted).to.equal(true);

      const [cIds, names, parties, voteCounts] = await votingContract.getCandidates(1);
      expect(voteCounts[0]).to.equal(1);
    });

    it("Should emit VoteCast event", async function () {
      await expect(
        votingContract.connect(addr1).castVote(1, candidateId)
      ).to.emit(votingContract, "VoteCast");
    });

    it("Should prevent double voting", async function () {
      await votingContract.connect(addr1).castVote(1, candidateId);

      await expect(
        votingContract.connect(addr1).castVote(1, candidateId)
      ).to.be.revertedWith("You have already voted");
    });

    it("Should track voter choice", async function () {
      await votingContract.connect(addr1).castVote(1, candidateId);

      const choice = await votingContract.getVoterChoice(1, addr1.address);
      expect(choice).to.equal(candidateId);
    });

    it("Should update total votes", async function () {
      await votingContract.connect(addr1).castVote(1, candidateId);
      await votingContract.connect(addr2).castVote(1, candidateId);

      const [title, desc, start, end, isActive, isEnded, totalVotes, count] =
        await votingContract.getElection(1);

      expect(totalVotes).to.equal(2);
    });

    it("Should not allow voting after election ends", async function () {
      await votingContract.endElection(1);

      await expect(
        votingContract.connect(addr1).castVote(1, candidateId)
      ).to.be.reverted;
    });
  });

  describe("Results", function () {
    let candidateId1;
    let candidateId2;

    beforeEach(async function () {
      await votingContract.createElection("Test Election", "Description", 0, 0);
      await votingContract.addCandidate(1, "John Doe", "Democratic");
      await votingContract.addCandidate(1, "Jane Smith", "Republican");
      await votingContract.startElection(1);

      candidateId1 = ethers.keccak256(
        ethers.solidityPacked(["uint256", "string"], [1, "John Doe"])
      );
      candidateId2 = ethers.keccak256(
        ethers.solidityPacked(["uint256", "string"], [1, "Jane Smith"])
      );
    });

    it("Should return correct results", async function () {
      await votingContract.connect(addr1).castVote(1, candidateId1);
      await votingContract.connect(addr2).castVote(1, candidateId2);

      const [cIds, names, parties, voteCounts, totalVotes, isEnded] =
        await votingContract.getResults(1);

      expect(totalVotes).to.equal(2);
      expect(voteCounts.length).to.equal(2);
    });
  });

  describe("Can Vote Check", function () {
    let candidateId;

    beforeEach(async function () {
      await votingContract.createElection("Test Election", "Description", 0, 0);
      await votingContract.addCandidate(1, "John Doe", "Democratic");
      candidateId = ethers.keccak256(
        ethers.solidityPacked(["uint256", "string"], [1, "John Doe"])
      );
    });

    it("Should return false for inactive election", async function () {
      const canVote = await votingContract.canVote(1);
      expect(canVote).to.equal(false);
    });

    it("Should return true for active election", async function () {
      await votingContract.startElection(1);
      const canVote = await votingContract.canVote(1);
      expect(canVote).to.equal(true);
    });

    it("Should return false after election ends", async function () {
      await votingContract.startElection(1);
      await votingContract.endElection(1);
      const canVote = await votingContract.canVote(1);
      expect(canVote).to.equal(false);
    });
  });
});
