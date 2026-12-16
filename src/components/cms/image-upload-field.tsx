"use client";

import { ImageMedia } from "@/components/media/image-media";

/** Campo monolítico de imagen — compuesto con ImageMedia por defecto. */
export function ImageUploadField({
  label,
  value,
  onChange,
  hint,
  folder = "site",
  onUploaded,
  cropAspectRatio,
  cropShape,
  previewFit = "cover",
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  hint?: string;
  folder?: string;
  onUploaded?: (url: string) => void | Promise<void>;
  /** Proporción del recorte (ancho / alto). Por defecto cuadrado. */
  cropAspectRatio?: number;
  /** `null` = subir sin recortar. */
  cropShape?: "rect" | "circle" | null;
  /** `contain` = la vista previa muestra la imagen entera. */
  previewFit?: "cover" | "contain";
}) {
  return (
    <ImageMedia.Root
      value={value}
      onChange={onChange}
      folder={folder}
      hint={hint}
      onUploaded={onUploaded}
      cropAspectRatio={cropAspectRatio}
      cropShape={cropShape === undefined ? "rect" : cropShape}
    >
      <ImageMedia.Label>{label}</ImageMedia.Label>
      <ImageMedia.Hint />
      <ImageMedia.UrlField />
      <ImageMedia.Preview objectFit={previewFit} />
      <ImageMedia.Actions>
        <ImageMedia.UploadButton />
        <ImageMedia.ClearButton />
      </ImageMedia.Actions>
      <ImageMedia.Library />
      <ImageMedia.StatusModal />
    </ImageMedia.Root>
  );
}
