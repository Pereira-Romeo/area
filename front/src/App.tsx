import { Route, Routes } from "react-router-dom";
import RequireAuth from "./components/RequireAuth";
import AppLayout from "./layouts/AppLayout";
import { isNative } from "./platform";
import Account from "./pages/Account";
import Areas from "./pages/Areas";
import Builder from "./pages/Builder";
import Connections from "./pages/Connections";
import History from "./pages/History";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Menu from "./pages/Menu";
import NotFound from "./pages/NotFound";
import Server from "./pages/Server";
import Services from "./pages/Services";
import Signup from "./pages/Signup";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      {isNative && <Route path="/server" element={<Server />} />}
      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Menu />} />
        <Route path="areas" element={<Areas />} />
        {!isNative && <Route path="areas/new" element={<Builder />} />}
        <Route path="services" element={<Services />} />
        <Route path="history" element={<History />} />
        <Route path="account" element={<Account />} />
      </Route>
      <Route
        element={<RequireAuth> <AppLayout /> </RequireAuth>}
      >
        <Route path="/connections" element={<Connections />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
