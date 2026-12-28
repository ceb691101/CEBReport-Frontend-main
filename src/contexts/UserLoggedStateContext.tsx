import { createContext, useContext, useEffect, useState } from "react";
import { API_AUTH_ENABLED } from "../config/auth";
import { clearActivity } from "../helpers/sessionActivity";
import { EMPTY_USER, useUser } from "./UserContext";
import { store } from "../redux/Store";
import { clearBillingData } from "../redux/slices/BillingSlice";
import { clearSalesData } from "../redux/slices/SalesSlice";

type UserLogged = {
  Errormsg: string;
  Logged: boolean;
};

type UserLoggedContextType = {
  logged: UserLogged;
  setLogged: (user: UserLogged) => void;
  logout: () => void;
};

const loginContext = createContext<UserLoggedContextType | undefined>(
  undefined
);

export const LoggedProvider = ({ children }: { children: React.ReactNode }) => {
  const { setUser } = useUser();
  const [logged, setLogged] = useState<UserLogged>(() => {
    const stored = localStorage.getItem("userLogged");
    return stored ? JSON.parse(stored) : { Errormsg: "", Logged: true };
  });

  useEffect(() => {
    localStorage.setItem("userLogged", JSON.stringify(logged));
  }, [logged]);

  const logout = () => {
    if (API_AUTH_ENABLED) {
      // Ends the server session (removes the HttpOnly cookie). Local logout goes ahead either way.
      void fetch("/misapi/api/auth/logout", { method: "POST" }).catch(() => undefined);
    }
    setLogged({ Errormsg: "", Logged: false });
    localStorage.removeItem("userLogged");
    localStorage.removeItem("userData"); // Add this line
    clearActivity();

    // Forget everything held in memory for the user who just left. Otherwise the next person
    // to log in on this browser briefly sees the previous user's dashboard (the login screen
    // marks the session "logged in" before the new user's details have loaded), and the
    // previous user's customer account / report data would still be in the Redux store.
    setUser({ ...EMPTY_USER });
    store.dispatch(clearBillingData());
    store.dispatch(clearSalesData());
  };

  return (
    <loginContext.Provider value={{ logged, setLogged, logout }}>
      {children}
    </loginContext.Provider>
  );
};

export const useLogged = () => {
  const loggedContext = useContext(loginContext);
  if (!loggedContext) {
    throw new Error("User must be within LoggedProvider");
  }
  return loggedContext;
};
