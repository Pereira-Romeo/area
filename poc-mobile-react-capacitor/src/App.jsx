import { useEffect } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { App as NativeApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import Home from "./pages/Home";
import Workflows from "./pages/Workflows";

function useAndroidBackButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listener = NativeApp.addListener("backButton", () => {
      if (document.querySelector('[role="dialog"]')) {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      } else if (pathname !== "/") {
        navigate(-1);
      } else {
        NativeApp.exitApp();
      }
    });
    return () => {
      listener.then((l) => l.remove());
    };
  }, [navigate, pathname]);
}

export default function App() {
  useAndroidBackButton();

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/workflows" element={<Workflows />} />
    </Routes>
  );
}
