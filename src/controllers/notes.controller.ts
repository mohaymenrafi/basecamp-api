import type { TypedRequest } from "../types/request.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import { type Response } from "express";
import type {
  CreateNoteInput,
  CreateNoteParamInput,
  DeleteMultipleNotesInput,
  UpdateNoteInput,
  UpdateNoteParams,
} from "../validators/notes.validator.ts";
import { ApiError } from "../utils/api-error.ts";
import { Notes } from "../models/notes.models.ts";
import { ApiResponse } from "../utils/api-response.ts";
import { USER_REF_SELECT } from "../utils/constants.ts";

const createNote = asyncHandler(
  async (
    req: TypedRequest<CreateNoteInput, CreateNoteParamInput>,
    res: Response,
  ) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized request");
    }

    const { title, content } = req.body;
    const { projectId } = req.params;

    const note = await Notes.create({
      title,
      content,
      projectId,
      createdBy: req.user._id,
    });
    await note.populate("createdBy", USER_REF_SELECT);

    return res.status(201).json(
      new ApiResponse(
        201,
        {
          note,
        },
        "Note has been created",
      ),
    );
  },
);

const getNotes = asyncHandler(
  async (req: TypedRequest<{}, CreateNoteParamInput>, res) => {
    const { projectId } = req.params;

    const notes = await Notes.find({
      projectId,
    }).populate("createdBy", USER_REF_SELECT);

    return res.status(200).json(
      new ApiResponse(200, {
        notes,
      }),
    );
  },
);

const getANote = asyncHandler(
  async (req: TypedRequest<{}, UpdateNoteParams>, res: Response) => {
    const { projectId, noteId } = req.params;

    const note = await Notes.findOne({ _id: noteId, projectId }).populate(
      "createdBy",
      USER_REF_SELECT,
    );
    if (!note) {
      throw new ApiError(404, "Note not found");
    }

    return res.status(200).json(new ApiResponse(200, { note }));
  },
);

const updateNote = asyncHandler(
  async (
    req: TypedRequest<UpdateNoteInput, UpdateNoteParams>,
    res: Response,
  ) => {
    const { projectId, noteId } = req.params;
    const { title, content } = req.body;

    const note = await Notes.findOne({ _id: noteId, projectId });
    if (!note) {
      throw new ApiError(404, "Note not found");
    }

    if (title !== undefined) {
      note.title = title;
    }
    if (content !== undefined) {
      note.content = content;
    }
    await note.save();
    await note.populate("createdBy", USER_REF_SELECT);

    return res
      .status(200)
      .json(new ApiResponse(200, { note }, "Note is updated"));
  },
);

const deleteNote = asyncHandler(
  async (req: TypedRequest<{}, UpdateNoteParams>, res: Response) => {
    const { projectId, noteId } = req.params;

    const result = await Notes.deleteOne({ _id: noteId, projectId });
    if (result.deletedCount === 0) {
      throw new ApiError(404, "Note not found");
    }

    return res
      .status(200)
      .json(new ApiResponse(200, { deletedCount: 1 }, "Note deleted"));
  },
);

const deleteMultipleNotes = asyncHandler(
  async (
    req: TypedRequest<DeleteMultipleNotesInput, CreateNoteParamInput>,
    res: Response,
  ) => {
    const { projectId } = req.params;
    const { noteIds } = req.body;

    const result = await Notes.deleteMany({
      _id: { $in: noteIds },
      projectId,
    });
    if (result.deletedCount === 0) {
      throw new ApiError(404, "No notes found to delete");
    }

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { deletedCount: result.deletedCount },
          "Notes deleted",
        ),
      );
  },
);

export {
  createNote,
  getNotes,
  getANote,
  updateNote,
  deleteNote,
  deleteMultipleNotes,
};
