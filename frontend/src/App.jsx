import { useState, useEffect, useCallback, useRef } from 'react';
import { ethers } from 'ethers';
import './App.css';

// ─── Contract Configuration ────────────────────────────────
// ABI is loaded from the compiled artifact; deployment address from deploy script
import contractArtifact from './contracts/GuardianVault.json';
import deploymentInfo from './contracts/deployment.json';

const CONTRACT_ADDRESS = deploymentInfo.address;
const CONTRACT_ABI = contractArtifact.abi;

// ─── Notification Component ────────────────────────────────
function Notification({ notification, onClose }) {
  const [exiting, setExiting] = useState(false);

  // Error notifications stay longer so automated tests can catch them
  const displayDuration = notification.type === 'error' ? 15000 :
    notification.type === 'success' ? 10000 : 5000;

  useEffect(() => {
    const timer = setTimeout(() => {
      setExiting(true);
      setTimeout(() => onClose(notification.id), 300);
    }, displayDuration);
    return () => clearTimeout(timer);
  }, [notification.id, onClose, displayDuration]);

  const icons = {
    success: '✅',
    error: '❌',
    info: 'ℹ️',
  };

  return (
    <div className={`notification ${notification.type} ${exiting ? 'exiting' : ''}`} data-testid={`notification-${notification.type}`}>
      <span className="notification-icon">{icons[notification.type]}</span>
      <div className="notification-content">
        <div className="notification-title">{notification.title}</div>
        <div className="notification-message">{notification.message}</div>
      </div>
      <button
        className="notification-close"
        onClick={() => {
          setExiting(true);
          setTimeout(() => onClose(notification.id), 300);
        }}
      >
        ✕
      </button>
    </div>
  );
}

// ─── Main App ──────────────────────────────────────────────
function App() {
  // State
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [balance, setBalance] = useState('0');
  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [isDepositing, setIsDepositing] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [walletBalance, setWalletBalance] = useState('0');
  const [totalDeposits, setTotalDeposits] = useState('0');

  const notifId = useRef(0);

  // ─── Notification Helpers ────────────────────────────────
  const addNotification = useCallback((type, title, message) => {
    const id = ++notifId.current;
    setNotifications((prev) => [...prev, { id, type, title, message }]);
    return id;
  }, []);

  const removeNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // ─── Balance Refresh ────────────────────────────────────
  const refreshBalance = useCallback(async (contractInstance, userAddress, providerInstance) => {
    try {
      if (!contractInstance || !userAddress) return;
      const bal = await contractInstance.getBalance(userAddress);
      setBalance(ethers.formatEther(bal));

      const total = await contractInstance.totalDeposits();
      setTotalDeposits(ethers.formatEther(total));

      if (providerInstance) {
        const walBal = await providerInstance.getBalance(userAddress);
        setWalletBalance(parseFloat(ethers.formatEther(walBal)).toFixed(4));
      }
    } catch (err) {
      console.error('Error refreshing balance:', err);
    }
  }, []);

  // ─── Connect Wallet ─────────────────────────────────────
  const connectWallet = useCallback(async () => {
    try {
      if (!window.ethereum) {
        addNotification('error', 'MetaMask Required', 'Please install MetaMask to use this DApp.');
        return;
      }

      addNotification('info', 'Connecting...', 'Please confirm in MetaMask.');

      const browserProvider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await browserProvider.send('eth_requestAccounts', []);
      const userSigner = await browserProvider.getSigner();
      const vaultContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, userSigner);

      setProvider(browserProvider);
      setSigner(userSigner);
      setContract(vaultContract);
      setAccount(accounts[0]);

      await refreshBalance(vaultContract, accounts[0], browserProvider);

      addNotification('success', 'Wallet Connected', `Connected to ${accounts[0].slice(0, 6)}...${accounts[0].slice(-4)}`);
    } catch (err) {
      console.error('Connection error:', err);
      addNotification('error', 'Connection Failed', err.message || 'Could not connect wallet.');
    }
  }, [addNotification, refreshBalance]);

  // ─── Listen for Account Changes ─────────────────────────
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        setAccount(null);
        setContract(null);
        setBalance('0');
        addNotification('info', 'Disconnected', 'Wallet disconnected.');
      } else if (accounts[0] !== account) {
        setAccount(accounts[0]);
        addNotification('info', 'Account Changed', `Switched to ${accounts[0].slice(0, 6)}...${accounts[0].slice(-4)}`);
      }
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    return () => window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
  }, [account, addNotification]);

  // ─── Deposit ETH ────────────────────────────────────────
  const handleDeposit = async () => {
    if (!contract || !depositAmount) return;

    const amount = parseFloat(depositAmount);
    if (isNaN(amount) || amount <= 0) {
      addNotification('error', 'Invalid Amount', 'Please enter a valid amount greater than 0.');
      return;
    }

    setIsDepositing(true);
    try {
      addNotification('info', 'Transaction Pending', `Depositing ${depositAmount} ETH...`);

      const tx = await contract.deposit({
        value: ethers.parseEther(depositAmount),
      });

      addNotification('info', 'Mining...', 'Waiting for transaction to be mined on the blockchain...');
      const receipt = await tx.wait();

      // Add to transaction history
      setTransactions((prev) => [
        {
          type: 'deposit',
          amount: depositAmount,
          hash: receipt.hash,
          time: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);

      // Refresh balance without page refresh
      await refreshBalance(contract, account, provider);
      setDepositAmount('');

      addNotification(
        'success',
        'Deposit Successful! 🎉',
        `${depositAmount} ETH deposited. TX: ${receipt.hash.slice(0, 10)}...`
      );
    } catch (err) {
      console.error('Deposit error:', err);
      let errorMessage = 'Transaction failed.';
      if (err.reason) errorMessage = err.reason;
      else if (err.message?.includes('ZeroDepositNotAllowed')) errorMessage = 'Cannot deposit 0 ETH.';
      else if (err.message?.includes('user rejected')) errorMessage = 'Transaction rejected by user.';
      else if (err.message) errorMessage = err.message.slice(0, 100);

      addNotification('error', 'Deposit Failed', errorMessage);
    } finally {
      setIsDepositing(false);
    }
  };

  // ─── Withdraw ETH ───────────────────────────────────────
  const handleWithdraw = async () => {
    if (!contract || !withdrawAmount) return;

    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      addNotification('error', 'Invalid Amount', 'Please enter a valid amount greater than 0.');
      return;
    }

    setIsWithdrawing(true);
    try {
      addNotification('info', 'Transaction Pending', `Withdrawing ${withdrawAmount} ETH...`);

      const tx = await contract.withdraw(ethers.parseEther(withdrawAmount));

      addNotification('info', 'Mining...', 'Waiting for transaction to be mined...');
      const receipt = await tx.wait();

      setTransactions((prev) => [
        {
          type: 'withdraw',
          amount: withdrawAmount,
          hash: receipt.hash,
          time: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);

      await refreshBalance(contract, account, provider);
      setWithdrawAmount('');

      addNotification(
        'success',
        'Withdrawal Successful! 💰',
        `${withdrawAmount} ETH withdrawn. TX: ${receipt.hash.slice(0, 10)}...`
      );
    } catch (err) {
      console.error('Withdraw error:', err);
      let errorMessage = 'Transaction failed.';
      if (err.reason) errorMessage = err.reason;
      else if (err.message?.includes('InsufficientBalance')) errorMessage = 'Insufficient vault balance.';
      else if (err.message?.includes('ZeroWithdrawalNotAllowed')) errorMessage = 'Cannot withdraw 0 ETH.';
      else if (err.message?.includes('user rejected')) errorMessage = 'Transaction rejected by user.';
      else if (err.message) errorMessage = err.message.slice(0, 100);

      addNotification('error', 'Withdrawal Failed', errorMessage);
    } finally {
      setIsWithdrawing(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────
  const formatAddress = (addr) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : '';

  return (
    <div className="app">
      {/* ── Notifications ── */}
      <div className="notifications" id="notifications-container">
        {notifications.map((n) => (
          <Notification key={n.id} notification={n} onClose={removeNotification} />
        ))}
      </div>

      {/* ── Navbar ── */}
      <nav className="navbar">
        <div className="navbar-brand">
          <div className="navbar-logo">🛡️</div>
          <div>
            <div className="navbar-title">Guardian Vault</div>
            <div className="navbar-subtitle">Decentralized Secure Storage</div>
          </div>
        </div>

        <div className="navbar-status">
          <div className={`network-badge ${account ? '' : 'disconnected'}`}>
            <span className="network-dot"></span>
            {account ? 'Localhost:8545' : 'Not Connected'}
          </div>

          <button
            id="connect-wallet-btn"
            className={`btn-connect ${account ? 'connected' : ''}`}
            onClick={connectWallet}
          >
            {account ? (
              <>
                <span>🟢</span>
                <span className="account-address" id="account-address">
                  {formatAddress(account)}
                </span>
              </>
            ) : (
              <>
                <span>🦊</span>
                Connect Wallet
              </>
            )}
          </button>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="hero">
        <div className="hero-shield">🛡️</div>
        <h1>Guardian Vault</h1>
        <p>
          Deposit and withdraw ETH securely. Your funds are protected by battle-tested
          smart contract logic with over-withdrawal prevention.
        </p>
      </section>

      {/* ── Main Content ── */}
      <main className="main-content">
        {account ? (
          <>
            {/* Balance Card */}
            <div className="card balance-card" id="balance-card">
              <div className="balance-label">Your Vault Balance</div>
              <div className="balance-value" id="vault-balance">
                {parseFloat(balance).toFixed(4)}
                <span className="eth-symbol">ETH</span>
              </div>
              <div className="balance-usd">
                Wallet: {walletBalance} ETH
              </div>
              <div className="stats-row">
                <div className="stat-item">
                  <div className="stat-value">{transactions.filter(t => t.type === 'deposit').length}</div>
                  <div className="stat-label">Deposits</div>
                </div>
                <div className="stat-item">
                  <div className="stat-value">{transactions.filter(t => t.type === 'withdraw').length}</div>
                  <div className="stat-label">Withdrawals</div>
                </div>
                <div className="stat-item">
                  <div className="stat-value">{parseFloat(totalDeposits).toFixed(2)}</div>
                  <div className="stat-label">Total TVL (ETH)</div>
                </div>
              </div>
            </div>

            {/* Deposit Card */}
            <div className="card">
              <div className="card-header">
                <div className="card-icon">📥</div>
                <span className="card-title">Deposit ETH</span>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="deposit-amount">Amount</label>
                <div className="input-wrapper">
                  <input
                    id="deposit-amount"
                    type="number"
                    className="form-input"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    disabled={isDepositing}
                  />
                  <span className="input-suffix">ETH</span>
                </div>
              </div>
              <button
                id="deposit-btn"
                className="btn-action btn-deposit"
                onClick={handleDeposit}
                disabled={isDepositing || !depositAmount}
              >
                {isDepositing ? (
                  <>
                    <span className="btn-spinner"></span>
                    Processing...
                  </>
                ) : (
                  <>📥 Deposit</>
                )}
              </button>
            </div>

            {/* Withdraw Card */}
            <div className="card">
              <div className="card-header">
                <div className="card-icon">📤</div>
                <span className="card-title">Withdraw ETH</span>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="withdraw-amount">Amount</label>
                <div className="input-wrapper">
                  <input
                    id="withdraw-amount"
                    type="number"
                    className="form-input"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    disabled={isWithdrawing}
                  />
                  <span className="input-suffix">ETH</span>
                </div>
              </div>
              <button
                id="withdraw-btn"
                className="btn-action btn-withdraw"
                onClick={handleWithdraw}
                disabled={isWithdrawing || !withdrawAmount}
              >
                {isWithdrawing ? (
                  <>
                    <span className="btn-spinner"></span>
                    Processing...
                  </>
                ) : (
                  <>📤 Withdraw</>
                )}
              </button>
            </div>

            {/* Transaction History */}
            <div className="card" style={{ gridColumn: '1 / -1' }}>
              <div className="card-header">
                <div className="card-icon">📋</div>
                <span className="card-title">Transaction History</span>
              </div>
              {transactions.length > 0 ? (
                <ul className="tx-list" id="tx-history">
                  {transactions.map((tx, i) => (
                    <li key={i} className="tx-item">
                      <div className={`tx-type ${tx.type}`}>
                        {tx.type === 'deposit' ? '📥' : '📤'}
                        {tx.type === 'deposit' ? 'Deposit' : 'Withdrawal'}
                      </div>
                      <span className="tx-amount">
                        {tx.type === 'deposit' ? '+' : '-'}{tx.amount} ETH
                      </span>
                      <span className="tx-time">{tx.time}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">📭</div>
                  <p>No transactions yet. Deposit some ETH to get started!</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="not-connected">
            <div className="not-connected-icon">🔒</div>
            <h2>Connect Your Wallet</h2>
            <p>Connect your MetaMask wallet to start depositing and withdrawing ETH from the Guardian Vault.</p>
            <button
              className="btn-connect"
              onClick={connectWallet}
              id="hero-connect-btn"
            >
              🦊 Connect MetaMask
            </button>
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="footer">
        <p>🛡️ Guardian Vault Suite · Secured by Solidity · Built with ❤️</p>
      </footer>
    </div>
  );
}

export default App;
