"use client";

import { useState, useRef } from "react";
import { useTranslations } from "next-intl";
import { updateSiteBranding } from "@/app/[locale]/admin/branding/actions";
import type { SiteSocials } from "@/lib/branding";

interface BrandingEditorProps {
  initialLogoUrl: string | null;
  initialLogoPath: string | null;
  initialFaviconUrl: string | null;
  initialFaviconPath: string | null;
  initialSocials?: SiteSocials;
}

export function BrandingEditor({
  initialLogoUrl,
  initialLogoPath,
  initialFaviconUrl,
  initialFaviconPath,
  initialSocials,
}: BrandingEditorProps) {
  const t = useTranslations("adminBranding");

  const [logoPath, setLogoPath] = useState<string | null>(initialLogoPath);
  const [logoPreview, setLogoPreview] = useState<string | null>(initialLogoUrl);
  const [faviconPath, setFaviconPath] = useState<string | null>(initialFaviconPath);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(initialFaviconUrl);

  const [instagram, setInstagram] = useState(initialSocials?.instagram ?? "");
  const [youtube, setYoutube] = useState(initialSocials?.youtube ?? "");
  const [whatsapp, setWhatsapp] = useState(initialSocials?.whatsapp ?? "");
  const [facebook, setFacebook] = useState(initialSocials?.facebook ?? "");
  const [spotify, setSpotify] = useState(initialSocials?.spotify ?? "");

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  async function handleFileUpload(file: File, type: "logo" | "favicon") {
    const isLogo = type === "logo";
    if (isLogo) setUploadingLogo(true);
    else setUploadingFavicon(true);
    setStatusMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("alt", isLogo ? "Logo de Aliento" : "Favicon de Aliento");

      const response = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Error al subir la imagen");
      }

      if (isLogo) {
        setLogoPath(data.path);
        setLogoPreview(data.url);
      } else {
        setFaviconPath(data.path);
        setFaviconPreview(data.url);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al subir";
      setStatusMessage({ type: "error", text: message });
    } finally {
      if (isLogo) setUploadingLogo(false);
      else setUploadingFavicon(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setStatusMessage(null);

    const res = await updateSiteBranding({
      logoPath,
      faviconPath,
      socials: {
        instagram,
        youtube,
        whatsapp,
        facebook,
        spotify,
      },
    });

    if (res.ok) {
      setStatusMessage({ type: "success", text: t("savedSuccess") });
    } else {
      setStatusMessage({ type: "error", text: res.error || t("savedError") });
    }
    setSaving(false);
  }

  return (
    <div className="space-y-8 max-w-2xl">
      {statusMessage && (
        <div
          className={`rounded-lg p-4 font-ui text-sm ${
            statusMessage.type === "success"
              ? "bg-olive/10 text-olive border border-olive/20"
              : "bg-terracotta/10 text-terracotta border border-terracotta/20"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Selector de Logo */}
      <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">{t("logoTitle")}</h2>
          <p className="font-ui text-xs text-muted mt-1">{t("logoDesc")}</p>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex h-20 w-48 items-center justify-center rounded-lg border border-dashed border-line bg-cream/40 p-2 overflow-hidden">
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="Logo preview"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="font-ui text-xs text-muted">{t("noImage")}</span>
            )}
          </div>

          <div className="space-y-2">
            <input
              type="file"
              ref={logoInputRef}
              accept="image/png,image/jpeg,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file, "logo");
              }}
            />
            <button
              type="button"
              disabled={uploadingLogo}
              onClick={() => logoInputRef.current?.click()}
              className="rounded-full border border-line px-4 py-1.5 font-ui text-xs font-medium text-ink hover:border-olive hover:text-olive transition-colors disabled:opacity-50"
            >
              {uploadingLogo ? t("uploading") : t("changeLogo")}
            </button>
            {logoPath && (
              <button
                type="button"
                onClick={() => {
                  setLogoPath(null);
                  setLogoPreview(null);
                }}
                className="block font-ui text-xs text-terracotta hover:underline"
              >
                {t("removeLogo")}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Selector de Favicon */}
      <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">{t("faviconTitle")}</h2>
          <p className="font-ui text-xs text-muted mt-1">{t("faviconDesc")}</p>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-line bg-cream/40 p-2 overflow-hidden">
            {faviconPreview ? (
              <img
                src={faviconPreview}
                alt="Favicon preview"
                className="h-8 w-8 object-contain"
              />
            ) : (
              <span className="font-ui text-xs text-muted">{t("noImage")}</span>
            )}
          </div>

          <div className="space-y-2">
            <input
              type="file"
              ref={faviconInputRef}
              accept="image/png,image/jpeg,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file, "favicon");
              }}
            />
            <button
              type="button"
              disabled={uploadingFavicon}
              onClick={() => faviconInputRef.current?.click()}
              className="rounded-full border border-line px-4 py-1.5 font-ui text-xs font-medium text-ink hover:border-olive hover:text-olive transition-colors disabled:opacity-50"
            >
              {uploadingFavicon ? t("uploading") : t("changeFavicon")}
            </button>
            {faviconPath && (
              <button
                type="button"
                onClick={() => {
                  setFaviconPath(null);
                  setFaviconPreview(null);
                }}
                className="block font-ui text-xs text-terracotta hover:underline"
              >
                {t("removeFavicon")}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Configuración de Redes Sociales */}
      <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">{t("socialsTitle")}</h2>
          <p className="font-ui text-xs text-muted mt-1">{t("socialsDesc")}</p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block font-ui text-xs font-medium text-ink/80 mb-1">{t("instagram")}</label>
            <input
              type="url"
              placeholder="https://instagram.com/tu_cuenta"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              className="w-full rounded-lg border border-line bg-background px-3 py-2 font-ui text-sm outline-none focus:border-olive transition-colors"
            />
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-ink/80 mb-1">{t("youtube")}</label>
            <input
              type="url"
              placeholder="https://youtube.com/@tu_canal"
              value={youtube}
              onChange={(e) => setYoutube(e.target.value)}
              className="w-full rounded-lg border border-line bg-background px-3 py-2 font-ui text-sm outline-none focus:border-olive transition-colors"
            />
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-ink/80 mb-1">{t("whatsapp")}</label>
            <input
              type="url"
              placeholder="https://chat.whatsapp.com/... o https://wa.me/..."
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="w-full rounded-lg border border-line bg-background px-3 py-2 font-ui text-sm outline-none focus:border-olive transition-colors"
            />
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-ink/80 mb-1">{t("facebook")}</label>
            <input
              type="url"
              placeholder="https://facebook.com/tu_pagina"
              value={facebook}
              onChange={(e) => setFacebook(e.target.value)}
              className="w-full rounded-lg border border-line bg-background px-3 py-2 font-ui text-sm outline-none focus:border-olive transition-colors"
            />
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-ink/80 mb-1">{t("spotify")}</label>
            <input
              type="url"
              placeholder="https://open.spotify.com/show/..."
              value={spotify}
              onChange={(e) => setSpotify(e.target.value)}
              className="w-full rounded-lg border border-line bg-background px-3 py-2 font-ui text-sm outline-none focus:border-olive transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Botón Guardar Cambios */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          disabled={saving || uploadingLogo || uploadingFavicon}
          onClick={handleSave}
          className="rounded-full bg-olive px-6 py-2.5 font-ui text-sm font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {saving ? t("saving") : t("saveChanges")}
        </button>
      </div>
    </div>
  );
}
