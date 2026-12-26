import styles from "./auth.module.scss";
import { IconButton } from "./button";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Path } from "../constant";
import { useAccessStore } from "../store";
import Locale from "../locales";
import BotIcon from "../icons/nextchat-bot.svg";
import { getClientConfig } from "../config/client";
import { PasswordInput } from "./ui-lib";
import LeftIcon from "@/app/icons/left.svg";
import { pullChats } from "../lib/chat-sync";

const inputStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 340,
  padding: "10px 12px",
  borderRadius: 8,
  border: "var(--border-in-light)",
  background: "var(--white)",
  color: "var(--black)",
  fontSize: 14,
  outline: "none",
  boxSizing: "border-box",
};

export function AuthPage() {
  const navigate = useNavigate();
  const accessStore = useAccessStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    accessStore.fetch();
    accessStore.checkAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (accessStore.authChecked && accessStore.user) {
      navigate(Path.Chat, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessStore.authChecked, accessStore.user]);

  useEffect(() => {
    if (getClientConfig()?.isApp) {
      navigate(Path.Settings);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (loading) return;
    setError("");

    if (!email.trim() || !password) {
      setError(Locale.Auth.InvalidCredentials);
      return;
    }
    if (mode === "register" && !inviteCode.trim()) {
      setError(Locale.Auth.SignUpFailed);
      return;
    }

    setLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email: email.trim(), password }
          : {
              email: email.trim(),
              password,
              name: name.trim() || undefined,
              inviteCode: inviteCode.trim(),
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      let data: { user?: any; msg?: string } | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (res.ok && data?.user) {
        accessStore.setUser(data.user);
        await pullChats(true);
        navigate(Path.Chat);
        return;
      }

      if (res.status === 401) {
        setError(Locale.Auth.InvalidCredentials);
      } else if (res.status === 429) {
        setError(data?.msg || Locale.Auth.LoginFailed);
      } else {
        setError(
          data?.msg ||
            (mode === "login"
              ? Locale.Auth.LoginFailed
              : Locale.Auth.SignUpFailed),
        );
      }
    } catch {
      setError(
        mode === "login" ? Locale.Auth.LoginFailed : Locale.Auth.SignUpFailed,
      );
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setError("");
    setMode(mode === "login" ? "register" : "login");
  };

  return (
    <div className={styles["auth-page"]}>
      <div className={styles["auth-header"]}>
        <IconButton
          icon={<LeftIcon />}
          text={Locale.Auth.Return}
          onClick={() => navigate(Path.Home)}
        ></IconButton>
      </div>
      <div className={"no-dark " + styles["auth-logo"]}>
        <BotIcon />
      </div>

      <div className={styles["auth-title"]}>phChat</div>
      <div className={styles["auth-title"]} style={{ fontSize: "18px" }}>
        {mode === "login" ? Locale.Auth.LoginTitle : Locale.Auth.SignUpTitle}
      </div>
      <div className={styles["auth-tips"]}>
        {mode === "login" ? Locale.Auth.LoginTips : Locale.Auth.SignUpTips}
      </div>

      <form
        onSubmit={submit}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          marginTop: "2.5vh",
          width: "100%",
          maxWidth: 340,
        }}
      >
        {mode === "register" && (
          <input
            style={inputStyle}
            type="text"
            autoComplete="name"
            placeholder={Locale.Auth.NamePlaceholder}
            aria-label={Locale.Auth.Name}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
        )}
        <input
          style={inputStyle}
          type="email"
          autoComplete="email"
          placeholder={Locale.Auth.EmailPlaceholder}
          aria-label={Locale.Auth.Email}
          value={email}
          onChange={(e) => {
            setError("");
            setEmail(e.currentTarget.value);
          }}
          required
        />
        <PasswordInput
          style={{ width: "100%", maxWidth: 340, boxSizing: "border-box" }}
          aria={Locale.Settings.ShowPassword}
          aria-label={Locale.Auth.Password}
          placeholder={Locale.Auth.PasswordPlaceholder}
          autoComplete={
            mode === "login" ? "current-password" : "new-password"
          }
          value={password}
          onChange={(e) => {
            setError("");
            setPassword(e.currentTarget.value);
          }}
          required
        />
        {mode === "register" && (
          <input
            style={inputStyle}
            type="text"
            autoComplete="off"
            placeholder={Locale.Auth.InviteCodePlaceholder}
            aria-label={Locale.Auth.InviteCode}
            value={inviteCode}
            onChange={(e) => {
              setError("");
              setInviteCode(e.currentTarget.value);
            }}
            required
          />
        )}

        {error ? (
          <div
            className={styles["auth-tips"]}
            style={{ color: "#e5484d", textAlign: "center" }}
          >
            {error}
          </div>
        ) : null}

        <IconButton
          text={
            loading
              ? mode === "login"
                ? Locale.Auth.LoggingIn
                : Locale.Auth.SigningUp
              : mode === "login"
              ? Locale.Auth.LoginButton
              : Locale.Auth.SignUpButton
          }
          type="primary"
          disabled={loading}
        />
      </form>

      {accessStore.authChecked ? (
        accessStore.signupEnabled ? (
          <button
            type="button"
            className="clickable"
            onClick={switchMode}
            style={{
              marginTop: "2vh",
              background: "none",
              border: "none",
              color: "var(--primary)",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            {mode === "login"
              ? Locale.Auth.SwitchToSignUp
              : Locale.Auth.SwitchToLogin}
          </button>
        ) : (
          <div className={styles["auth-tips"]} style={{ marginTop: "2vh" }}>
            {Locale.Auth.SignupDisabledNote}
          </div>
        )
      ) : null}

      <div className={styles["auth-tips"]} style={{ marginTop: "3vh" }}>
        phChat — Personal AI Assistant
      </div>
    </div>
  );
}
