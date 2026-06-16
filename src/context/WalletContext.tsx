import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import { BrowserProvider, JsonRpcProvider, Contract, formatEther } from "ethers";
import VotingContractABI from "../contracts/VotingContract.json";

// Polygon Amoy testnet configuration
const POLYGON_AMOY = {
  chainId: "0x13882", // 80002 in hex
  chainName: "Polygon Amoy Testnet",
  nativeCurrency: {
    name: "MATIC",
    symbol: "MATIC",
    decimals: 18,
  },
  rpcUrls: ["https://rpc-amoy.polygon.technology/"],
  blockExplorerUrls: ["https://amoy.polygonscan.com/"],
};

interface WalletContextType {
  account: string | null;
  balance: string | null;
  chainId: number | null;
  isConnecting: boolean;
  isConnected: boolean;
  isCorrectNetwork: boolean;
  error: string | null;
  connectWallet: () => Promise<string | null>;
  disconnectWallet: () => void;
  switchNetwork: () => Promise<void>;
  getContract: (withSigner?: boolean) => Contract | null;
  refreshBalance: () => Promise<void>;
  contractAddress: string | null;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on?: (event: string, callback: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, callback: (...args: unknown[]) => void) => void;
      isMetaMask?: boolean;
    };
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contractAddress] = useState<string | null>(
    import.meta.env.VITE_CONTRACT_ADDRESS || null
  );

  const isConnected = account !== null;
  const isCorrectNetwork = chainId === 80002; // Amoy testnet

  // Get contract instance
  const getContract = useCallback(
    (withSigner = false) => {
      if (!contractAddress) return null;

      try {
        const provider = new JsonRpcProvider("https://rpc-amoy.polygon.technology/");

        if (withSigner && window.ethereum && account) {
          const browserProvider = new BrowserProvider(window.ethereum);
          const signer = browserProvider.getSigner();
          return new Contract(contractAddress, VotingContractABI.abi, signer);
        }

        return new Contract(contractAddress, VotingContractABI.abi, provider);
      } catch (err) {
        console.error("Failed to get contract:", err);
        return null;
      }
    },
    [contractAddress, account]
  );

  // Refresh balance
  const refreshBalance = useCallback(async () => {
    if (!account) return;

    try {
      const provider = new JsonRpcProvider("https://rpc-amoy.polygon.technology/");
      const bal = await provider.getBalance(account);
      setBalance(formatEther(bal));
    } catch (err) {
      console.error("Failed to get balance:", err);
    }
  }, [account]);

  // Connect wallet
  const connectWallet = useCallback(async (): Promise<string | null> => {
    if (!window.ethereum) {
      setError("MetaMask is not installed. Please install it from https://metamask.io");
      return null;
    }

    setIsConnecting(true);
    setError(null);

    try {
      // Request account access
      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];

      if (accounts.length === 0) {
        setError("No accounts found. Please unlock MetaMask.");
        return null;
      }

      const connectedAccount = accounts[0];
      setAccount(connectedAccount);

      // Get chain ID
      const chainIdHex = (await window.ethereum.request({
        method: "eth_chainId",
      })) as string;
      const currentChainId = parseInt(chainIdHex, 16);
      setChainId(currentChainId);

      // Check network
      if (currentChainId !== 80002) {
        await switchNetwork();
      }

      // Get balance
      const provider = new JsonRpcProvider("https://rpc-amoy.polygon.technology/");
      const bal = await provider.getBalance(connectedAccount);
      setBalance(formatEther(bal));

      return connectedAccount;
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to connect wallet";
      setError(errorMessage);
      return null;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // Disconnect wallet
  const disconnectWallet = useCallback(() => {
    setAccount(null);
    setBalance(null);
    setChainId(null);
    setError(null);
  }, []);

  // Switch to Polygon Amoy
  const switchNetwork = useCallback(async () => {
    if (!window.ethereum) return;

    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: POLYGON_AMOY.chainId }],
      });
    } catch (switchError: unknown) {
      const error = switchError as { code?: number };
      // Chain not added to wallet
      if (error.code === 4902) {
        try {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [POLYGON_AMOY],
          });
        } catch (addError) {
          console.error("Failed to add network:", addError);
          setError("Failed to add Polygon Amoy network");
        }
      } else {
        console.error("Failed to switch network:", switchError);
        setError("Failed to switch network. Please switch manually in MetaMask.");
      }
    }
  }, []);

  // Listen for account changes
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts: unknown) => {
      const accs = accounts as string[];
      if (accs.length === 0) {
        disconnectWallet();
      } else if (accs[0] !== account) {
        setAccount(accs[0]);
        refreshBalance();
      }
    };

    const handleChainChanged = (chainIdHex: unknown) => {
      const hex = chainIdHex as string;
      setChainId(parseInt(hex, 16));
      window.location.reload();
    };

    window.ethereum.on?.("accountsChanged", handleAccountsChanged);
    window.ethereum.on?.("chainChanged", handleChainChanged);

    return () => {
      window.ethereum?.removeListener?.("accountsChanged", handleAccountsChanged);
      window.ethereum?.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [account, disconnectWallet, refreshBalance]);

  // Check if already connected
  useEffect(() => {
    const checkConnection = async () => {
      if (!window.ethereum) return;

      try {
        const accounts = (await window.ethereum.request({
          method: "eth_accounts",
        })) as string[];

        if (accounts.length > 0) {
          setAccount(accounts[0]);
          const chainIdHex = (await window.ethereum.request({
            method: "eth_chainId",
          })) as string;
          setChainId(parseInt(chainIdHex, 16));
          refreshBalance();
        }
      } catch (err) {
        console.error("Failed to check wallet connection:", err);
      }
    };

    checkConnection();
  }, [refreshBalance]);

  return (
    <WalletContext.Provider
      value={{
        account,
        balance,
        chainId,
        isConnecting,
        isConnected,
        isCorrectNetwork,
        error,
        connectWallet,
        disconnectWallet,
        switchNetwork,
        getContract,
        refreshBalance,
        contractAddress,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet must be used within WalletProvider");
  }
  return context;
}
