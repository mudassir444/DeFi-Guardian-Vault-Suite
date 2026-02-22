// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title GuardianVault
 * @author DeFi Guardian Suite
 * @notice A secure vault for depositing and withdrawing ETH
 * @dev Prevents over-withdrawal by tracking individual balances
 */
contract GuardianVault {
    // ─── State ───────────────────────────────────────────────────────
    mapping(address => uint256) private balances;
    uint256 public totalDeposits;

    // ─── Events ──────────────────────────────────────────────────────
    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);

    // ─── Errors ──────────────────────────────────────────────────────
    error ZeroDepositNotAllowed();
    error ZeroWithdrawalNotAllowed();
    error InsufficientBalance(uint256 requested, uint256 available);
    error TransferFailed();

    // ─── Modifiers ───────────────────────────────────────────────────
    modifier nonZeroDeposit() {
        if (msg.value == 0) revert ZeroDepositNotAllowed();
        _;
    }

    modifier nonZeroWithdrawal(uint256 amount) {
        if (amount == 0) revert ZeroWithdrawalNotAllowed();
        _;
    }

    // ─── External Functions ──────────────────────────────────────────

    /**
     * @notice Deposit ETH into the vault
     * @dev msg.value must be greater than 0
     */
    function deposit() external payable nonZeroDeposit {
        balances[msg.sender] += msg.value;
        totalDeposits += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    /**
     * @notice Withdraw ETH from the vault
     * @param amount The amount of ETH to withdraw (in wei)
     * @dev Prevents over-withdrawal by checking the user's balance
     */
    function withdraw(uint256 amount) external nonZeroWithdrawal(amount) {
        uint256 userBalance = balances[msg.sender];

        if (amount > userBalance) {
            revert InsufficientBalance(amount, userBalance);
        }

        // Effects before interactions (CEI pattern)
        balances[msg.sender] -= amount;
        totalDeposits -= amount;

        // Interaction
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        if (!success) revert TransferFailed();

        emit Withdrawn(msg.sender, amount);
    }

    /**
     * @notice Get the balance of a specific user
     * @param user The address to query
     * @return The user's vault balance in wei
     */
    function getBalance(address user) external view returns (uint256) {
        return balances[user];
    }

    /**
     * @notice Get the caller's own balance
     * @return The caller's vault balance in wei
     */
    function getMyBalance() external view returns (uint256) {
        return balances[msg.sender];
    }

    /**
     * @notice Receive ETH directly (treated as deposit)
     */
    receive() external payable {
        if (msg.value > 0) {
            balances[msg.sender] += msg.value;
            totalDeposits += msg.value;
            emit Deposited(msg.sender, msg.value);
        }
    }
}
