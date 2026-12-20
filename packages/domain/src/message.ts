import { z } from "zod";
import { UserSchema } from "./user";

export const AttachmentTypeSchema = z.enum(["image", "video", "audio", "file"]);

export const MessageAttachmentSchema = z.object({
  id: z.string().uuid(),
  data: z.object({
    original: z.string(),
    thumbnail: z.string().nullish(),
    type: AttachmentTypeSchema,
    size: z.number(),
    mime_type: z.string(),
    original_name: z.string(),
  }),
  urls: z.object({
    original: z.string(),
    thumbnail: z.string().optional(),
  }),
});

export const MessagePreviewSchema = z.object({
  id: z.string().uuid(),
  content: z.string().nullable(),
  sender: UserSchema,
  attachment: MessageAttachmentSchema.nullable(),
});

export const MessageSchema = z.object({
  id: z.string().uuid(),
  content: z.string().nullable(),
  conversationId: z.string().uuid(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  sender: UserSchema,
  attachment: MessageAttachmentSchema.nullable(),
  parentId: z.string().uuid().nullable(),
  replyTo: MessagePreviewSchema.nullish(),
});

export const SendMessageRequestSchema = z.object({
  content: z.string(),
  parent_id: z.string().uuid().optional(),
});

export const PaginatedMessagesSchema = z.object({
  data: z.array(MessageSchema),
  links: z
    .object({ next: z.string().nullable() })
    .passthrough()
    .optional(),
  meta: z
    .object({
      next_cursor: z.string().nullable().optional(),
      prev_cursor: z.string().nullable().optional(),
    })
    .passthrough()
    .optional(),
});

export const UpdateMessageResponseSchema = z.object({
  data: MessageSchema,
});

export const DeleteMessageResponseSchema = z.object({
  data: z.object({
    conversationId: z.string().uuid(),
    deletedId: z.string().uuid(),
    wasLastMessage: z.boolean(),
    newLastMessage: MessageSchema.nullable(),
  }),
});

export type Message = z.infer<typeof MessageSchema>;
export type MessagePreview = z.infer<typeof MessagePreviewSchema>;
export type MessageAttachment = z.infer<typeof MessageAttachmentSchema>;
export type AttachmentType = z.infer<typeof AttachmentTypeSchema>;
export type SendMessageRequest = z.infer<typeof SendMessageRequestSchema>;
export type PaginatedMessages = z.infer<typeof PaginatedMessagesSchema>;
export type UpdateMessageResponse = z.infer<typeof UpdateMessageResponseSchema>;
export type DeleteMessageResponse = z.infer<typeof DeleteMessageResponseSchema>;
