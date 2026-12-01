"use client";
import { useEffect } from "react";

/** 表示時に、指定した要素（現在の QUEST）へ滑らかに移動する */
export function ScrollTo({ id }: { id: string }) {
  useEffect(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector(".a0-still");
    const t = setTimeout(() => el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }), 350);
    return () => clearTimeout(t);
  }, [id]);
  return null;
}
