/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { AuthContext } from "./AuthContext";
import { SERVER_ORIGIN } from "../config/api";

export const SocketContext = createContext({ socket: null, isConnected: false });

export const SocketProvider = ({ children }) => {
  const { user, token } = useContext(AuthContext);
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  const userId = user?._id;
  const hasAuth = Boolean(userId && token);

  useEffect(() => {
    if (!hasAuth) return;

    const newSocket = io(SERVER_ORIGIN, {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    const handleConnect = () => {
      setIsConnected(true);
      newSocket.emit("join-personal-room", userId);
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    newSocket.on("connect", handleConnect);
    newSocket.on("disconnect", handleDisconnect);
    newSocket.on("connect_error", handleDisconnect);

    const timer = setTimeout(() => setSocket(newSocket), 0);

    return () => {
      clearTimeout(timer);
      newSocket.off("connect", handleConnect);
      newSocket.off("disconnect", handleDisconnect);
      newSocket.off("connect_error", handleDisconnect);
      newSocket.disconnect();
    };
  }, [hasAuth, userId, token]);

  return (
    <SocketContext.Provider
      value={{
        socket: hasAuth ? socket : null,
        isConnected: hasAuth ? isConnected : false,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
