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

export function AuthPage() {
  const navigate = useNavigate();
  const accessStore = useAccessStore();
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");

  const goChat = async () => {
    const code = accessStore.accessCode?.trim() ?? "";
    if (!code) {
      setError(Locale.Auth.WrongCode);
      return;
    }
    setVerifying(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (res.ok) {
        navigate(Path.Chat);
        return;
      }
      if (res.status === 401) {
        setError(Locale.Auth.WrongCode);
      } else if (res.status === 429) {
        setError(Locale.Auth.VerifyFailed);
      } else {
        setError(Locale.Auth.VerifyFailed);
      }
    } catch {
      setError(Locale.Auth.VerifyFailed);
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (getClientConfig()?.isApp) {
      navigate(Path.Settings);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        {Locale.Auth.Title}
      </div>
      <div className={styles["auth-tips"]}>{Locale.Auth.Tips}</div>

      <PasswordInput
        style={{ marginTop: "3vh", marginBottom: "1vh" }}
        aria={Locale.Settings.ShowPassword}
        aria-label={Locale.Auth.Input}
        value={accessStore.accessCode}
        type="password"
        placeholder={Locale.Auth.Input}
        onChange={(e) => {
          setError("");
          accessStore.update(
            (access) => (access.accessCode = e.currentTarget.value),
          );
        }}
      />

      {error ? (
        <div className={styles["auth-tips"]} style={{ color: "#e5484d" }}>
          {error}
        </div>
      ) : null}

      {!accessStore.hideUserApiKey ? (
        <>
          <div className={styles["auth-tips"]}>{Locale.Auth.SubTips}</div>
          <PasswordInput
            style={{ marginTop: "2vh", marginBottom: "2vh" }}
            aria={Locale.Settings.ShowPassword}
            aria-label={Locale.Settings.Access.OpenAI.ApiKey.Placeholder}
            value={accessStore.openaiApiKey}
            type="text"
            placeholder={Locale.Settings.Access.OpenAI.ApiKey.Placeholder}
            onChange={(e) => {
              accessStore.update(
                (access) => (access.openaiApiKey = e.currentTarget.value),
              );
            }}
          />
          <PasswordInput
            style={{ marginTop: "1vh", marginBottom: "3vh" }}
            aria={Locale.Settings.ShowPassword}
            aria-label={Locale.Settings.Access.Google.ApiKey.Placeholder}
            value={accessStore.googleApiKey}
            type="text"
            placeholder={Locale.Settings.Access.Google.ApiKey.Placeholder}
            onChange={(e) => {
              accessStore.update(
                (access) => (access.googleApiKey = e.currentTarget.value),
              );
            }}
          />
        </>
      ) : null}

      <div className={styles["auth-actions"]}>
        <IconButton
          text={verifying ? Locale.Auth.Verifying : Locale.Auth.Confirm}
          type="primary"
          disabled={verifying}
          onClick={goChat}
        />
      </div>
      <div className={styles["auth-tips"]} style={{ marginTop: "3vh" }}>
        phChat — Personal AI Assistant
      </div>
    </div>
  );
}
