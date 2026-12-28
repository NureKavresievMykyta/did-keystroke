// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;
import {Identity} from "./Identity.sol";

/// @notice Журнал одноразових запитів без DID та вектора натискань.
contract Risk {
    struct Policy { bytes32 model; uint8 limit; }
    struct Decision {
        bytes32 model;
        bytes32 inputHash;
        address service;
        uint64 until;
        uint8 score;
        uint8 limit;
        bool stepUp;
    }
    Identity public immutable identity;
    address public oracle;
    mapping(address => Policy) public policy;
    mapping(bytes32 => Decision) public decisions;
    error Forbidden();
    error BadOracle();
    error BadLimit();
    error WrongModel();
    error BadInput();
    error Expired();
    error Replay();
    error Stopped();
    event OracleSet(address indexed oracle);
    event PolicySet(address indexed service, uint8 limit, bytes32 model);
    event Recorded(bytes32 indexed request, bool stepUp, bytes32 model, bytes32 inputHash, uint8 score);

    /// @notice Фіксує реєстр і першого оракула.
    constructor(Identity source, address initial) {
        identity = source;
        if (initial == address(0)) revert BadOracle();
        oracle = initial;
        emit OracleSet(initial);
    }

    /// @notice Адміністратор замінює оракула, зокрема під час паузи.
    function setOracle(address next) external {
        if (msg.sender != identity.admin()) revert Forbidden();
        if (next == address(0) || next == oracle) revert BadOracle();
        oracle = next;
        emit OracleSet(next);
    }

    /// @notice Сервіс задає поріг лише для власної адреси.
    function setPolicy(uint8 limit, bytes32 model) external {
        if (identity.paused()) revert Stopped();
        if (limit > 100) revert BadLimit();
        if (model == bytes32(0)) revert WrongModel();
        policy[msg.sender] = Policy(model, limit);
        emit PolicySet(msg.sender, limit, model);
    }

    /// @notice Оракул записує бал, версію моделі і SHA-256 вхідного пакета.
    function record(address service, bytes32 request, uint8 score, bytes32 model,
                    bytes32 inputHash, uint64 until) external {
        if (msg.sender != oracle) revert Forbidden();
        if (identity.paused()) revert Stopped();
        if (score > 100 || request == bytes32(0) || inputHash == bytes32(0)) revert BadInput();
        if (until <= block.timestamp || until > block.timestamp + 90) revert Expired();
        if (decisions[request].service != address(0)) revert Replay();
        Policy memory rule = policy[service];
        if (model == bytes32(0) || rule.model != model) revert WrongModel();
        bool stepUp = score >= rule.limit;
        decisions[request] = Decision(model, inputHash, service, until, score, rule.limit, stepUp);
        emit Recorded(request, stepUp, model, inputHash, score);
    }
}
