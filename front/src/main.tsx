import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import App from "./App";
import Toaster from "./components/Toaster";
import { AuthProvider } from "./auth";
import "./i18n";
import { isNative } from "./platform";
import "./styles/index.css";

document.documentElement.dataset.platform = isNative ? "native" : "web";
const Router = isNative ? HashRouter : BrowserRouter;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router>
      <AuthProvider>
        <App />
        <Toaster />
      </AuthProvider>
    </Router>
  </StrictMode>
);
