// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract SimpleStorage {
    // ── State variables ──────────────────────────────────────────────────────
    uint256 private storedValue;          // original variable
    uint256 public  counter;              // new uint  (tracks increment calls)
    string  public  label;                // new string variable

    address public lastSender;

    // ── Events ───────────────────────────────────────────────────────────────
    event ValueChanged(
        address indexed by,
        uint256 oldValue,
        uint256 newValue
    );

    event CounterIncremented(
        address indexed by,
        uint256 newCounter
    );

    event LabelChanged(
        address indexed by,
        string  newLabel
    );

    // ── Constructor ──────────────────────────────────────────────────────────
    constructor() {
        storedValue = 5;   // default kept from original
        counter     = 0;
        label       = "SimpleStorage";
    }

    // ── Original functions ───────────────────────────────────────────────────
    function set(uint256 _value) public {
        uint256 old = storedValue;
        storedValue  = _value;
        lastSender   = msg.sender;
        emit ValueChanged(msg.sender, old, _value);
    }

    function get() public view returns (uint256) {
        return storedValue;
    }

    // ── New functions ────────────────────────────────────────────────────────

    /// @notice Increments `counter` by 1 and emits CounterIncremented.
    function increment() public {
        counter += 1;
        lastSender = msg.sender;
        emit CounterIncremented(msg.sender, counter);
    }

    /// @notice Sets the string label and emits LabelChanged.
    function setLabel(string memory _label) public {
        label      = _label;
        lastSender = msg.sender;
        emit LabelChanged(msg.sender, _label);
    }

    /// @notice Returns all state in one call (handy for debugging).
    function getAll() public view returns (
        uint256 value_,
        uint256 counter_,
        string memory label_,
        address lastSender_
    ) {
        return (storedValue, counter, label, lastSender);
    }
}
