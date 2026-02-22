# 🛡️ DeFi Guardian Vault Suite

> A full-scale, local-first DeFi automation framework ensuring users never lose funds due to UI or Smart Contract integration bugs.

[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)](https://soliditylang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?logo=playwright)](https://playwright.dev/)
[![Hardhat](https://img.shields.io/badge/Hardhat-Local_Node-FFF100?logo=ethereum)](https://hardhat.org/)

---

## 📋 Table of Contents

- [Architecture Overview](#-architecture-overview)
- [Quick Start](#-quick-start)
- [Smart Contract](#-smart-contract-the-engine)
- [Frontend Dashboard](#-frontend-dashboard-the-bridge)
- [E2E Automation Framework](#-e2e-automation-framework-the-masterpiece)
- [Running Tests](#-running-tests)
- [Project Structure](#-project-structure)

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    E2E Test Framework                        │
│              (Playwright + Mock Provider)                    │
│                                                             │
│  ┌─────────────┐    ┌──────────────┐    ┌───────────────┐  │
│  │ Golden Path  │    │  Negative    │    │  Test Fixtures │  │
│  │   Tests      │    │  Tests       │    │  (Snapshot     │  │
│  │              │    │              │    │   Isolation)   │  │
│  └──────┬───────┘    └──────┬───────┘    └───────┬───────┘  │
│         │                   │                    │          │
│         └───────────────────┼────────────────────┘          │
│                             │                               │
│                    ┌────────▼────────┐                      │
│                    │  Mock Ethereum  │                      │
│                    │   Provider      │                      │
│                    │ (simulates      │                      │
│                    │  MetaMask)      │                      │
│                    └────────┬────────┘                      │
└─────────────────────────────┼───────────────────────────────┘
                              │
                    ┌─────────▼─────────┐
                    │   React DApp      │
                    │   (Vite + ethers) │
                    └─────────┬─────────┘
                              │
                    ┌─────────▼─────────┐
                    │  GuardianVault    │
                    │  Smart Contract   │
                    │  (Solidity)       │
                    └─────────┬─────────┘
                              │
                    ┌─────────▼─────────┐
                    │  Hardhat Local    │
                    │  Blockchain Node  │
                    │  (localhost:8545) │
                    └───────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** >= 18.x
- **npm** >= 9.x

### 1. Install Dependencies

```bash
# Install root (Hardhat) dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..

# Install E2E test dependencies
cd e2e && npm install && npx playwright install chromium && cd ..
```

Or use the shortcut:
```bash
npm run setup
```

### 2. Start the Local Blockchain

```bash
# Terminal 1: Start the Hardhat node
npm run node
```

This starts a local Ethereum node at `http://127.0.0.1:8545` with 20 pre-funded accounts (10,000 ETH each).

### 3. Deploy the Smart Contract

```bash
# Terminal 2: Deploy GuardianVault to the local node
npm run deploy
```

You will see:
```
🛡️  Deploying GuardianVault...
✅ GuardianVault deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3
📋 ABI copied to frontend/src/contracts/
📝 Deployment info saved to frontend/src/contracts/deployment.json
```

### 4. Start the Frontend

```bash
# Terminal 3: Start the React dev server
npm run frontend:dev
```

The dashboard will be available at `http://localhost:5173`.

### 5. Run All Tests

```bash
# Run smart contract unit tests
npm test

# Run E2E browser automation tests (in a separate terminal)
cd e2e && npx playwright test
```

---

## ⚙️ Smart Contract (The "Engine")

**File:** `contracts/GuardianVault.sol`

### Functions

| Function | Description |
|----------|-------------|
| `deposit()` | Deposit ETH into the vault (payable) |
| `withdraw(uint256 amount)` | Withdraw ETH from the vault |
| `getBalance(address user)` | Get a specific user's balance |
| `getMyBalance()` | Get the caller's own balance |
| `totalDeposits` | Total ETH locked in the vault |

### Security Features

- **Over-Withdrawal Prevention**: Users cannot withdraw more than their deposited balance
- **Zero-Value Guards**: Prevents deposits and withdrawals of 0 ETH
- **CEI Pattern**: Checks-Effects-Interactions pattern prevents reentrancy
- **Custom Errors**: Gas-efficient error handling with `ZeroDepositNotAllowed`, `ZeroWithdrawalNotAllowed`, and `InsufficientBalance`

### Contract Tests (19 tests)

```bash
npm test
```

```
  GuardianVault
    Deployment
      ✔ Should deploy with zero total deposits
      ✔ Should have zero balance for any address initially
    Deposit
      ✔ Should accept ETH deposits
      ✔ Should emit Deposited event
      ✔ Should update totalDeposits
      ✔ Should allow multiple deposits from same user
      ✔ Should revert on zero deposit
    Withdraw
      ✔ Should allow partial withdrawal
      ✔ Should allow full withdrawal
      ✔ Should emit Withdrawn event
      ✔ Should update totalDeposits on withdrawal
      ✔ Should transfer ETH to the user on withdrawal
      ✔ Should REVERT on over-withdrawal (Security: InsufficientBalance)
      ✔ Should REVERT when user with zero balance tries to withdraw
      ✔ Should revert on zero withdrawal
    Balance Queries
      ✔ getBalance returns correct balance for a user
      ✔ getMyBalance returns the caller's own balance
      ✔ Balances are isolated between users
    Receive Function
      ✔ Should accept direct ETH transfers as deposits
```

---

## 🌐 Frontend Dashboard (The "Bridge")

**Tech Stack:** React 18 + Vite + ethers.js v6

### Features

- 🦊 **Connect Wallet** button with MetaMask integration
- 📍 **Current Account Address** display
- 📥 **Deposit** with ETH amount input
- 📤 **Withdraw** with ETH amount input
- 📊 **Real-time vault balance** (updates without page refresh)
- ✅ **Success notifications** after transaction mining
- ❌ **Error notifications** for failed transactions
- 📋 **Transaction history** tracking
- 💎 **Premium UI** with glassmorphism, dark theme, and micro-animations

---

## 🎯 E2E Automation Framework (The "Masterpiece")

**Tech Stack:** Playwright + TypeScript + Mock Ethereum Provider

### How It Works

Instead of launching a real MetaMask extension (which is fragile and hard to automate), the framework injects a **Mock Ethereum Provider** into the browser. This mock:

1. **Simulates `window.ethereum`** exactly as MetaMask would
2. **Routes JSON-RPC calls** directly to the local Hardhat node
3. **Handles `eth_requestAccounts`** (wallet connection) automatically
4. **Handles `eth_sendTransaction`** (deposits/withdrawals) automatically
5. **Uses Hardhat EVM snapshots** to isolate test state

This approach provides **zero-touch execution** – no clicking through MetaMask popups.

### Test Suite (7 tests)

```bash
cd e2e && npx playwright test
```

#### 🏆 Golden Path Tests

| Test | Description |
|------|-------------|
| **Complete Deposit Flow** | Connect → Deposit 5 ETH → Verify balance updates to 5.0000 ETH without page refresh |
| **Full Round-Trip** | Connect → Deposit 3 ETH → Withdraw 1 ETH → Verify balance is 2.0000 ETH |

#### 🚫 Negative Tests (Edge Cases)

| Test | Description |
|------|-------------|
| **Zero Deposit** | Depositing 0 ETH shows error notification |
| **Empty Deposit Input** | Deposit button is disabled when input is empty |
| **Over-Withdrawal** | Withdrawing more than deposited shows error |
| **Empty Withdraw Input** | Withdraw button is disabled when input is empty |
| **Zero Balance Withdrawal** | Withdrawing with zero vault balance shows error |

### Running Tests

```bash
# Headless (CI-friendly)
cd e2e && npx playwright test

# Headed (watch the browser)
cd e2e && npx playwright test --headed

# Debug mode
cd e2e && npx playwright test --debug

# View HTML report
cd e2e && npx playwright show-report
```

---

## 📁 Project Structure

```
DeFi-Guardian-Vault-Suite/
│
├── contracts/
│   └── GuardianVault.sol          # Solidity smart contract
│
├── test/
│   └── GuardianVault.test.js      # Contract unit tests (Hardhat + Chai)
│
├── scripts/
│   └── deploy.js                  # Deployment script
│
├── frontend/                      # React DApp
│   ├── src/
│   │   ├── App.jsx                # Main application component
│   │   ├── App.css                # Component styles (glassmorphism)
│   │   ├── index.css              # Design system & CSS tokens
│   │   ├── main.jsx               # React entry point
│   │   └── contracts/
│   │       ├── GuardianVault.json # Contract ABI (auto-generated)
│   │       └── deployment.json    # Deployed address (auto-generated)
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── e2e/                           # E2E Automation Framework
│   ├── tests/
│   │   ├── golden-path.spec.ts    # Happy path tests
│   │   └── negative-cases.spec.ts # Edge case / negative tests
│   ├── helpers/
│   │   ├── fixtures.ts            # Test fixtures with mock provider
│   │   └── wallet.ts              # Wallet configuration & MetaMask helpers
│   ├── playwright.config.ts
│   ├── tsconfig.json
│   └── package.json
│
├── hardhat.config.js              # Hardhat configuration
├── package.json                   # Root package.json
└── README.md                      # This file
```

---

## 🔑 Test Accounts

The Hardhat node provides the following pre-funded accounts (10,000 ETH each):

| Account | Address | Private Key |
|---------|---------|-------------|
| #0 (Used by tests) | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |

⚠️ **WARNING**: Never use these accounts on mainnet. These private keys are publicly known.

---

## 🧪 Complete Test Run Walkthrough

```bash
# Step 1: Install everything
npm run setup

# Step 2: Start local blockchain (keep running in background)
npm run node

# Step 3: Deploy contract (in a new terminal)
npm run deploy

# Step 4: Run contract tests
npm test
# → 19 passing ✓

# Step 5: Run E2E tests
cd e2e && npx playwright test
# → 7 passed ✓
```

**Total: 26 tests, 0 failures** 🎉

---

## 📜 License

MIT
