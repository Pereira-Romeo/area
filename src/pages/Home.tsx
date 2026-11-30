import { useNavigate } from "react-router-dom";

export default function Home() {
  const navigate = useNavigate();

  return (
    <main>
      <h1>Home</h1>
      <button type="button" onClick={() => navigate("/app")}>
        Login
      </button>
    </main>
  );
}
