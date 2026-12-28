import { useEffect, useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import { supabase } from "../supabaseClient.js";

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  visible,
  onToggle,
  minLength,
}) {
  return (
    <div className="login-password-field">
      <label htmlFor={id}>{label}</label>
      <div className="login-password-control">
        <input
          autoComplete={autoComplete}
          id={id}
          minLength={minLength}
          onChange={onChange}
          required
          type={visible ? "text" : "password"}
          value={value}
        />
        <button
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="password-visibility-toggle"
          onClick={onToggle}
          type="button"
        >
          <svg
            aria-hidden="true"
            fill="none"
            focusable="false"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
            viewBox="0 0 24 24"
          >
            <path d="M2.25 12s3.5-7 9.75-7 9.75 7 9.75 7-3.5 7-9.75 7S2.25 12 2.25 12Z" />
            <circle cx="12" cy="12" r="2.5" />
            {visible && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function Login({
  onDone,
  initialEmail = "",
  initialMode = "choice",
  initialRole = "",
  onResetComplete,
}) {
  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState(
    initialMode === "signin"
      ? "email"
      : initialMode === "reset"
        ? "reset"
        : "details",
  );
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState(initialRole);
  const [location, setLocation] = useState("");
  const [farmName, setFarmName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSet, setPasswordSet] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [msg, setMsg] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const isResendCountdownActive = resendCountdown > 0;

  useEffect(() => {
    if (step !== "code" || !isResendCountdownActive) return undefined;

    const intervalId = window.setInterval(() => {
      setResendCountdown((seconds) => Math.max(seconds - 1, 0));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [step, isResendCountdownActive]);

  function startSignIn() {
    setMode("signin");
    setStep("email");
    setPassword("");
    setConfirmPassword("");
    setMsg("");
    setNotice("");
  }

  function startPasswordReset() {
    setMode("forgot");
    setPassword("");
    setConfirmPassword("");
    setMsg("");
    setNotice("");
  }

  function startCreateAccount() {
    setMode("create");
    setStep("details");
    setEmailVerified(false);
    setPasswordSet(false);
    setPassword("");
    setConfirmPassword("");
    setMsg("");
    setNotice("");
  }

  function validatePasswordPair() {
    if (password.length < 8) {
      setMsg("Use a password with at least 8 characters.");
      return false;
    }
    if (password !== confirmPassword) {
      setMsg("Your passwords do not match.");
      return false;
    }
    return true;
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
      setResendCountdown(60);
      setNotice(`We sent a verification code to ${email.trim()}.`);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Unable to send your code.");
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    setBusy(true);
    setMsg("");
    setNotice("");

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
      });
      if (error) {
        setMsg(error.message);
        return;
      }
      setResendCountdown(60);
      setNotice(`A new verification code was sent to ${email.trim()}.`);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Unable to resend your code.");
    } finally {
      setBusy(false);
    }
  }

  async function signIn(event) {
    event.preventDefault();
    setBusy(true);
    setMsg("");
    setNotice("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setMsg(error.message);
        return;
      }
      if (!data.user) {
        setMsg("Unable to load your account. Please try again.");
        return;
      }

      setPassword("");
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

      setEmailVerified(true);
      setPasswordSet(true);
      setMode("create");
      setStep("details");
      setNotice("Complete your profile to finish setting up your account.");
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function requestPasswordReset(event) {
    event.preventDefault();
    setBusy(true);
    setMsg("");
    setNotice("");

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: window.location.origin },
      );
      if (error) {
        setMsg(error.message);
        return;
      }
      setNotice(
        "If an account exists for this email, password reset instructions are on the way.",
      );
    } catch (error) {
      setMsg(
        error instanceof Error
          ? error.message
          : "Unable to request a password reset.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    setMsg("");
    setNotice("");
    if (!validatePasswordPair()) return;

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setMsg(error.message);
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setMode("reset-complete");
    } catch (error) {
      setMsg(
        error instanceof Error ? error.message : "Unable to update your password.",
      );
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
      setStep("details");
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

      const { error: passwordError } = await supabase.auth.updateUser({
        password,
      });
      if (passwordError) {
        setMsg(passwordError.message);
        return;
      }

      setPasswordSet(true);
      setPassword("");
      setConfirmPassword("");
      await saveProfile(data.user.id);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Unable to verify your code.");
    } finally {
      setBusy(false);
    }
  }

  async function submitDetails(event) {
    event.preventDefault();
    setMsg("");
    setNotice("");
    if (emailVerified) {
      setBusy(true);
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
        if (!passwordSet) {
          if (!validatePasswordPair()) return;
          const { error: passwordError } = await supabase.auth.updateUser({
            password,
          });
          if (passwordError) {
            setMsg(passwordError.message);
            return;
          }
          setPasswordSet(true);
          setPassword("");
          setConfirmPassword("");
        }
        await saveProfile(user.id);
      } catch (error) {
        setMsg(error instanceof Error ? error.message : "Unable to save your profile.");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!validatePasswordPair()) return;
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
        <form onSubmit={signIn}>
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
          <PasswordField
            autoComplete="current-password"
            id="signin-password"
            label="Password"
            onChange={(event) => setPassword(event.target.value)}
            onToggle={() => setShowPassword((visible) => !visible)}
            value={password}
            visible={showPassword}
          />
          <button
            className="forgot-password-link"
            onClick={startPasswordReset}
            type="button"
          >
            Forgot password?
          </button>
          <button disabled={busy} type="submit">
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
      )}

      {mode === "forgot" && (
        <form onSubmit={requestPasswordReset}>
          <h2>Reset your password</h2>
          <p>Enter your email and we’ll send a secure reset link.</p>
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
            {busy ? "Sending reset link..." : "Send reset link"}
          </button>
          <button
            className="login-secondary-button"
            onClick={startSignIn}
            type="button"
          >
            Back to sign in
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
          {(!emailVerified || !passwordSet) && (
            <>
              <PasswordField
                autoComplete="new-password"
                id="signup-password"
                label="Password"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                onToggle={() => setShowPassword((visible) => !visible)}
                value={password}
                visible={showPassword}
              />
              <PasswordField
                autoComplete="new-password"
                id="signup-confirm-password"
                label="Confirm password"
                minLength={8}
                onChange={(event) => setConfirmPassword(event.target.value)}
                onToggle={() =>
                  setShowConfirmPassword((visible) => !visible)
                }
                value={confirmPassword}
                visible={showConfirmPassword}
              />
            </>
          )}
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
                ? passwordSet
                  ? "Saving profile..."
                  : "Setting password..."
                : "Sending code..."
              : emailVerified
                ? passwordSet
                  ? "Save profile"
                  : "Set password and save profile"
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

      {mode === "reset" && (
        <form onSubmit={resetPassword}>
          <h2>Choose a new password</h2>
          <PasswordField
            autoComplete="new-password"
            id="reset-password"
            label="New password"
            minLength={8}
            onChange={(event) => setPassword(event.target.value)}
            onToggle={() => setShowPassword((visible) => !visible)}
            value={password}
            visible={showPassword}
          />
          <PasswordField
            autoComplete="new-password"
            id="reset-confirm-password"
            label="Confirm password"
            minLength={8}
            onChange={(event) => setConfirmPassword(event.target.value)}
            onToggle={() => setShowConfirmPassword((visible) => !visible)}
            value={confirmPassword}
            visible={showConfirmPassword}
          />
          <button disabled={busy} type="submit">
            {busy ? "Updating password..." : "Update password"}
          </button>
        </form>
      )}

      {mode === "reset-complete" && (
        <div className="login-choice">
          <h2>Password updated</h2>
          <p>Your new password is ready to use.</p>
          <button onClick={() => onResetComplete?.()} type="button">
            Continue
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
            disabled={busy || resendCountdown > 0}
            onClick={resendCode}
            type="button"
          >
            {resendCountdown > 0
              ? `Resend code in ${resendCountdown}s`
              : "Resend code"}
          </button>
          <button
            className="login-text-link"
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
