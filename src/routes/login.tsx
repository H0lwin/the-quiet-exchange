import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";
import { loginRequest } from "@/lib/api";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/login")({
  head: () => pageHead("Login", "GreyMarket login page."),
  component: Login,
});

function Login() {
  const { login } = useStore(); const navigate = useNavigate();
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [pending, setPending] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setPending(true);
    try {
      const session = await loginRequest(username, password);
      login(session);
      navigate({ to: session.user.role === "admin" ? "/admin" : session.user.role === "vendor" ? "/dashboard" : "/account" });
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to login"); }
    finally { setPending(false); }
  };
  return <Panel title="Login" className="mx-auto max-w-md"><form className="space-y-2" onSubmit={submit}>
    {error && <div className="border border-destructive p-1 text-destructive">{error}</div>}
    <label className="block"><span className="lbl">Username</span><input className="inp w-full" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required /></label>
    <label className="block"><span className="lbl">Password</span><input className="inp w-full" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
    <button className="btn btn-primary" disabled={pending}>{pending ? "Logging in..." : "Login"}</button> <Link to="/register">Register</Link>
  </form></Panel>;
}
