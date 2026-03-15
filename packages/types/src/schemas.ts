import { z } from "zod";

export const TaskSchema = z.object({
  content: z.string().min(1),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export const EventSchema = z.object({
  title: z.string().min(1),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  event_time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
});

export const ExtractionResultSchema = z.object({
  summary: z.string().min(1),
  reflections: z.array(z.string()),
  tasks: z.array(TaskSchema),
  events: z.array(EventSchema),
  ideas: z.array(z.string()),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;
export type Task = z.infer<typeof TaskSchema>;
export type Event = z.infer<typeof EventSchema>;
