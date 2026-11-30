import { Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Builder from "./pages/Builder";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/app" element={<Builder />} />
    </Routes>
  );
}
