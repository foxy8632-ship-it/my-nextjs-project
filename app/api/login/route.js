import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { setAuthCookie, signToken } from "@/lib/auth";
import { cleanText, jsonError } from "@/lib/http";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const email = cleanText(body.email, 190).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  let rows;
  try {
    [rows] = await pool.execute(
      "SELECT id, fullname, email, password_hash, role, status FROM users WHERE email = ? LIMIT 1", [email],
    );
  } catch (error) {
    console.error("POST /api/login database error:", error);
    return jsonError("Cannot connect to the cinema database. Start MySQL and check DB_HOST, DB_PORT, DB_USER and DB_PASSWORD in .env.local.", 503);
  }
  const user = rows[0];
  if (!user || user.status !== "active" || !(await bcrypt.compare(password, user.password_hash))) {
    return jsonError("Email or password is incorrect.", 401);
  }
  const response = NextResponse.json({ user: { id: user.id, fullname: user.fullname, email: user.email, role: user.role } });
  try {
    return setAuthCookie(response, await signToken(user));
  } catch (error) {
    console.error("POST /api/login token error:", error);
    return jsonError("Login session setup failed. Check that JWT_SECRET is set in .env.local.", 500);
  }
}
