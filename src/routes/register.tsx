import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";
import { registerRequest } from "@/lib/api";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/register")({
  head: () => pageHead("Register", "GreyMarket register page."),
  component: Register,
});

function Register() {
  const { login } = useStore(); const navigate = useNavigate();
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [error, setError] = useState(""); const [pending, setPending] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError("");
    if (password !== confirm) { setError("Passwords do not match"); return; }
    setPending(true); try { login(await registerRequest(username, password)); navigate({ to: "/account" }); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to register"); } finally { setPending(false); }
  };
  return <Panel title="Register" className="mx-auto max-w-md"><form className="space-y-2" onSubmit={submit}>
    <p className="text-[12px] text-muted-foreground">Do not reuse a password from another service.</p>{error && <div className="border border-destructive p-1 text-destructive">{error}</div>}
    <label className="block"><span className="lbl">Username</span><input className="inp w-full" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" minLength={3} required /></label>
    <label className="block"><span className="lbl">Password</span><input className="inp w-full" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={4} required /></label>
    <label className="block"><span className="lbl">Confirm password</span><input className="inp w-full" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required /></label>
    <button className="btn btn-primary" disabled={pending}>{pending ? "Creating account..." : "Create account"}</button> <Link to="/login">Login</Link>
  </form></Panel>;
}
