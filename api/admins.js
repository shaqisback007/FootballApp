const bcrypt = require("bcryptjs");
const { supabase } = require("./_supabase");
const { requireAdmin } = require("./_auth");
const { withCors } = require("./_cors");

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!requireAdmin(req, res)) return;

  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "Missing fields" });

  const hash = bcrypt.hashSync(password, 10);

  const { error } = await supabase.from("users").insert({
    username,
    password: hash,
    is_admin: true, // Always true for this endpoint
  });

  if (error) return res.status(500).json({ error: error.message });
  return res.json({ message: "New Admin Created" });
}

module.exports = withCors(handler);
