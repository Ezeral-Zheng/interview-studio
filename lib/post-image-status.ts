import type { PostImageText, Programme } from "./types";
export const imageReadComplete = (image: PostImageText) =>
  image.status === "complete" || image.status === "empty";
export const hasUnreadPostImages = (programme: Programme) =>
  (programme.sources ?? []).some((source) =>
    source.images?.some((image) => !imageReadComplete(image)),
  );
