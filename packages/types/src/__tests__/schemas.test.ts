import { ExtractionResultSchema } from "../schemas";

describe("ExtractionResultSchema", () => {
  it("validates a well-formed extraction result", () => {
    const valid = {
      summary: "A productive day.",
      reflections: ["Felt focused this morning."],
      tasks: [{ content: "Buy groceries", due_date: "2026-03-16" }],
      events: [{ title: "Team standup", event_date: "2026-03-16", event_time: "09:00" }],
      ideas: ["Build a habit tracker widget"],
    };
    expect(() => ExtractionResultSchema.parse(valid)).not.toThrow();
  });

  it("accepts null due_date and null event_time", () => {
    const partial = {
      summary: "Short note.",
      reflections: [],
      tasks: [{ content: "Follow up", due_date: null }],
      events: [{ title: "Dentist", event_date: null, event_time: null }],
      ideas: [],
    };
    expect(() => ExtractionResultSchema.parse(partial)).not.toThrow();
  });

  it("rejects missing summary", () => {
    const bad = { reflections: [], tasks: [], events: [], ideas: [] };
    expect(() => ExtractionResultSchema.parse(bad)).toThrow();
  });
});
