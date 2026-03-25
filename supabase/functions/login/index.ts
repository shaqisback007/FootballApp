import { compareSync } from "npm:bcryptjs";
import { withCors } from "../_shared/cors.ts";
import { json, readJson } from "../_shared/http.ts";
import { getServiceClient } from "../_shared/supabase.ts";
import { createAuthToken } from "../_shared/token.ts";

Deno.serve((req) =>
  withCors(req, async () => {
    if (req.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const body = await readJson<{ username?: string; password?: string }>(req);
    const username = body?.username;
    const password = body?.password;

    if (!username || !password) {
      return json({ error: "Username and password required" }, 400);
    }

    const client = getServiceClient();
    const { data: user } = await client
      .from("users")
      .select("*")
      .eq("username", username)
      .single();

    if (!user || !compareSync(password, user.password)) {
      return json({ error: "Invalid credentials" }, 401);
    }

    const token = await createAuthToken({
      userId: user.id,
      username: user.username,
      isAdmin: user.is_admin,
    });

    return json({ token });
  }));
