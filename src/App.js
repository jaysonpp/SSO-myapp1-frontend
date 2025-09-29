import React, {
  useState,
  useEffect,
  useMemo,
  createContext,
  useContext,
} from "react";
import Keycloak from "keycloak-js";
import { jwtDecode } from "jwt-decode";
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Stack,
  CircularProgress,
} from "@mui/material";

// Context to share auth state
const AuthContext = createContext(null);

const KeycloakProvider = ({ children }) => {
  // ✅ Ensure Keycloak instance is created only once
  const keycloak = useMemo(
    () =>
      new Keycloak({
        url: "http://localhost:8080/",
        realm: "myrealm",
        clientId: "myapp1",
      }),
    []
  );

  const [authenticated, setAuthenticated] = useState(null);
  const [token, setToken] = useState(null);
  const [decodedToken, setDecodedToken] = useState(null);

  useEffect(() => {
    console.log("🔄 Initializing Keycloak...");

    keycloak
      .init({ onLoad: "login-required", checkLoginIframe: false })
      .then((auth) => {
        console.log("✅ Init result:", auth);
        if (auth) {
          setAuthenticated(true);
          setToken(keycloak.token);
          setDecodedToken(jwtDecode(keycloak.token));

          // Auto-refresh token
          const refreshInterval = setInterval(() => {
            keycloak.updateToken(70).then((refreshed) => {
              if (refreshed) {
                setToken(keycloak.token);
                setDecodedToken(jwtDecode(keycloak.token));
              }
            });
          }, 6000);

          return () => clearInterval(refreshInterval); // cleanup
        } else {
          setAuthenticated(false);
        }
      })
      .catch((err) => {
        console.error("❌ Keycloak init error:", err);
        setAuthenticated(false);
      });
  }, [keycloak]);

  // Extract roles safely
  const realmRoles = decodedToken?.realm_access?.roles || [];
  const clientRoles = decodedToken?.resource_access?.["myapp1"]?.roles || [];

  // Helper function
  const hasRole = (role) =>
    realmRoles.includes(role) || clientRoles.includes(role);

  return (
    <AuthContext.Provider
      value={{
        authenticated,
        token,
        decodedToken,
        realmRoles,
        clientRoles,
        hasRole,
        keycloak,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Dashboard consuming context
const Dashboard = () => {
  const { authenticated, token, realmRoles, clientRoles, hasRole, keycloak } =
    useContext(AuthContext);

  if (authenticated === null)
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="100vh">
        <CircularProgress />
      </Box>
    );

  if (!authenticated)
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="100vh">
        <Typography color="error" variant="h6">
          Not authenticated ❌
        </Typography>
      </Box>
    );

  const userName = jwtDecode(token)?.name || "User";


    const callApi = async (endpoint) => {
    try {
      const response = await fetch(endpoint, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      console.log("✅ API Response:", data);
      alert(`Response from ${endpoint}: ${JSON.stringify(data)}`);
    } catch (err) {
      console.error("❌ API call failed:", err);
      alert(`Error calling ${endpoint}: ${err.message}`);
    }
  };

  return (
    <Box minHeight="100vh" bgcolor="#f4f6f8" p={4}>
      <Box maxWidth="800px" mx="auto" display="flex" flexDirection="column" gap={3}>
        
        {/* Welcome Card */}
        <Paper elevation={3} sx={{ p: 3 }}>
          <Typography variant="h5" fontWeight="bold" gutterBottom>
            Welcome, {userName}! 🎉
          </Typography>
          <Typography variant="body2" color="text.secondary">
            You are logged in to <b>MY APP1</b> ✅
          </Typography>
          <Paper
            variant="outlined"
            sx={{ mt: 2, p: 2, bgcolor: "#fafafa", wordBreak: "break-all" }}
          >
            <Typography variant="caption" color="text.secondary" display="block">
              JWT Token (preview):
            </Typography>
            <Typography variant="caption" color="text.primary">
              {token?.substring(0, 80)}...
            </Typography>
          </Paper>
        </Paper>

        {/* Roles Card */}
        <Paper elevation={3} sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Your Roles
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            {realmRoles.map((r) => (
              <Chip key={r} label={r} color="primary" variant="outlined" />
            ))}
            {clientRoles.map((r) => (
              <Chip key={r} label={r} color="success" variant="outlined" />
            ))}
            {realmRoles.length === 0 && clientRoles.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                No roles assigned
              </Typography>
            )}
          </Stack>
        </Paper>

        {/* Action Buttons */}
        <Stack direction="row" gap={2}>
          {hasRole("admin") && (
            <Button variant="contained" color="primary">
              Admin Panel
            </Button>
          )}
          {hasRole("user") && (
            <Button variant="contained" color="success">
              User Dashboard
            </Button>
          )}

                    {/* 🔹 New Buttons */}
          <Button
            variant="contained"
            color="secondary"
            onClick={() => callApi("http://localhost:4000/myapp1/dataManager")}
          >
            Data (Manager)
          </Button>

          <Button
            variant="contained"
            color="secondary"
            onClick={() => callApi("http://localhost:4000/myapp1/dataEditor")} 
          >
            Data (Editor)
          </Button>


          <Button
            variant="contained"
            color="secondary"
            onClick={() => callApi("http://localhost:4000/apitoapi")} 
          >
            API - API Demo
          </Button>

          <Button
            variant="contained"
            color="error"
            onClick={() => keycloak.logout()}
          >
            Logout
          </Button>
        </Stack>
      </Box>
    </Box>
  );
};

export default function App() {
  return (
    <KeycloakProvider>
      <Dashboard />
    </KeycloakProvider>
  );
}
