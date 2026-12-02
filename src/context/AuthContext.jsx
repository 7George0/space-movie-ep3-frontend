/* eslint-disable react-refresh/only-export-components -- AuthProvider y useAuth se mantienen juntos para conservar la integración existente. */
import { createContext, useCallback, useContext, useEffect, useState } from "react";

const AuthContext = createContext(null);

const TOKEN_KEY = "spaceMovieToken";
const USER_KEY = "spaceMovieUsuario";

// Renovar cuando falte menos de 1 hora para vencer.
const UMBRAL_RENOVACION_MS = 60 * 60 * 1000;
// Frecuencia de revisión del token.
const INTERVALO_REVISION_MS = 60 * 1000;

function leerPayload(token) {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

function tokenVigente(token) {
  const payload = leerPayload(token);
  return Boolean(payload?.exp) && payload.exp * 1000 > Date.now();
}

function msParaVencer(token) {
  const payload = leerPayload(token);
  return payload?.exp ? payload.exp * 1000 - Date.now() : 0;
}

function limpiarSesionGuardada() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function AuthProvider({ children }) {
  // Si el token guardado ya venció, se descarta al cargar la página.
  const [token, setToken] = useState(() => {
    const guardado = localStorage.getItem(TOKEN_KEY);
    if (guardado && tokenVigente(guardado)) return guardado;
    limpiarSesionGuardada();
    return null;
  });

  const [usuario, setUsuario] = useState(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return null;
    try {
      const guardado = localStorage.getItem(USER_KEY);
      return guardado ? JSON.parse(guardado) : null;
    } catch {
      return null;
    }
  });

  const login = async (correo, password) => {
    const response = await fetch(
      `${import.meta.env.VITE_API_URL}/api/v1/auth/login`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo, password }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Correo o contraseña incorrectos.");
    }

    localStorage.setItem(TOKEN_KEY, data.token);

    const nuevoUsuario = { correo: data.correo, rol: data.rol };
    localStorage.setItem(USER_KEY, JSON.stringify(nuevoUsuario));

    setToken(data.token);
    setUsuario(nuevoUsuario);

    return nuevoUsuario;
  };

  const logout = useCallback(() => {
    limpiarSesionGuardada();
    setToken(null);
    setUsuario(null);
  }, []);

  // Pide un token nuevo al backend usando el token actual.
  const renovar = useCallback(async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/v1/auth/refresh`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!response.ok) {
        logout();
        return;
      }

      const data = await response.json();
      localStorage.setItem(TOKEN_KEY, data.token);
      setToken(data.token);
    } catch {
      // Error de red: se mantiene la sesión y se reintenta en la próxima revisión.
    }
  }, [token, logout]);

  // Revisa periódicamente: cierra sesión si venció y renueva si está por vencer.
  useEffect(() => {
    if (!token) return undefined;

    const revisar = () => {
      if (!tokenVigente(token)) {
        logout();
      } else if (msParaVencer(token) < UMBRAL_RENOVACION_MS) {
        renovar();
      }
    };

    const id = setInterval(revisar, INTERVALO_REVISION_MS);
    return () => clearInterval(id);
  }, [token, logout, renovar]);

  return (
    <AuthContext.Provider
      value={{
        token,
        usuario,
        autenticado: Boolean(token && usuario),
        login,
        logout,
        renovar,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth debe utilizarse dentro de AuthProvider");
  }

  return context;
}
