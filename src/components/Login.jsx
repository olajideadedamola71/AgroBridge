import { useState } from "react";
import { supabase } from "../supabaseClient";

export default function Login({ onDone }) {
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("buyer");
  const [location, setLocation] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendCode(e) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    if (error) setMsg(error.message);
    else setStep("code");
  }

  async function checkCode(e) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: code.trim(),
      type: "email",
    });
    if (error) { setBusy(false); setMsg(error.message); return; }
    const { data: profile } = await supabase
      .from("profiles").select("*").eq("id", data.user.id).maybeSingle();
    setBusy(false);
    if (profile) onDone(profile);
    else setStep("profile");
  }

  async function saveProfile(e) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("profiles")
      .insert({ id: user.id, full_name: fullName, phone, role, location })
      .select().single();
    setBusy(false);
    if (error) setMsg(error.message);
    else onDone(data);
  }

  const box = { maxWidth: 380, margin: "24px auto", padding: 16, display: "grid", gap: 10 };

  return (
    <div style={box}>
      {step === "email" && (
        <form onSubmit={sendCode} style={{ display: "grid", gap: 10 }}>
          <h2>Sign in to AgroBridge</h2>
          <input type="email" required placeholder="Your email"
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <button disabled={busy}>{busy ? "Sending..." : "Send me a code"}</button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={checkCode} style={{ display: "grid", gap: 10 }}>
          <h2>Enter your code</h2>
          <p>We sent a code to {email}</p>
          <input required inputMode="numeric" placeholder="Code"
            value={code} onChange={(e) => setCode(e.target.value)} />
          <button disabled={busy}>{busy ? "Checking..." : "Verify"}</button>
          <button type="button" onClick={() => setStep("email")}>Use another email</button>
        </form>
      )}

      {step === "profile" && (
        <form onSubmit={saveProfile} style={{ display: "grid", gap: 10 }}>
          <h2>Finish your profile</h2>
          <input required placeholder="Full name"
            value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <input placeholder="Phone number (e.g. +234...)"
            value={phone} onChange={(e) => setPhone(e.target.value)} />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="buyer">I am a buyer</option>
            <option value="farmer">I am a farmer</option>
          </select>
          <input placeholder="Location (e.g. Ikorodu, Lagos)"
            value={location} onChange={(e) => setLocation(e.target.value)} />
          <button disabled={busy}>{busy ? "Saving..." : "Save and continue"}</button>
        </form>
      )}

      {msg && <p style={{ color: "crimson" }}>{msg}</p>}
    </div>
  );
}