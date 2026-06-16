# Polygon-Based Blockchain Voting System

A decentralized voting application built for Final Year Projects (FYP) that leverages the Polygon blockchain to ensure secure, transparent, and tamper-proof elections.

![Blockchain](https://img.shields.io/badge/Blockchain-Polygon-purple)
![Network](https://img.shields.io/badge/Network-Amoy%20Testnet-orange)
![Solidity](https://img.shields.io/badge/Solidity-0.8.20-blue)
![React](https://img.shields.io/badge/React-18-cyan)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Smart Contract Deployment](#smart-contract-deployment)
- [Running the Application](#running-the-application)
- [Usage Guide](#usage-guide)
- [API Endpoints](#api-endpoints)
- [Smart Contract Functions](#smart-contract-functions)
- [Troubleshooting](#troubleshooting)

## Overview

This voting system allows administrators to create elections, add candidates, and register voters. Voters can cast their votes using MetaMask, with each vote permanently recorded on the Polygon Amoy testnet blockchain. The system ensures one vote per voter per election, provides cryptographic receipts, and displays real-time results.

### Key Benefits
- **Immutable Records**: All votes are permanently recorded on the blockchain
- **One Vote Policy**: Smart contract prevents double voting
- **Transparency**: Anyone can verify votes on Polygonscan
- **Secure Authentication**: JWT-based auth with bcrypt password hashing
- **Email Credentials**: Automatic email delivery of voter login credentials

## Features

### Admin Features
- Create and manage elections with customizable start/end dates
- Add candidates with party affiliations
- Bulk voter registration via email
- Start/end elections with blockchain transaction
- View real-time voting statistics
- Dashboard with comprehensive analytics

### Voter Features
- Secure login with forced password change on first login
- View available elections
- Cast votes via MetaMask wallet
- Receive blockchain transaction receipts
- View voting history with Polygonscan verification links

### Security Features
- JWT authentication with HTTP-only cookies
- Password hashing with bcrypt (10 salt rounds)
- Smart contract access control (onlyOwner)
- Row-level security on database tables
- Comprehensive audit logging

## Technology Stack

| Component | Technology |
|-----------|------------|
| Frontend | React 18 + TypeScript, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | Supabase (PostgreSQL) |
| Blockchain | Polygon Amoy Testnet (Chain ID: 80002) |
| Smart Contract | Solidity ^0.8.20, OpenZeppelin |
| Development | Hardhat, ethers.js v6 |
| Authentication | JWT, bcrypt |
| Email | Nodemailer |
| Wallet | MetaMask |

## Prerequisites

Before setting up the project, ensure you have:

1. **Node.js** v18+ installed
2. **MetaMask** browser extension installed
3. **Test MATIC** on Polygon Amoy testnet (get from faucet below)
4. **Gmail** account (for email service with App Password)

### Getting Test MATIC

1. Go to [Polygon Faucet](https://faucet.polygon.technology/)
2. Select "Amoy Testnet"
3. Enter your wallet address
4. Click "Submit" - you'll receive test MATIC within minutes

## Installation

### 1. Install Dependencies

```bash
# Install all npm packages
npm install

# Navigate to project directory
cd /path/to/project
```

### 2. Environment Setup

Copy the example environment file and configure it:

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Supabase Configuration (Database)
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=1d

# Admin Seed Credentials (create on first run)
ADMIN_EMAIL=admin@voting.com
ADMIN_PASSWORD=Admin123!
ADMIN_NAME=System Admin

# Email Configuration (Gmail)
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_gmail_app_password

# Polygon Amoy Testnet
POLYGON_RPC_URL=https://rpc-amoy.polygon.technology/
PRIVATE_KEY=your_wallet_private_key_for_deployment
CONTRACT_ADDRESS=will_be_set_after_deloyment

# Frontend URL
FRONTEND_URL=http://localhost:5173
```

### 3. Gmail App Password Setup

To enable email sending:

1. Go to [Google Account Security](https://myaccount.google.com/security)
2. Enable 2-Step Verification
3. Search for "App Passwords" and generate one
4. Use this app password in `EMAIL_PASS`

## Smart Contract Deployment

### 1. Compile the Contract

```bash
npm run compile
```

### 2. Run Tests

```bash
npm run test:contract
```

### 3. Deploy to Amoy Testnet

Ensure you have:
- Your wallet private key in `.env` (without `0x` prefix)
- Test MATIC in the wallet for gas fees

```bash
npm run deploy:amoy
```

After successful deployment, copy the contract address from the output and add it to your `.env` file:

```env
CONTRACT_ADDRESS=0x...your_deployed_contract_address
```

### 4. Verify Contract (Optional)

```bash
npx hardhat verify --network amoy <CONTRACT_ADDRESS> <OWNER_ADDRESS>
```

## Running the Application

### Development Mode

Open two terminals:

**Terminal 1 - Backend Server:**
```bash
npm run server
# or for hot reload:
npm run dev:server
```

**Terminal 2 - Frontend:**
```bash
npm run dev
```

### Production Build

```bash
# Build frontend
npm run build

# Serve production build
npm run preview
```

The application will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

## Usage Guide

### Setting Up as Admin

1. Navigate to http://localhost:5173
2. Click "Admin Portal"
3. Click "Register here" to create your admin account
4. Log in with your credentials

### Creating an Election

1. From the admin dashboard, click "Create New Election"
2. Fill in election details (title, description)
3. Optionally set start/end dates
4. Add candidates with name and party
5. Click "Create Election"

### Registering Voters

1. Go to "Manage Voters" from the dashboard
2. Add voters individually or in bulk
3. Voters will receive login credentials via email

### Starting an Election

1. Navigate to your election
2. Click "Start Election"
3. The election becomes active and voting begins

### Voter Workflow

1. Voter receives credentials via email
2. Goes to Voter Portal and logs in
3. Must change password on first login
4. Connects MetaMask wallet
5. Switches to Polygon Amoy network
6. Selects an active election
7. Chooses a candidate and confirms
8. Signs MetaMask transaction
9. Receives blockchain receipt

### Viewing Results

1. After election ends, go to "Results" tab
2. View vote counts and percentages
3. Verify results on Polygonscan

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/admin/register | Register admin |
| POST | /api/auth/admin/login | Admin login |
| POST | /api/auth/admin/logout | Admin logout |
| GET | /api/auth/admin/me | Get current admin |
| POST | /api/auth/voter/login | Voter login |
| POST | /api/auth/voter/change-password | Change password |
| POST | /api/auth/voter/link-wallet | Link wallet address |

### Elections
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/elections | List elections (admin) |
| GET | /api/elections/:id | Get election details |
| POST | /api/elections | Create election |
| PUT | /api/elections/:id/start | Start election |
| PUT | /api/elections/:id/end | End election |
| POST | /api/elections/:id/candidates | Add candidate |
| GET | /api/elections/:id/results | Get results |
| GET | /api/elections/voter/active | Active elections (voter) |

### Voting
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/votes | Record vote |
| GET | /api/votes/receipts | Get vote receipts |
| GET | /api/votes/verify/:txHash | Verify transaction |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/admin/voters | List voters |
| POST | /api/admin/voters | Create voter |
| POST | /api/admin/voters/bulk | Bulk create voters |
| PUT | /api/admin/voters/:id | Update voter |
| DELETE | /api/admin/voters/:id | Delete voter |
| GET | /api/admin/stats | Dashboard stats |

## Smart Contract Functions

### Admin Functions (onlyOwner)
- `createElection(title, description, startTime, endTime)` - Create new election
- `addCandidate(electionId, name, party)` - Add candidate
- `addCandidatesBatch(electionId, names[], parties[])` - Add multiple candidates
- `startElection(electionId)` - Start election
- `endElection(electionId)` - End election

### Public Functions
- `castVote(electionId, candidateId)` - Cast vote
- `getResults(electionId)` - Get election results
- `hasUserVoted(electionId, voterAddress)` - Check if voted
- `getVoterChoice(electionId, voterAddress)` - Get voter's choice

## Troubleshooting

### "MetaMask not installed"
- Install MetaMask extension from metamask.io

### "Incorrect Network"
- Open MetaMask and switch to Polygon Amoy testnet
- Or use the "Switch Network" button in the app

### "Insufficient funds"
- Get test MATIC from faucet: https://faucet.polygon.technology/

### "Transaction failed"
- Ensure you have enough MATIC for gas
- Check that election is active
- Verify you haven't already voted

### "Email not sent"
- Check Gmail app password is correct
- Verify EMAIL_USER and EMAIL_PASS in .env

### Database connection errors
- Verify Supabase credentials are correct
- Check that migrations ran successfully

## Project Structure

```
├── contracts/              # Solidity smart contracts
│   └── Voting.sol
├── scripts/                # Deployment scripts
│   └── deploy.js
├── test/                   # Contract tests
│   └── Voting.test.js
├── server/                 # Backend Express application
│   ├── config/
│   ├── middleware/
│   ├── routes/
│   └── services/
├── src/                    # Frontend React application
│   ├── components/
│   ├── context/
│   ├── pages/
│   │   ├── admin/
│   │   └── voter/
│   └── services/
├── hardhat.config.js
├── package.json
└── README.md
```

## Security Considerations

1. **Never commit `.env` files** to version control
2. **Change default JWT secret** in production
3. **Use strong passwords** for admin accounts
4. **Keep private keys secure** - never share them
5. **Enable rate limiting** in production environments

## License

MIT License - See LICENSE file for details

## Acknowledgments

- Polygon for the Amoy testnet
- OpenZeppelin for secure smart contract libraries
- Supabase for the database infrastructure

---

**Final Year Project - Blockchain-Based Voting System**

Built with modern web technologies and secured by the Polygon blockchain.
