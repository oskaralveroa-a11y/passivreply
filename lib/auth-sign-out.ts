"use server";

import { signOut } from "@/lib/auth";

/** Ends the Auth.js session and sends the browser to the login page. */
export async function signOutToLogin() {
  await signOut({ redirectTo: "/login" });
}
