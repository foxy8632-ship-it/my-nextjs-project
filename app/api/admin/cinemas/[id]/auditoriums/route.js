import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { pool } from "@/lib/db";
import { cleanText, jsonError } from "@/lib/http";
import { getScreenPreset, inferScreenType } from "@/lib/screen-presets";

export async function POST(request, context) {
  const { user, error } = await requirePermission(request, "*");
  if (error) return error;
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const name = cleanText(body.name, 100);
  const screenType = getScreenPreset(body.screen_type, name).id || inferScreenType(name);
  if (!name) return jsonError("Screen name is required.");
  try {
    const [result] = await pool.execute("INSERT INTO auditoriums (cinema_id, name, screen_type) SELECT id, ?, ? FROM cinemas WHERE id = ? AND status = 'active'", [name, screenType, id]);
    if (!result.affectedRows) return jsonError("Active cinema not found.", 404);
    await pool.execute("INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id, details_json) VALUES (?, 'auditorium.created', 'cinema', ?, ?)", [user.id, String(id), JSON.stringify({ name, screenType })]);
    return NextResponse.json({ id: result.insertId }, { status: 201 });
  } catch (err) { return jsonError(err.code === "ER_DUP_ENTRY" ? "That screen name already exists at this cinema." : "Could not add the screen.", err.code === "ER_DUP_ENTRY" ? 409 : 500); }
}
