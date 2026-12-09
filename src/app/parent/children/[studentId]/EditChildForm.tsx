"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ProgrammeOption, YearOption } from "../AddChildForm";
import { NicknameField } from "../NicknameField";

const inputClass =
  "w-full px-3 py-2 bg-surface border border-line-strong rounded-lg text-sm text-ink focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand";

export interface EditChildInitial {
  fName: string;
  mName: string;
  lName: string;
  nickName: string;
  studentYear: string;
  programmeCode: string;
  isActive: boolean;
}

export function EditChildForm({
  studentId,
  initial,
  years,
  programmes,
}: {
  studentId: number;
  initial: EditChildInitial;
  years: YearOption[];
  /** Every programme; those without content yet show as "coming soon". */
  programmes: ProgrammeOption[];
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  // Left blank means "leave the password alone".
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const programmeChanged = form.programmeCode !== initial.programmeCode;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type, checked } = e.target as HTMLInputElement;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setSaved(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      const response = await fetch(`/api/parent/children/${studentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          // Sent only when changed, so saving other details never trips
          // over a programme that has since been switched off.
          programmeCode: programmeChanged ? form.programmeCode : undefined,
          ...(password ? { password, confirmPassword } : {}),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not save the profile");
        return;
      }

      setPassword("");
      setConfirmPassword("");
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError("An error occurred. Please try again.");
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-poor-tint border border-poor/25 text-poor px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}
      {saved && (
        <div className="bg-good-tint border border-good/25 text-good px-4 py-3 rounded-lg text-sm">
          Saved.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-sm font-semibold text-ink-soft mb-1">First name</label>
          <input type="text" name="fName" value={form.fName} onChange={handleChange} required className={inputClass} />
        </div>
        <div>
          <label className="block text-sm font-semibold text-ink-soft mb-1">Middle name</label>
          <input type="text" name="mName" value={form.mName} onChange={handleChange} className={inputClass} />
        </div>
        <div>
          <label className="block text-sm font-semibold text-ink-soft mb-1">Last name</label>
          <input type="text" name="lName" value={form.lName} onChange={handleChange} required className={inputClass} />
        </div>
      </div>

      <NicknameField
        value={form.nickName}
        onChange={(nickName) => {
          setForm((prev) => ({ ...prev, nickName }));
          setSaved(false);
        }}
        childId={studentId}
        original={initial.nickName}
        inputClass={inputClass}
      />

      <div>
        <label className="block text-sm font-semibold text-ink-soft mb-1">School year</label>
        <select name="studentYear" value={form.studentYear} onChange={handleChange} required className={inputClass}>
          <option value="">Choose a year</option>
          {years.map((year) => (
            <option key={year.id} value={year.id}>
              {year.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-semibold text-ink-soft mb-1">Preparing for</label>
        <select name="programmeCode" value={form.programmeCode} onChange={handleChange} required className={inputClass}>
          {programmes.map((programme) => (
            <option
              key={programme.code}
              value={programme.code}
              // The child's current programme stays selectable even if it
              // has since been switched off.
              disabled={!programme.available && programme.code !== initial.programmeCode}
            >
              {programme.name}
              {programme.available ? "" : " (coming soon)"}
            </option>
          ))}
        </select>
        <p className={`text-xs mt-1 ${programmeChanged ? "text-warm font-medium" : "text-ink-faint"}`}>
          {programmeChanged
            ? "Saving switches the subjects and questions your child sees. Past results stay in their history."
            : "Your child sees only this programme's subjects and questions."}
        </p>
      </div>

      <label className="flex items-center gap-3 cursor-pointer">
        <input
          type="checkbox"
          name="isActive"
          checked={form.isActive}
          onChange={handleChange}
          className="w-4 h-4"
        />
        <span className="text-sm text-ink-soft">
          <span className="font-medium">Account active</span>
          <span className="block text-xs text-ink-faint">
            Turn this off to stop your child logging in. Their work is kept.
          </span>
        </span>
      </label>

      <section className="border-t border-line pt-5">
        <h3 className="text-xs font-semibold text-ink-faint uppercase tracking-wide mb-1">
          Change password
        </h3>
        <p className="text-xs text-ink-faint mb-3">
          Leave both boxes empty to keep the current password.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setSaved(false);
            }}
            placeholder="New password"
            className={inputClass}
          />
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setSaved(false);
            }}
            placeholder="Confirm new password"
            className={inputClass}
          />
        </div>
      </section>

      <button
        type="submit"
        disabled={saving}
        className="btn-primary w-full sm:w-auto px-6 py-2.5"
      >
        {saving ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}
