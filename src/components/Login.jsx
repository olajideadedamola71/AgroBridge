import { useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import { supabase } from "../supabaseClient.js";

export default function Login({
  onDone,
  initialEmail = "",
  initialMode = "choice",
  initialRole = "",
}) {
  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState(initialMode === "signin" ? "email" : "details");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState(initialRole);
  const [location, setLocation] = useState("");
  const [farmName, setFarmName] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [msg, setMsg] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  function startSignIn() {
    setMode("signin");
    setStep("email");
    setMsg("");
    setNotice("");
  }

  function startCreateAccount() {
    setMode("create");
    setStep("details");
    setEmailVerified(false);
    setMsg("");
    setNotice("");
  }

  async function sendCode(event) {
    event.preventDefault();
    setBusy(true);
    setMsg("");
    setNotice("");

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true },
      });
      if (error) {
        setMsg(error.message);
        return;
      }
      setStep("code");
      setNotice(`We sent a verification code to ${email.trim()}.`);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Unable to send your code.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(userId) {
    const profileValues = {
      id: userId,
      full_name: fullName.trim(),
      phone: phone.trim(),
      role,
      location: location.trim(),
      farm_name: role === "farmer" ? farmName.trim() : null,
    };

    const { data, error } = await supabase
      .from("profiles")
      .insert(profileValues)
      .select("*")
      .single();
    if (error) {
      setMsg(error.message);
      return;
    }
    onDone(data, { id: userId, email: email.trim() });
  }

  async function verifyCode(event) {
    event.preventDefault();
    setBusy(true);
    setMsg("");
    setNotice("");

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: "email",
      });
      if (error) {
        setMsg(error.message);
        return;
      }
      if (!data.user) {
        setMsg("We couldn't verify the account. Please try again.");
        return;
      }

      setEmailVerified(true);
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profileError) {
        setMsg(profileError.message);
        return;
      }
      if (profile) {
        onDone(profile, data.user);
        return;
      }

      if (mode === "signin") {
        setMode("create");
        setStep("details");
        setNotice("Complete your profile to finish setting up your account.");
        return;
      }

      await saveProfile(data.user.id);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Unable to verify your code.");
    } finally {
      setBusy(false);
    }
  }

  async function submitDetails(event) {
    event.preventDefault();
    if (emailVerified) {
      setBusy(true);
      setMsg("");
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error) {
          setMsg(error.message);
          return;
        }
        if (!user) {
          setMsg("Please sign in again before saving your profile.");
          return;
        }
        await saveProfile(user.id);
      } catch (error) {
        setMsg(error instanceof Error ? error.message : "Unable to save your profile.");
      } finally {
        setBusy(false);
      }
      return;
    }

    await sendCode(event);
  }

  return (
    <div className="login-card">
      {mode === "choice" && (
        <div className="login-choice">
          <span className="profile-eyebrow">WELCOME TO AGROBRIDGE</span>
          <h2>Join the community</h2>
          <button onClick={startCreateAccount} type="button">
            Create account
          </button>
          <button className="login-secondary-button" onClick={startSignIn} type="button">
            Sign in
          </button>
        </div>
      )}

      {mode === "signin" && step === "email" && (
        <form onSubmit={sendCode}>
          <h2>Sign in to AgroBridge</h2>
          <label>
            Email address
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={email}
            />
          </label>
          <button disabled={busy} type="submit">
            {busy ? "Sending code..." : "Send me a code"}
          </button>
        </form>
      )}

      {mode === "create" && step === "details" && role && (
        <form onSubmit={submitDetails}>
          <h2>
            {emailVerified
              ? "Complete your profile"
              : `Create your ${role} account`}
          </h2>
          <label>
            Full name
            <input
              autoComplete="name"
              onChange={(event) => setFullName(event.target.value)}
              required
              value={fullName}
            />
          </label>
          <label>
            Email address
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Phone number
            <input
              autoComplete="tel"
              inputMode="tel"
              onChange={(event) => setPhone(event.target.value)}
              required
              type="tel"
              value={phone}
            />
          </label>
          <label htmlFor="signup-area">
            Area in Lagos
            <select
              autoComplete="address-level2"
              id="signup-area"
              onChange={(event) => setLocation(event.target.value)}
              required
              value={location}
            >
              <option disabled value="">Choose your area</option>
              {lagosAreas.map((area) => (
                <option key={area} value={area}>{area}</option>
              ))}
            </select>
          </label>
          {role === "farmer" && (
            <label>
              Farm name
              <input
                autoComplete="organization"
                onChange={(event) => setFarmName(event.target.value)}
                required
                value={farmName}
              />
            </label>
          )}
          <button disabled={busy} type="submit">
            {busy
              ? emailVerified
                ? "Saving profile..."
                : "Sending code..."
              : emailVerified
                ? "Save profile"
                : "Send verification code"}
          </button>
        </form>
      )}

      {mode === "create" && step === "details" && !role && (
        <div className="login-choice">
          <h2>Choose your account type</h2>
          <button onClick={() => setRole("farmer")} type="button">
            Join as a farmer
          </button>
          <button
            className="login-secondary-button"
            onClick={() => setRole("buyer")}
            type="button"
          >
            Join as a buyer
          </button>
        </div>
      )}

      {step === "code" && (
        <form onSubmit={verifyCode}>
          <h2>Verify your email</h2>
          <p>{notice || `Enter the code sent to ${email}.`}</p>
          <label>
            Verification code
            <input
              autoComplete="one-time-code"
              onChange={(event) => setCode(event.target.value)}
              required
              value={code}
            />
          </label>
          <button disabled={busy} type="submit">
            {busy ? "Verifying..." : "Verify code"}
          </button>
          <button
            className="login-secondary-button"
            disabled={busy}
            onClick={() => {
              setStep(mode === "create" ? "details" : "email");
              setMsg("");
              setNotice("");
            }}
            type="button"
          >
            Back
          </button>
        </form>
      )}

      {notice && step !== "code" && <p className="login-notice" role="status">{notice}</p>}
      {msg && <p className="login-error" role="alert">{msg}</p>}
    </div>
  );
}
