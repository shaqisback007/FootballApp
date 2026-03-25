const bcrypt = require("bcryptjs");
const { supabase: defaultClient } = require("./_supabase");
const { withCors } = require("./_cors");
const { createAuthToken } = require("../lib/authToken");

function createLoginHandler(client = defaultClient) {
  return async (req, res) => {
    if (req.method !== "POST")
      return res.status(405).json({ error: "Method not allowed" });

    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: "Username and password required" });

    const { data: user } = await client
      .from("users")
      .select("*")
      .eq("username", username)
      .single();

    if (!user || !bcrypt.compareSync(password, user.password))
      return res.status(401).json({ error: "Invalid credentials" });

    const token = createAuthToken({
      userId: user.id,
      username: user.username,
      isAdmin: user.is_admin,
    });

    res.json({ token });
  };
}

module.exports = withCors(createLoginHandler());
module.exports.createLoginHandler = createLoginHandler;
