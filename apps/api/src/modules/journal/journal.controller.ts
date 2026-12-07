import type { Request, Response } from "express";
import type { UpsertJournalInput } from "@mogoj/shared";
import * as journalService from "./journal.service.js";
import { sendSuccess } from "../../utils/ApiResponse.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

export const listEntries = asyncHandler(async (req: Request, res: Response) => {
  const entries = await journalService.listEntries(req.user!.id);
  sendSuccess(res, 200, "Journal entries retrieved", entries);
});

export const getEntryByDay = asyncHandler(async (req: Request, res: Response) => {
  const entry = await journalService.getEntryByDay(req.user!.id, req.params.day as string);
  sendSuccess(res, 200, "Journal entry retrieved", entry);
});

export const upsertEntry = asyncHandler(async (req: Request, res: Response) => {
  const entry = await journalService.upsertEntry(req.user!.id, req.params.day as string, req.body as UpsertJournalInput);
  sendSuccess(res, 200, entry ? "Journal entry saved" : "Nothing to save", entry);
});

export const deleteEntry = asyncHandler(async (req: Request, res: Response) => {
  await journalService.deleteEntry(req.user!.id, req.params.id as string);
  sendSuccess(res, 200, "Journal entry deleted", null);
});
