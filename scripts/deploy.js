// We require the Hardhat Runtime Environment explicitly here. This is optional
// but useful for running the script in a standalone fashion through:
// `node scripts/deploy.js`

import { ethers } from "hardhat";

async function main() {
  console.log("===============================================");
  console.log("  Deploying VotingContract to Polygon Network  ");
  console.log("===============================================\n");

  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());
  console.log("");

  // Deploy VotingContract
  console.log("Deploying VotingContract...");
  const VotingContract = await ethers.getContractFactory("VotingContract");
  const votingContract = await VotingContract.deploy(deployer.address);
  await votingContract.waitForDeployment();

  const contractAddress = await votingContract.getAddress();

  console.log("\n===============================================");
  console.log("  DEPLOYMENT SUCCESSFUL!");
  console.log("===============================================");
  console.log("VotingContract deployed to:", contractAddress);
  console.log("Owner address:", deployer.address);
  console.log("\nAdd this to your .env file:");
  console.log("CONTRACT_ADDRESS=" + contractAddress);
  console.log("\nVerify contract on Polygonscan:");
  console.log(`npx hardhat verify --network amoy ${contractAddress} ${deployer.address}`);
  console.log("===============================================\n");

  // Test basic functionality
  console.log("Testing basic contract functionality...\n");

  // Get contract interface
  const totalElections = await votingContract.getTotalElections();
  console.log("Total elections:", totalElections.toString());

  console.log("\nContract is ready for use!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
