"use client";

import { useState } from "react";
import { CreateDirectorForm } from "../director-accounts/CreateDirectorForm";

const ROLES = {
  ADMIN: {
    label: "Admin",
    hint: "Every admin tool: question review, students, passwords, papers and statistics.",
    endpoint: "/api/admin/admin-accounts",
    button: "Create admin",
    createdNote: "They log in on the normal login page and land on the admin home.",
  },
  PRODUCT_DIRECTOR: {
    label: "Product Director",
    hint: "Read-only platform statistics, nothing else.",
    endpoint: "/api/admin/director-accounts",
    button: "Create Product Director",
    createdNote: "They log in on the normal login page and land on the statistics.",
  },
} as const;

type Role = keyof typeof ROLES;

/** One create form for both staff logins: pick the role, then fill in the details. */
export function CreateAccountForm() {
  const [role, setRole] = useState<Role>("PRODUCT_DIRECTOR");
  const chosen = ROLES[role];

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm font-medium text-ink">Account type</legend>
        <div className="mt-1 grid sm:grid-cols-2 gap-3">
          {(Object.keys(ROLES) as Role[]).map((key) => (
            <label
              key={key}
              className={`flex cursor-pointer gap-3 rounded-lg border px-4 py-3 transition ${
                role === key ? "border-brand bg-brand-tint" : "border-line-strong hover:border-brand"
              }`}
            >
              <input
                type="radio"
                name="role"
                value={key}
                checked={role === key}
                onChange={() => setRole(key)}
                className="mt-1 accent-brand"
              />
              <span>
                <span className={`block text-sm font-semibold ${role === key ? "text-brand" : "text-ink"}`}>
                  {ROLES[key].label}
                </span>
                <span className="block text-xs text-ink-soft">{ROLES[key].hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {/* key: switching role starts a fresh form, so a half-filled one is not sent to the wrong endpoint. */}
      <CreateDirectorForm
        key={role}
        endpoint={chosen.endpoint}
        button={chosen.button}
        createdNote={chosen.createdNote}
      />
    </div>
  );
}
