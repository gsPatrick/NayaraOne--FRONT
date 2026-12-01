"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BrandSplash from "@/components/organisms/AuthFlow/BrandSplash";
import { logoutRequest } from "@/lib/api/auth";
import { clearSession } from "@/lib/auth/session";

export default function LogoutButton({ as: Component = "button", className, children, onClick, ...rest }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const handleClick = (event) => {
    event.preventDefault();
    onClick?.();
    if (leaving) return;
    setLeaving(true);
    logoutRequest()
      .catch(() => {})
      .finally(() => {
        clearSession();
        window.setTimeout(() => router.push("/entrar?saiu=1"), 1300);
      });
  };

  return (
    <>
      <Component type={Component === "button" ? "button" : undefined} className={className} onClick={handleClick} {...rest}>
        {children}
      </Component>
      {leaving ? <BrandSplash label="Saindo" /> : null}
    </>
  );
}
