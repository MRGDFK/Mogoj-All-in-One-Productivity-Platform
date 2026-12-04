import { Router } from "express";
import { idParamSchema, journalDayParamSchema, upsertJournalSchema } from "@mogoj/shared";
import { validate } from "../../middlewares/validate.middleware.js";
import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { csrfMiddleware } from "../../middlewares/csrf.middleware.js";
import * as journalController from "./journal.controller.js";

export const journalRouter = Router();

journalRouter.use(authMiddleware);

journalRouter.get("/", journalController.listEntries);
journalRouter.get("/day/:day", validate({ params: journalDayParamSchema }), journalController.getEntryByDay);
journalRouter.put(
  "/day/:day",
  csrfMiddleware,
  validate({ params: journalDayParamSchema, body: upsertJournalSchema }),
  journalController.upsertEntry,
);
journalRouter.delete("/:id", csrfMiddleware, validate({ params: idParamSchema }), journalController.deleteEntry);
