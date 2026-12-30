import { useEffect, useRef, useState } from "react";
import "./InstallApp.css";

function isAppInstalled() {
  const displayModes = ["standalone", "fullscreen", "minimal-ui"];
  const displayModeInstalled =
    typeof window.matchMedia === "function" &&
    displayModes.some((mode) =>
      window.matchMedia(`(display-mode: ${mode})`).matches,
    );

  return displayModeInstalled || window.navigator.standalone === true;
}

function isAppleMobileDevice() {
  const { platform, userAgent, maxTouchPoints } = window.navigator;
  return (
    /iPad|iPhone|iPod/.test(userAgent) ||
    (platform === "MacIntel" && maxTouchPoints > 1)
  );
}

function InstallApp() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => isAppInstalled());
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideType, setGuideType] = useState("browser");
  const [installError, setInstallError] = useState("");
  const closeButtonRef = useRef(null);

  useEffect(() => {
    function handleBeforeInstallPrompt(event) {
      event.preventDefault();
      setDeferredPrompt(event);
    }

    function handleAppInstalled() {
      setInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
    }

    function checkInstalledDisplayMode() {
      setInstalled(isAppInstalled());
    }

    const standaloneQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(display-mode: standalone)")
        : null;
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    standaloneQuery?.addEventListener?.("change", checkInstalledDisplayMode);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      standaloneQuery?.removeEventListener?.(
        "change",
        checkInstalledDisplayMode,
      );
    };
  }, []);

  useEffect(() => {
    if (!guideOpen) return undefined;

    closeButtonRef.current?.focus();
    function handleEscape(event) {
      if (event.key === "Escape") setGuideOpen(false);
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [guideOpen]);

  function openGuide(type, errorMessage = "") {
    setGuideType(type);
    setInstallError(errorMessage);
    setGuideOpen(true);
  }

  async function handleInstallClick() {
    if (isAppleMobileDevice()) {
      openGuide("ios");
      return;
    }

    if (!deferredPrompt) {
      openGuide("browser");
      return;
    }

    const installPrompt = deferredPrompt;
    setDeferredPrompt(null);
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "dismissed") openGuide("browser");
    } catch (error) {
      openGuide(
        "browser",
        error instanceof Error
          ? error.message
          : "The installation prompt could not be opened.",
      );
    }
  }

  if (installed) return null;

  return (
    <>
      <button
        aria-haspopup="dialog"
        className="install-app-nav-button"
        onClick={handleInstallClick}
        type="button"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
          <path
            d="M10 2.5v9m0 0 3.25-3.25M10 11.5 6.75 8.25M4 13v3.5h12V13"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
        Install App
      </button>

      {guideOpen && (
        <div
          className="install-app-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setGuideOpen(false);
          }}
        >
          <section
            aria-labelledby="install-app-title"
            aria-modal="true"
            className="install-app-dialog"
            role="dialog"
          >
            <button
              aria-label="Close installation guide"
              className="install-app-close"
              onClick={() => setGuideOpen(false)}
              ref={closeButtonRef}
              type="button"
            >
              ×
            </button>
            <span aria-hidden="true" className="install-app-mark">
              <svg viewBox="0 0 20 20" fill="none">
                <path
                  d="M10 2.5v9m0 0 3.25-3.25M10 11.5 6.75 8.25M4 13v3.5h12V13"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.6"
                />
              </svg>
            </span>
            <span className="install-app-eyebrow">AGROBRIDGE APP</span>
            <h2 id="install-app-title">
              {guideType === "ios"
                ? "Add AgroBridge to your Home Screen"
                : "Install AgroBridge"}
            </h2>

            {guideType === "ios" ? (
              <ol className="install-app-steps">
                <li>Open this page in Safari on your iPhone or iPad.</li>
                <li>
                  Tap Safari’s Share button
                  <svg
                    aria-label="Share"
                    className="install-share-icon"
                    role="img"
                    viewBox="0 0 20 20"
                    fill="none"
                  >
                    <path
                      d="M10 12V2.5m0 0L6.5 6M10 2.5 13.5 6M4 9.5v7h12v-7"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                    />
                  </svg>
                  in the browser toolbar.
                </li>
                <li>
                  Scroll down, tap <strong>Add to Home Screen</strong>, then tap{" "}
                  <strong>Add</strong>.
                </li>
              </ol>
            ) : (
              <p className="install-app-instructions">
                Open your browser menu and choose <strong>Install AgroBridge</strong>{" "}
                or <strong>Add to Home screen</strong>. If a native install
                prompt is available, this option opens it directly.
              </p>
            )}

            {installError && (
              <p className="install-app-error" role="alert">
                {installError}
              </p>
            )}
            <button
              className="install-app-done"
              onClick={() => setGuideOpen(false)}
              type="button"
            >
              Got it
            </button>
          </section>
        </div>
      )}
    </>
  );
}

export default InstallApp;
