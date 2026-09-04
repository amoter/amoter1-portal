import { IMAGE_LONG_EDGE, INPUT_IMAGE_LIMIT_BYTES, STORED_IMAGE_LIMIT_BYTES } from "./constants";

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type PreparedImage = {
  id: string;
  file: File;
  previewUrl: string;
  width: number;
  height: number;
  byteSize: number;
};

function canvasBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("图片压缩失败。"))),
      "image/webp",
      quality,
    );
  });
}

export async function prepareImage(source: File): Promise<PreparedImage> {
  if (!ACCEPTED_TYPES.has(source.type)) throw new Error("只支持 JPEG、PNG 和 WebP 图片。");
  if (source.size > INPUT_IMAGE_LIMIT_BYTES) throw new Error("原图片不能超过 20MB。");

  const bitmap = await createImageBitmap(source, { imageOrientation: "from-image" });
  const scale = Math.min(1, IMAGE_LONG_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) {
    bitmap.close();
    throw new Error("浏览器无法处理这张图片。");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.82;
  let blob = await canvasBlob(canvas, quality);
  while (blob.size > STORED_IMAGE_LIMIT_BYTES && quality > 0.5) {
    quality -= 0.08;
    blob = await canvasBlob(canvas, quality);
  }
  if (blob.size > STORED_IMAGE_LIMIT_BYTES)
    throw new Error("压缩后图片仍超过 4MB，请换一张尺寸较小的图片。");
  const id = crypto.randomUUID();
  const file = new File([blob], `${id}.webp`, { type: "image/webp", lastModified: Date.now() });
  return { id, file, previewUrl: URL.createObjectURL(file), width, height, byteSize: file.size };
}
