// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract BugBountyRegistry {
    struct Report {
        address researcher;
        string ipfsCID;
        uint8 severity;      // 0 = info, 1 = low, 2 = medium, 3 = high, 4 = critical
        uint256 timestamp;
        bool revealed;
        bool exists;
    }

    mapping(bytes32 => Report) private reports;
    mapping(address => uint256) public reputation;

    event ReportSubmitted(
        address indexed researcher,
        bytes32 indexed reportHash,
        string ipfsCID,
        uint8 severity,
        uint256 timestamp
    );

    event ReportRevealed(
        address indexed researcher,
        bytes32 indexed reportHash,
        uint256 reputationGained
    );

    function submitReport(
        bytes32 reportHash,
        string calldata ipfsCID,
        uint8 severity
    ) external {
        require(reportHash != bytes32(0), "Invalid hash");
        require(!reports[reportHash].exists, "Duplicate report");
        require(bytes(ipfsCID).length > 0, "CID required");
        require(severity <= 4, "Severity must be 0-4");

        reports[reportHash] = Report({
            researcher: msg.sender,
            ipfsCID: ipfsCID,
            severity: severity,
            timestamp: block.timestamp,
            revealed: false,
            exists: true
        });

        emit ReportSubmitted(msg.sender, reportHash, ipfsCID, severity, block.timestamp);
    }

    function revealReport(bytes32 reportHash, string calldata plainText) external {
        Report storage r = reports[reportHash];
        require(r.exists, "Report not found");
        require(r.researcher == msg.sender, "Not the reporter");
        require(!r.revealed, "Already revealed");
        require(sha256(bytes(plainText)) == reportHash, "Hash mismatch");

        r.revealed = true;

        uint256 gained = _scoreFromSeverity(r.severity);
        reputation[msg.sender] += gained;

        emit ReportRevealed(msg.sender, reportHash, gained);
    }

    function getReport(bytes32 reportHash) external view returns (Report memory) {
        require(reports[reportHash].exists, "Report not found");
        return reports[reportHash];
    }

    function _scoreFromSeverity(uint8 severity) internal pure returns (uint256) {
        if (severity == 4) return 50;
        if (severity == 3) return 30;
        if (severity == 2) return 20;
        if (severity == 1) return 10;
        return 5;
    }
}