// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @notice Реєстр ключів і спільний вимикач операцій трьох контрактів.
contract Identity is Pausable {
    enum State { Missing, Active, Pending }
    struct Profile {
        address key;
        uint64 epoch;
        address[3] guardians;
        address proposed;
        uint64 until;
        address voter;
    }
    address public immutable admin;
    mapping(bytes32 => Profile) private profiles;

    error Forbidden();
    error Exists();
    error Unknown();
    error BadKey();
    error BadGuardians();
    error Expired();
    error Stale();
    error Conflict();
    error Duplicate();

    event Created(bytes32 indexed id, address key);
    event Rotated(bytes32 indexed id, address key, uint64 epoch);
    event Approved(bytes32 indexed id, address voter, address key, uint64 epoch, uint64 until);

    /// @notice Адміністратор може зупиняти роботу, але не підміняти ключі.
    constructor() { admin = msg.sender; }

    /// @notice Спільна пауза. Повторне встановлення того самого стану заборонено.
    function stop(bool on) external {
        if (msg.sender != admin) revert Forbidden();
        if (on) _pause();
        else _unpause();
    }

    /// @notice Реєструє DID, прив'язаний до початкового ключа та випадкової солі.
    function create(bytes32 salt, address[3] calldata guardians) external whenNotPaused returns (bytes32 id) {
        id = keccak256(abi.encode(msg.sender, salt));
        Profile storage p = profiles[id];
        if (p.key != address(0)) revert Exists();
        for (uint256 i; i < 3; ++i) {
            if (guardians[i] == address(0) || guardians[i] == msg.sender) revert BadGuardians();
            if (guardians[i] == guardians[(i + 1) % 3]) revert BadGuardians();
        }
        p.key = msg.sender;
        p.epoch = 1;
        p.guardians = guardians;
        emit Created(id, msg.sender);
    }

    /// @notice Після спливу строку незавершена пропозиція більше не діє.
    function state(bytes32 id) public view returns (State) {
        Profile storage p = profiles[id];
        if (p.key == address(0)) return State.Missing;
        if (block.timestamp < p.until) return State.Pending;
        return State.Active;
    }

    /// @notice Чинний ключ і версія для перевірки підпису.
    function resolve(bytes32 id) external view returns (address, uint64) {
        Profile storage p = profiles[id];
        if (p.key == address(0)) revert Unknown();
        return (p.key, p.epoch);
    }

    function checkKey(Profile storage p, address next) private view {
        if (next == address(0) || next == p.key) revert BadKey();
        for (uint256 i; i < 3; ++i) {
            if (p.guardians[i] == next) revert BadKey();
        }
    }

    function change(Profile storage p, bytes32 id, address next) private {
        p.key = next;
        p.epoch++;
        delete p.proposed;
        delete p.until;
        delete p.voter;
        emit Rotated(id, next, p.epoch);
    }

    /// @notice Заміна власником скасовує незавершене відновлення.
    function rotate(bytes32 id, address next) external whenNotPaused {
        Profile storage p = profiles[id];
        if (p.key != msg.sender) revert Forbidden();
        checkKey(p, next);
        change(p, id, next);
    }

    /// @notice Для відновлення потрібні два різні голоси за однакові параметри.
    function approve(bytes32 id, address next, uint64 epoch, uint64 until) external whenNotPaused {
        Profile storage p = profiles[id];
        if (msg.sender != p.guardians[0] && msg.sender != p.guardians[1] &&
            msg.sender != p.guardians[2]) revert Forbidden();
        if (epoch != p.epoch) revert Stale();
        if (until <= block.timestamp || until > block.timestamp + 1 days) revert Expired();
        checkKey(p, next);
        emit Approved(id, msg.sender, next, epoch, until);
        if (state(id) == State.Pending) {
            if (p.voter == msg.sender) revert Duplicate();
            if (p.proposed != next || p.until != until) revert Conflict();
            change(p, id, next);
        } else {
            p.proposed = next;
            p.until = until;
            p.voter = msg.sender;
        }
    }
}
