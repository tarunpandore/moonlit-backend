import { getAdminClient, getAnonClient } from "../config/supabase.js";

export async function register(req, res) {
  const { email, password, username, phoneNumber } = req.body || {};
  if (!email || !password || String(password).length < 6) {
    return res
      .status(400)
      .json({ error: "Valid email and password (min 6 chars) are required" });
  }

  const { data, error } = await getAnonClient().auth.signUp({ email, password });
  if (error) return res.status(400).json({ error: error.message });

  if (data.user) {
    await getAdminClient().from("profiles").upsert({
      id: data.user.id,
      username: username || email.split("@")[0],
      phone_number: phoneNumber || null,
      role: "customer",
    });
  }

  return res.status(201).json({ user: data.user, session: data.session });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: "email and password are required" });
  }

  const { data, error } = await getAnonClient().auth.signInWithPassword({
    email,
    password,
  });
  if (error) return res.status(401).json({ error: error.message });
  return res.json({ user: data.user, session: data.session });
}

export async function refresh(req, res) {
  const { refreshToken } = req.body || {};
  if (!refreshToken) {
    return res.status(400).json({ error: "refreshToken is required" });
  }

  const { data, error } = await getAnonClient().auth.refreshSession({
    refresh_token: refreshToken,
  });
  if (error) return res.status(401).json({ error: error.message });
  return res.json({ user: data.user, session: data.session });
}

export async function logout(req, res) {
  const { error } = await req.supabase.auth.signOut();
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ status: "logged_out" });
}

export async function forgotPassword(req, res) {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: "email is required" });

  const { error } = await getAnonClient().auth.resetPasswordForEmail(email);
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ status: "reset_email_sent" });
}

export async function resetPassword(req, res) {
  const { newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: "newPassword (min 6 chars) is required" });
  }

  const { error } = await req.supabase.auth.updateUser({ password: newPassword });
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ status: "password_updated" });
}
