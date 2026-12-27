import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/admin/reported-questions/email/route";
import { reportForEmail } from "@/lib/report-email";
import { jsonRequest } from "../support/world";

vi.mock("@/lib/auth", async (original) => ({
  ...(await original<typeof import("@/lib/auth")>()),
  getSession: vi.fn(async () => session),
}));
vi.mock("@/lib/report-email", async (original) => ({
  ...(await original<typeof import("@/lib/report-email")>()),
  reportForEmail: vi.fn(),
}));

let session: { userType: string; programme: string } | null = null;
const provider = vi.fn();
const report = {
  question: {
    id: 7134, topic: "Number", subTopic: null, stage: null, quest: "What is 1 - 6?", figure: null,
    options: { optionA: "-5", optionB: "5", optionC: null, optionD: null, optionE: null },
    answer: "A", explanation: "Count back.", whyWrong: [], hasGif: false,
  },
  chosen: "B",
  child: "Sam",
  parent: { name: "Pat", email: "pat@example.com", greeting: "Dear Pat," },
};
const send = (body: object) => POST(jsonRequest("/api/admin/reported-questions/email", body));
const valid = { subject: "maths", rowId: 1, message: "Here is why." };

describe("emailing a parent about a report", () => {
  beforeEach(() => {
    session = { userType: "ADMIN", programme: "GRAMMAR" };
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubGlobal("fetch", provider);
    provider.mockReset().mockImplementation(async () => new Response("{}"));
    vi.mocked(reportForEmail).mockReset().mockResolvedValue(report);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("goes to the linked parent from support, whatever address the browser sends", async () => {
    const response = await send({ ...valid, to: "someone@else.com" });
    expect(response.status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(1);
    const mail = JSON.parse(provider.mock.calls[0][1].body);
    expect(mail.to).toEqual(["pat@example.com"]);
    expect(mail.from).toContain("support@sigqs.uk");
    expect(mail.text).toContain("Here is why.");
    expect(mail.text).toContain("Question ID: 7134");
    expect(mail.text).toContain("Student: Sam");
    expect(mail.text).toContain("Sam asked us to review a question on SIGQS. Here is our response:");
    expect(mail.html).toContain("<strong>Reported Questions</strong>");
  });

  it("shows typed markup as text in the HTML version", async () => {
    await send({ ...valid, message: "5 < 6 <img src=x>" });
    const mail = JSON.parse(provider.mock.calls[0][1].body);
    expect(mail.html).toContain("5 &lt; 6 &lt;img src=x&gt;");
    expect(mail.text).toContain("5 < 6 <img src=x>");
  });

  it.each([
    ["signed out", null, 401],
    ["a parent", "PARENT", 403],
    ["a student", "STUDENT", 403],
  ])("refuses %s", async (_who, userType, status) => {
    session = userType ? { userType, programme: "GRAMMAR" } : null;
    expect((await send(valid)).status).toBe(status);
    expect(provider).not.toHaveBeenCalled();
  });

  it("sends nothing without a response or a parent email", async () => {
    expect((await send({ ...valid, message: "  " })).status).toBe(400);
    vi.mocked(reportForEmail).mockResolvedValue({ ...report, parent: null });
    expect((await send(valid)).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });

  it("says so when the provider refuses the email", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    provider.mockImplementation(async () => new Response("no", { status: 403 }));
    expect((await send(valid)).status).toBe(502);
  });
});
