const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("🛡️  Deploying GuardianVault...\n");

    const GuardianVault = await hre.ethers.getContractFactory("GuardianVault");
    const vault = await GuardianVault.deploy();
    await vault.waitForDeployment();

    const address = await vault.getAddress();
    console.log(`✅ GuardianVault deployed to: ${address}`);
    console.log(`   Network: ${hre.network.name}`);
    console.log(`   Chain ID: ${hre.network.config.chainId}\n`);

    // Save the deployed address and ABI for the frontend
    const deploymentInfo = {
        address: address,
        network: hre.network.name,
        chainId: hre.network.config.chainId,
        deployedAt: new Date().toISOString(),
    };

    // Write deployment info
    const deployDir = path.join(__dirname, "..", "frontend", "src", "contracts");
    if (!fs.existsSync(deployDir)) {
        fs.mkdirSync(deployDir, { recursive: true });
    }

    fs.writeFileSync(
        path.join(deployDir, "deployment.json"),
        JSON.stringify(deploymentInfo, null, 2)
    );

    // Copy ABI
    const artifactPath = path.join(
        __dirname,
        "..",
        "artifacts",
        "contracts",
        "GuardianVault.sol",
        "GuardianVault.json"
    );

    if (fs.existsSync(artifactPath)) {
        const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
        fs.writeFileSync(
            path.join(deployDir, "GuardianVault.json"),
            JSON.stringify({ abi: artifact.abi }, null, 2)
        );
        console.log("📋 ABI copied to frontend/src/contracts/");
    }

    console.log("📝 Deployment info saved to frontend/src/contracts/deployment.json");
    console.log("\n🚀 Ready! Start the frontend with: cd frontend && npm run dev\n");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
