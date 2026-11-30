import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Preferences } from "@capacitor/preferences";

const KEY = "server_url";

export default function Home() {
  const navigate = useNavigate();
  const [url, setUrl] = useState("");

  useEffect(() => {
    Preferences.get({ key: KEY }).then(({ value }) => value && setUrl(value));
  }, []);

  const login = async (e) => {
    e.preventDefault();
    await Preferences.set({ key: KEY, value: url });
    navigate("/workflows");
  };

  return (
    <main>
      <h1>Home</h1>
      <form onSubmit={login}>
        <p>
          <label htmlFor="server">Server address</label>
          <input
            id="server"
            type="url"
            required
            placeholder="http://192.168.1.10:8080"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </p>
        <button type="submit">Login</button>
      </form>
    </main>
  );
}
