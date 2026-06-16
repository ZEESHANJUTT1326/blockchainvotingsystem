// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title VotingContract
 * @dev A comprehensive voting contract that manages multiple elections on Polygon
 * @author FYP Blockchain Voting System
 */
contract VotingContract is Ownable, ReentrancyGuard {

    // ============ Structs ============

    struct Candidate {
        bytes32 candidateId;      // Unique identifier (keccak256 of name)
        string name;              // Candidate name
        string party;             // Political party
        uint256 voteCount;        // Current vote count
    }

    struct Election {
        uint256 electionId;       // Unique election ID
        string title;             // Election title
        string description;       // Election description
        uint256 startTime;        // Start timestamp
        uint256 endTime;          // End timestamp
        bool isActive;            // Is election active
        bool isEnded;             // Has election ended
        address createdBy;        // Admin who created it
        uint256 totalVotes;       // Total votes cast
    }

    // ============ State Variables ============

    // Mapping from election ID to Election struct
    mapping(uint256 => Election) public elections;

    // Mapping from election ID to array of candidate IDs
    mapping(uint256 => bytes32[]) public electionCandidates;

    // Mapping from election ID to candidate ID to Candidate struct
    mapping(uint256 => mapping(bytes32 => Candidate)) public candidates;

    // Mapping to track if a voter has voted in an election
    // electionId => voterAddress => hasVoted
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    // Mapping to track which candidate a voter voted for
    // electionId => voterAddress => candidateId
    mapping(uint256 => mapping(address => bytes32)) public voterChoice;

    // Array of all election IDs
    uint256[] public allElectionIds;

    // Counter for election IDs
    uint256 private nextElectionId;

    // ============ Events ============

    event ElectionCreated(
        uint256 indexed electionId,
        string title,
        address indexed createdBy,
        uint256 timestamp
    );

    event CandidateAdded(
        uint256 indexed electionId,
        bytes32 indexed candidateId,
        string name,
        string party
    );

    event VoteCast(
        uint256 indexed electionId,
        bytes32 indexed candidateId,
        address indexed voter,
        uint256 blockNumber,
        uint256 timestamp
    );

    event ElectionStarted(
        uint256 indexed electionId,
        uint256 timestamp
    );

    event ElectionEnded(
        uint256 indexed electionId,
        uint256 totalVotes,
        uint256 timestamp
    );

    event ElectionDatesUpdated(
        uint256 indexed electionId,
        uint256 newStartTime,
        uint256 newEndTime
    );

    // ============ Modifiers ============

    modifier electionExists(uint256 _electionId) {
        require(elections[_electionId].electionId != 0, "Election does not exist");
        _;
    }

    modifier electionActive(uint256 _electionId) {
        require(elections[_electionId].isActive, "Election is not active");
        require(!elections[_electionId].isEnded, "Election has ended");
        _;
    }

    modifier electionNotEnded(uint256 _electionId) {
        require(!elections[_electionId].isEnded, "Election has already ended");
        _;
    }

    modifier candidateExists(uint256 _electionId, bytes32 _candidateId) {
        require(
            candidates[_electionId][_candidateId].candidateId == _candidateId,
            "Candidate does not exist"
        );
        _;
    }

    // ============ Constructor ============

    constructor(address initialOwner) Ownable(initialOwner) {
        nextElectionId = 1;
    }

    // ============ Admin Functions ============

    /**
     * @dev Create a new election
     * @param _title Election title
     * @param _description Election description
     * @param _startTime Start timestamp (0 for manual start)
     * @param _endTime End timestamp (0 for manual end)
     * @return electionId The ID of the created election
     */
    function createElection(
        string memory _title,
        string memory _description,
        uint256 _startTime,
        uint256 _endTime
    ) external onlyOwner returns (uint256) {
        require(bytes(_title).length > 0, "Title cannot be empty");
        require(
            _endTime == 0 || _startTime == 0 || _endTime > _startTime,
            "End time must be after start time"
        );

        uint256 electionId = nextElectionId;
        nextElectionId++;

        elections[electionId] = Election({
            electionId: electionId,
            title: _title,
            description: _description,
            startTime: _startTime,
            endTime: _endTime,
            isActive: false,
            isEnded: false,
            createdBy: msg.sender,
            totalVotes: 0
        });

        allElectionIds.push(electionId);

        emit ElectionCreated(electionId, _title, msg.sender, block.timestamp);

        return electionId;
    }

    /**
     * @dev Add a candidate to an election
     * @param _electionId Election ID
     * @param _name Candidate name
     * @param _party Political party
     * @return candidateId The ID of the added candidate
     */
    function addCandidate(
        uint256 _electionId,
        string memory _name,
        string memory _party
    )
        external
        onlyOwner
        electionExists(_electionId)
        electionNotEnded(_electionId)
        returns (bytes32)
    {
        require(bytes(_name).length > 0, "Candidate name cannot be empty");

        bytes32 candidateId = keccak256(abi.encodePacked(_electionId, _name));

        require(
            candidates[_electionId][candidateId].candidateId != candidateId,
            "Candidate already exists in this election"
        );

        candidates[_electionId][candidateId] = Candidate({
            candidateId: candidateId,
            name: _name,
            party: _party,
            voteCount: 0
        });

        electionCandidates[_electionId].push(candidateId);

        emit CandidateAdded(_electionId, candidateId, _name, _party);

        return candidateId;
    }

    /**
     * @dev Add multiple candidates at once
     * @param _electionId Election ID
     * @param _names Array of candidate names
     * @param _parties Array of political parties
     */
    function addCandidatesBatch(
        uint256 _electionId,
        string[] memory _names,
        string[] memory _parties
    ) external onlyOwner electionExists(_electionId) electionNotEnded(_electionId) {
        require(_names.length == _parties.length, "Arrays length mismatch");
        require(_names.length > 0, "No candidates provided");

        for (uint256 i = 0; i < _names.length; i++) {
            require(bytes(_names[i]).length > 0, "Candidate name cannot be empty");

            bytes32 candidateId = keccak256(abi.encodePacked(_electionId, _names[i]));

            if (candidates[_electionId][candidateId].candidateId != candidateId) {
                candidates[_electionId][candidateId] = Candidate({
                    candidateId: candidateId,
                    name: _names[i],
                    party: _parties[i],
                    voteCount: 0
                });

                electionCandidates[_electionId].push(candidateId);

                emit CandidateAdded(_electionId, candidateId, _names[i], _parties[i]);
            }
        }
    }

    /**
     * @dev Start an election
     * @param _electionId Election ID
     */
    function startElection(uint256 _electionId)
        external
        onlyOwner
        electionExists(_electionId)
        electionNotEnded(_electionId)
    {
        Election storage election = elections[_electionId];
        require(!election.isActive, "Election is already active");

        election.isActive = true;

        if (election.startTime == 0) {
            election.startTime = block.timestamp;
        }

        emit ElectionStarted(_electionId, block.timestamp);
    }

    /**
     * @dev End an election
     * @param _electionId Election ID
     */
    function endElection(uint256 _electionId)
        external
        onlyOwner
        electionExists(_electionId)
    {
        Election storage election = elections[_electionId];
        require(!election.isEnded, "Election already ended");

        election.isEnded = true;
        election.isActive = false;
        election.endTime = block.timestamp;

        emit ElectionEnded(_electionId, election.totalVotes, block.timestamp);
    }

    /**
     * @dev Update election dates
     * @param _electionId Election ID
     * @param _startTime New start time
     * @param _endTime New end time
     */
    function updateElectionDates(
        uint256 _electionId,
        uint256 _startTime,
        uint256 _endTime
    )
        external
        onlyOwner
        electionExists(_electionId)
        electionNotEnded(_electionId)
    {
        require(
            _endTime == 0 || _startTime == 0 || _endTime > _startTime,
            "End time must be after start time"
        );

        elections[_electionId].startTime = _startTime;
        elections[_electionId].endTime = _endTime;

        emit ElectionDatesUpdated(_electionId, _startTime, _endTime);
    }

    // ============ Voting Functions ============

    /**
     * @dev Cast a vote for a candidate
     * @param _electionId Election ID
     * @param _candidateId Candidate ID
     */
    function castVote(uint256 _electionId, bytes32 _candidateId)
        external
        nonReentrant
        electionActive(_electionId)
        candidateExists(_electionId, _candidateId)
    {
        require(!hasVoted[_electionId][msg.sender], "You have already voted");

        Election storage election = elections[_electionId];

        // Check if voting period is valid
        if (election.startTime > 0 && block.timestamp < election.startTime) {
            revert("Voting has not started yet");
        }
        if (election.endTime > 0 && block.timestamp > election.endTime) {
            revert("Voting has ended");
        }

        // Record the vote
        hasVoted[_electionId][msg.sender] = true;
        voterChoice[_electionId][msg.sender] = _candidateId;

        candidates[_electionId][_candidateId].voteCount++;
        election.totalVotes++;

        emit VoteCast(
            _electionId,
            _candidateId,
            msg.sender,
            block.number,
            block.timestamp
        );
    }

    // ============ View Functions ============

    /**
     * @dev Get election details
     * @param _electionId Election ID
     */
    function getElection(uint256 _electionId)
        external
        view
        electionExists(_electionId)
        returns (
            string memory title,
            string memory description,
            uint256 startTime,
            uint256 endTime,
            bool isActive,
            bool isEnded,
            uint256 totalVotes,
            uint256 candidateCount
        )
    {
        Election storage election = elections[_electionId];
        return (
            election.title,
            election.description,
            election.startTime,
            election.endTime,
            election.isActive,
            election.isEnded,
            election.totalVotes,
            electionCandidates[_electionId].length
        );
    }

    /**
     * @dev Get all election IDs
     */
    function getAllElectionIds() external view returns (uint256[] memory) {
        return allElectionIds;
    }

    /**
     * @dev Get all candidates for an election
     * @param _electionId Election ID
     */
    function getCandidates(uint256 _electionId)
        external
        view
        electionExists(_electionId)
        returns (
            bytes32[] memory candidateIds,
            string[] memory names,
            string[] memory parties,
            uint256[] memory voteCounts
        )
    {
        bytes32[] storage cIds = electionCandidates[_electionId];
        uint256 length = cIds.length;

        candidateIds = new bytes32[](length);
        names = new string[](length);
        parties = new string[](length);
        voteCounts = new uint256[](length);

        for (uint256 i = 0; i < length; i++) {
            Candidate storage candidate = candidates[_electionId][cIds[i]];
            candidateIds[i] = candidate.candidateId;
            names[i] = candidate.name;
            parties[i] = candidate.party;
            voteCounts[i] = candidate.voteCount;
        }
    }

    /**
     * @dev Get results for an election (only after election ends)
     * @param _electionId Election ID
     */
    function getResults(uint256 _electionId)
        external
        view
        electionExists(_electionId)
        returns (
            bytes32[] memory candidateIds,
            string[] memory names,
            string[] memory parties,
            uint256[] memory voteCounts,
            uint256 totalVotes,
            bool isEnded
        )
    {
        bytes32[] storage cIds = electionCandidates[_electionId];
        uint256 length = cIds.length;

        candidateIds = new bytes32[](length);
        names = new string[](length);
        parties = new string[](length);
        voteCounts = new uint256[](length);

        for (uint256 i = 0; i < length; i++) {
            Candidate storage candidate = candidates[_electionId][cIds[i]];
            candidateIds[i] = candidate.candidateId;
            names[i] = candidate.name;
            parties[i] = candidate.party;
            voteCounts[i] = candidate.voteCount;
        }

        return (
            candidateIds,
            names,
            parties,
            voteCounts,
            elections[_electionId].totalVotes,
            elections[_electionId].isEnded
        );
    }

    /**
     * @dev Get candidate details
     * @param _electionId Election ID
     * @param _candidateId Candidate ID
     */
    function getCandidate(uint256 _electionId, bytes32 _candidateId)
        external
        view
        candidateExists(_electionId, _candidateId)
        returns (
            string memory name,
            string memory party,
            uint256 voteCount
        )
    {
        Candidate storage candidate = candidates[_electionId][_candidateId];
        return (candidate.name, candidate.party, candidate.voteCount);
    }

    /**
     * @dev Check if a voter has voted
     * @param _electionId Election ID
     * @param _voter Voter address
     */
    function hasUserVoted(uint256 _electionId, address _voter)
        external
        view
        electionExists(_electionId)
        returns (bool)
    {
        return hasVoted[_electionId][_voter];
    }

    /**
     * @dev Get voter's choice
     * @param _electionId Election ID
     * @param _voter Voter address
     */
    function getVoterChoice(uint256 _electionId, address _voter)
        external
        view
        electionExists(_electionId)
        returns (bytes32 candidateId)
    {
        require(hasVoted[_electionId][_voter], "Voter has not voted yet");
        return voterChoice[_electionId][_voter];
    }

    /**
     * @dev Get total number of elections
     */
    function getTotalElections() external view returns (uint256) {
        return allElectionIds.length;
    }

    /**
     * @dev Check if election is active and voting is allowed
     * @param _electionId Election ID
     */
    function canVote(uint256 _electionId) external view returns (bool) {
        Election storage election = elections[_electionId];
        if (!election.isActive || election.isEnded) return false;
        if (election.startTime > 0 && block.timestamp < election.startTime) return false;
        if (election.endTime > 0 && block.timestamp > election.endTime) return false;
        return true;
    }
}
