const hre = require("hardhat");

async function main() {
  const BugBountyRegistry = await hre.ethers.getContractFactory("BugBountyRegistry");
  const registry = await BugBountyRegistry.deploy();

  await registry.waitForDeployment();

  console.log("Deployed to:", await registry.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});