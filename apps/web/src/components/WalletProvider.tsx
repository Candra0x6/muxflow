"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  checkFreighterConnection,
  connectFreighterWallet,
  type FreighterState,
} from "@/lib/freighter-client";

export interface WalletContextValue extends FreighterState {
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  refresh: () => Promise<void>;
  clearError: () => void;
}

const INITIAL_STATE: FreighterState = {
  installed: false,
  connected: false,
  publicKey: null,
  network: null,
  networkPassphrase: null,
  isTestnet: false,
};

const WalletContext = createContext<WalletContextValue>({
  ...INITIAL_STATE,
  connecting: false,
  error: null,
  connect: async () => {},
  disconnect: () => {},
  refresh: async () => {},
  clearError: () => {},
});

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FreighterState>(INITIAL_STATE);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const next = await checkFreighterConnection();
    setState(next);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const next = await connectFreighterWallet();
      setState(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect Freighter wallet");
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setState((prev) => ({
      ...INITIAL_STATE,
      installed: prev.installed,
    }));
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return (
    <WalletContext.Provider
      value={{
        ...state,
        connecting,
        error,
        connect,
        disconnect,
        refresh,
        clearError,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextValue {
  return useContext(WalletContext);
}
