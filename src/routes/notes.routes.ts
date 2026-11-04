import { Router } from "express";
import {
  createNote,
  deleteMultipleNotes,
  deleteNote,
  getANote,
  getNotes,
  updateNote,
} from "../controllers/notes.controller.ts";

import { validate } from "../middlewares/validator.middleware.ts";
import {
  createNoteParams,
  createNoteSchema,
  deleteMultipleNotesSchema,
  updateNoteParams,
  updateNoteSchema,
} from "../validators/notes.validator.ts";
import { requireProjectRole } from "../middlewares/member.middleware.ts";
import { PROJECT_ROLE } from "../models/project-member.models.ts";
import { getPaginateQuerySchema } from "../validators/shared.validator.ts";

const router = Router({ mergeParams: true });

// every project member can read and write notes
const anyMember = requireProjectRole(
  PROJECT_ROLE.ADMIN,
  PROJECT_ROLE.MEMBER,
  PROJECT_ROLE.OWNER,
);
// deleting is restricted, same as tasks
const adminOrOwner = requireProjectRole(PROJECT_ROLE.ADMIN, PROJECT_ROLE.OWNER);

router
  .route("/")
  .get(
    validate({ params: createNoteParams, query: getPaginateQuerySchema }),
    anyMember,
    getNotes,
  )
  .post(
    validate({ params: createNoteParams, body: createNoteSchema }),
    anyMember,
    createNote,
  )
  .delete(
    validate({ params: createNoteParams, body: deleteMultipleNotesSchema }),
    adminOrOwner,
    deleteMultipleNotes,
  );

router
  .route("/:noteId")
  .get(validate({ params: updateNoteParams }), anyMember, getANote)
  .patch(
    validate({ params: updateNoteParams, body: updateNoteSchema }),
    anyMember,
    updateNote,
  )
  .delete(validate({ params: updateNoteParams }), adminOrOwner, deleteNote);

export default router;
