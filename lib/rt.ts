"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPA_KEY, SUPA_URL } from "./leaderboard";

let client: SupabaseClient | null = null;
export function realtime() {
  if (!client) client = createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return client;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** Room codes never start with S or M: S codes are chess games (/schach), M codes meme rooms (/memes). */
const FIRST = ALPHABET.replace("S", "").replace("M", "");
export function newCode() {
  let s = "";
  const r = crypto.getRandomValues(new Uint32Array(5));
  r.forEach((x, i) => (s += i ? ALPHABET[x % ALPHABET.length] : FIRST[x % FIRST.length]));
  return s;
}
export function newChessCode() {
  let s = "S";
  for (const x of crypto.getRandomValues(new Uint32Array(4))) s += ALPHABET[x % ALPHABET.length];
  return s;
}
export function newMemeCode() {
  let s = "M";
  for (const x of crypto.getRandomValues(new Uint32Array(4))) s += ALPHABET[x % ALPHABET.length];
  return s;
}
export const cleanCode = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 5);
export const validCode = (s: string) => /^[A-HJ-NP-Z2-9]{5}$/.test(s);
export const isChessCode = (s: string) => validCode(s) && s[0] === "S";
export const isMemeCode = (s: string) => validCode(s) && s[0] === "M";

/** One id per browser tab, so a refresh keeps you in the room (and two tabs are two players). */
export function tabId() {
  try {
    let id = sessionStorage.getItem("kt:mp:pid");
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem("kt:mp:pid", id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
