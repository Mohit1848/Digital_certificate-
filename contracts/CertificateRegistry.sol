// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

contract CertificateRegistry {
    struct Certificate {
        bytes32 pdfHash;
        uint64 issuedAt;
        uint64 revokedAt;
    }

    address public immutable college;
    mapping(string => Certificate) public certificates;

    event Issued(string id, bytes32 pdfHash, uint64 issuedAt);
    event Revoked(string id, uint64 revokedAt);

    constructor() {
        college = msg.sender;
    }

    modifier onlyCollege() {
        require(msg.sender == college, "Only college");
        _;
    }

    function issue(string calldata id, bytes32 pdfHash) external onlyCollege {
        require(bytes(id).length != 0, "Empty ID");
        require(pdfHash != bytes32(0), "Zero hash");
        require(certificates[id].pdfHash == bytes32(0), "Duplicate ID");

        uint64 issuedAt = uint64(block.timestamp);
        certificates[id] = Certificate(pdfHash, issuedAt, 0);
        emit Issued(id, pdfHash, issuedAt);
    }

    function revoke(string calldata id) external onlyCollege {
        Certificate storage certificate = certificates[id];
        require(certificate.pdfHash != bytes32(0), "Unknown ID");
        require(certificate.revokedAt == 0, "Already revoked");

        certificate.revokedAt = uint64(block.timestamp);
        emit Revoked(id, certificate.revokedAt);
    }
}
