import { z } from "zod";

export const ApproveParamsSchema = z.object({
  incidentId: z.string().regex(/^LB-[A-Z0-9]{8}$/),
  actionId: z.string().uuid(),
});
