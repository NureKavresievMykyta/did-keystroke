// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;
import {Identity} from "./Identity.sol";

/// @notice Лише статус і посилання на DID. Документ залишається у гаманці.
contract Credentials {
    struct Entry {
        bytes32 id;
        address issuer;
        uint64 expiry;
        bool revoked;
    }
    Identity public immutable identity;
    mapping(address => bool) public issuers;
    mapping(bytes32 => Entry) public entries;
    error Forbidden();
    error BadIssuer();
    error Exists();
    error Expired();
    error RevokedAlready();
    error Stopped();
    event IssuerSet(address indexed issuer, bool enabled);
    event Issued(bytes32 indexed vc, bytes32 indexed id, address issuer, uint64 expiry);
    event Revoked(bytes32 indexed vc);

    /// @notice Підключення реєстру ключів і спільного керування.
    constructor(Identity source) { identity = source; }

    /// @notice Адміністратор надає або призупиняє повноваження видавця.
    function setIssuer(address issuer, bool enabled) external {
        if (msg.sender != identity.admin()) revert Forbidden();
        if (issuer == address(0)) revert BadIssuer();
        issuers[issuer] = enabled;
        emit IssuerSet(issuer, enabled);
    }

    /// @notice Прив'язує випадковий серійний номер до наявного DID.
    function issue(bytes32 vc, bytes32 id, uint64 expiry) external {
        if (identity.paused()) revert Stopped();
        if (!issuers[msg.sender]) revert Forbidden();
        if (entries[vc].issuer != address(0)) revert Exists();
        if (expiry <= block.timestamp) revert Expired();
        identity.resolve(id);
        entries[vc] = Entry(id, msg.sender, expiry, false);
        emit Issued(vc, id, msg.sender, expiry);
    }

    /// @notice Первинний видавець може відкликати документ навіть під час паузи.
    function revoke(bytes32 vc) external {
        Entry storage v = entries[vc];
        if (v.issuer != msg.sender) revert Forbidden();
        if (v.revoked) revert RevokedAlready();
        v.revoked = true;
        emit Revoked(vc);
    }

    /// @notice Нечинний видавець, пауза, сплив строку або інший DID дають false.
    function valid(bytes32 vc, bytes32 id) external view returns (bool) {
        Entry storage v = entries[vc];
        return v.id == id && !v.revoked && issuers[v.issuer] &&
            block.timestamp < v.expiry && !identity.paused();
    }
}
