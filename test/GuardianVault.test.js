const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("GuardianVault", function () {
    let vault;
    let owner;
    let user1;
    let user2;

    beforeEach(async function () {
        [owner, user1, user2] = await ethers.getSigners();
        const GuardianVault = await ethers.getContractFactory("GuardianVault");
        vault = await GuardianVault.deploy();
        await vault.waitForDeployment();
    });

    // ─── Deployment ──────────────────────────────────────────────────
    describe("Deployment", function () {
        it("Should deploy with zero total deposits", async function () {
            expect(await vault.totalDeposits()).to.equal(0);
        });

        it("Should have zero balance for any address initially", async function () {
            expect(await vault.getBalance(user1.address)).to.equal(0);
        });
    });

    // ─── Deposit ─────────────────────────────────────────────────────
    describe("Deposit", function () {
        it("Should accept ETH deposits", async function () {
            const depositAmount = ethers.parseEther("5");
            await vault.connect(user1).deposit({ value: depositAmount });
            expect(await vault.getBalance(user1.address)).to.equal(depositAmount);
        });

        it("Should emit Deposited event", async function () {
            const depositAmount = ethers.parseEther("1");
            await expect(vault.connect(user1).deposit({ value: depositAmount }))
                .to.emit(vault, "Deposited")
                .withArgs(user1.address, depositAmount);
        });

        it("Should update totalDeposits", async function () {
            const amount1 = ethers.parseEther("3");
            const amount2 = ethers.parseEther("7");
            await vault.connect(user1).deposit({ value: amount1 });
            await vault.connect(user2).deposit({ value: amount2 });
            expect(await vault.totalDeposits()).to.equal(amount1 + amount2);
        });

        it("Should allow multiple deposits from same user", async function () {
            const amount1 = ethers.parseEther("2");
            const amount2 = ethers.parseEther("3");
            await vault.connect(user1).deposit({ value: amount1 });
            await vault.connect(user1).deposit({ value: amount2 });
            expect(await vault.getBalance(user1.address)).to.equal(amount1 + amount2);
        });

        it("Should revert on zero deposit", async function () {
            await expect(
                vault.connect(user1).deposit({ value: 0 })
            ).to.be.revertedWithCustomError(vault, "ZeroDepositNotAllowed");
        });
    });

    // ─── Withdraw ────────────────────────────────────────────────────
    describe("Withdraw", function () {
        const depositAmount = ethers.parseEther("10");

        beforeEach(async function () {
            await vault.connect(user1).deposit({ value: depositAmount });
        });

        it("Should allow partial withdrawal", async function () {
            const withdrawAmount = ethers.parseEther("3");
            await vault.connect(user1).withdraw(withdrawAmount);
            expect(await vault.getBalance(user1.address)).to.equal(
                depositAmount - withdrawAmount
            );
        });

        it("Should allow full withdrawal", async function () {
            await vault.connect(user1).withdraw(depositAmount);
            expect(await vault.getBalance(user1.address)).to.equal(0);
        });

        it("Should emit Withdrawn event", async function () {
            const withdrawAmount = ethers.parseEther("5");
            await expect(vault.connect(user1).withdraw(withdrawAmount))
                .to.emit(vault, "Withdrawn")
                .withArgs(user1.address, withdrawAmount);
        });

        it("Should update totalDeposits on withdrawal", async function () {
            const withdrawAmount = ethers.parseEther("4");
            await vault.connect(user1).withdraw(withdrawAmount);
            expect(await vault.totalDeposits()).to.equal(
                depositAmount - withdrawAmount
            );
        });

        it("Should transfer ETH to the user on withdrawal", async function () {
            const withdrawAmount = ethers.parseEther("5");
            const balanceBefore = await ethers.provider.getBalance(user1.address);
            const tx = await vault.connect(user1).withdraw(withdrawAmount);
            const receipt = await tx.wait();
            const gasCost = receipt.gasUsed * receipt.gasPrice;
            const balanceAfter = await ethers.provider.getBalance(user1.address);
            expect(balanceAfter).to.equal(
                balanceBefore + withdrawAmount - gasCost
            );
        });

        // ─── OVER-WITHDRAWAL PREVENTION (Critical Security Test) ─────
        it("Should REVERT on over-withdrawal (Security: InsufficientBalance)", async function () {
            const overAmount = ethers.parseEther("15"); // More than deposited
            await expect(
                vault.connect(user1).withdraw(overAmount)
            ).to.be.revertedWithCustomError(vault, "InsufficientBalance")
                .withArgs(overAmount, depositAmount);
        });

        it("Should REVERT when user with zero balance tries to withdraw", async function () {
            await expect(
                vault.connect(user2).withdraw(ethers.parseEther("1"))
            ).to.be.revertedWithCustomError(vault, "InsufficientBalance");
        });

        it("Should revert on zero withdrawal", async function () {
            await expect(
                vault.connect(user1).withdraw(0)
            ).to.be.revertedWithCustomError(vault, "ZeroWithdrawalNotAllowed");
        });
    });

    // ─── getBalance / getMyBalance ───────────────────────────────────
    describe("Balance Queries", function () {
        it("getBalance returns correct balance for a user", async function () {
            const amount = ethers.parseEther("7");
            await vault.connect(user1).deposit({ value: amount });
            expect(await vault.getBalance(user1.address)).to.equal(amount);
        });

        it("getMyBalance returns the caller's own balance", async function () {
            const amount = ethers.parseEther("4");
            await vault.connect(user1).deposit({ value: amount });
            expect(await vault.connect(user1).getMyBalance()).to.equal(amount);
        });

        it("Balances are isolated between users", async function () {
            await vault.connect(user1).deposit({ value: ethers.parseEther("5") });
            await vault.connect(user2).deposit({ value: ethers.parseEther("3") });
            expect(await vault.getBalance(user1.address)).to.equal(ethers.parseEther("5"));
            expect(await vault.getBalance(user2.address)).to.equal(ethers.parseEther("3"));
        });
    });

    // ─── Receive Function ───────────────────────────────────────────
    describe("Receive Function", function () {
        it("Should accept direct ETH transfers as deposits", async function () {
            const amount = ethers.parseEther("2");
            await user1.sendTransaction({
                to: await vault.getAddress(),
                value: amount,
            });
            expect(await vault.getBalance(user1.address)).to.equal(amount);
        });
    });
});
