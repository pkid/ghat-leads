import { SELF, createExecutionContext, env, waitOnExecutionContext } from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import worker from "../src";

const schemaSql = `
CREATE TABLE IF NOT EXISTS leads (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	email TEXT NOT NULL UNIQUE,
	captured_at TEXT NOT NULL,
	source TEXT NOT NULL,
	extension_version TEXT,
	locale TEXT,
	timezone TEXT,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

describe("lead capture worker", () => {
	beforeAll(async () => {
		await env.ghat_leads.prepare(schemaSql).run();
	});

	beforeEach(async () => {
		await env.ghat_leads.prepare("DELETE FROM leads;").run();
	});

	it("handles CORS preflight", async () => {
		const response = await SELF.fetch("http://example.com/lead", {
			method: "OPTIONS",
		});

		expect(response.status).toBe(204);
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(response.headers.get("Access-Control-Allow-Methods")).toContain("POST");
	});

	it("returns 404 for unknown routes", async () => {
		const response = await SELF.fetch("http://example.com/nope");
		expect(response.status).toBe(404);
		expect(await response.text()).toBe("Not Found");
	});

	it("returns invalid_json for malformed body", async () => {
		const response = await SELF.fetch("http://example.com/lead", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: "{bad json",
		});

		expect(response.status).toBe(400);
		await expect(response.json()).resolves.toEqual({
			ok: false,
			error: "invalid_json",
		});
	});

	it("returns invalid_email when email is missing or malformed", async () => {
		const response = await SELF.fetch("http://example.com/lead", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email: "not-an-email" }),
		});

		expect(response.status).toBe(400);
		await expect(response.json()).resolves.toEqual({
			ok: false,
			error: "invalid_email",
		});
	});

	it("inserts a valid lead and reports one change (unit style)", async () => {
		const request = new Request("http://example.com/lead", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				email: "TEST@Example.com",
				source: "test-suite",
				extensionVersion: "1.0.0",
				locale: "en-US",
				timezone: "America/New_York",
			}),
		});
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ ok: true, changes: 1 });

		const row = await env.ghat_leads
			.prepare("SELECT email, source FROM leads LIMIT 1")
			.first();
		expect(row).toEqual({ email: "test@example.com", source: "test-suite" });
	});

	it("returns changes=0 for duplicate emails", async () => {
		const payload = JSON.stringify({ email: "dupe@example.com" });

		const first = await SELF.fetch("http://example.com/lead", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: payload,
		});
		const second = await SELF.fetch("http://example.com/lead", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: payload,
		});

		await expect(first.json()).resolves.toEqual({ ok: true, changes: 1 });
		await expect(second.json()).resolves.toEqual({ ok: true, changes: 0 });

		const countRow = await env.ghat_leads
			.prepare("SELECT COUNT(*) AS count FROM leads WHERE email = ?1")
			.bind("dupe@example.com")
			.first();
		expect(countRow.count).toBe(1);
	});
});
